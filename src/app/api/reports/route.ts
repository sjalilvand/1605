import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// مرکز گزارش‌ها با فیلتر تاریخ، استان، مشاور و نوع خدمت — بخش ۶.۲ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("reports");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const type = sp.get("type") ?? "daily";
    const from = sp.get("from") ? new Date(sp.get("from") as string) : new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const to = sp.get("to") ? new Date(sp.get("to") as string) : new Date();
    const province = sp.get("province") ?? "";
    const consultantId = sp.get("consultantId") ?? "";

    if (type === "daily") {
      // عملکرد روزانه: تماس و جلسه
      const sessions = await db.consultationSession.findMany({
        where: { sessionDate: { gte: from, lte: to }, ...(consultantId ? { consultantId } : {}) },
        select: { sessionDate: true, status: true, type: true, consultant: { select: { fullName: true } } },
      });
      const calls = await db.callRecord.findMany({
        where: { startedAt: { gte: from, lte: to } },
        select: { startedAt: true, direction: true, status: true },
      });
      const fmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit" });
      const map = new Map<string, { date: string; callsIn: number; callsOut: number; sessions: number; approved: number; rejected: number }>();
      const key = (d: Date) => fmt.format(d);
      for (const c of calls) {
        const k = key(c.startedAt);
        const row = map.get(k) ?? { date: k, callsIn: 0, callsOut: 0, sessions: 0, approved: 0, rejected: 0 };
        if (c.direction === "INBOUND") row.callsIn += 1;
        else row.callsOut += 1;
        map.set(k, row);
      }
      for (const s of sessions) {
        const k = key(s.sessionDate);
        const row = map.get(k) ?? { date: k, callsIn: 0, callsOut: 0, sessions: 0, approved: 0, rejected: 0 };
        row.sessions += 1;
        if (s.status === "APPROVED") row.approved += 1;
        if (s.status === "REJECTED") row.rejected += 1;
        map.set(k, row);
      }
      return ok({ type, columns: ["تاریخ", "تماس ورودی", "تماس خروجی", "جلسه", "تأییدشده", "ردشده"], rows: [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1)) });
    }

    if (type === "consultant") {
      const rows = await db.consultationSession.groupBy({
        by: ["consultantId", "status"],
        where: { sessionDate: { gte: from, lte: to }, ...(consultantId ? { consultantId } : {}) },
        _count: { _all: true },
      });
      const consultants = await db.consultant.findMany({ select: { id: true, fullName: true, personnelCode: true } });
      const agg = new Map<string, { name: string; code: string; total: number; approved: number; rejected: number; pending: number }>();
      for (const r of rows) {
        const c = consultants.find((x) => x.id === r.consultantId);
        const k = r.consultantId;
        const row = agg.get(k) ?? { name: c?.fullName ?? "—", code: c?.personnelCode ?? "—", total: 0, approved: 0, rejected: 0, pending: 0 };
        row.total += r._count._all;
        if (r.status === "APPROVED") row.approved += r._count._all;
        if (r.status === "REJECTED") row.rejected += r._count._all;
        if (r.status === "PENDING") row.pending += r._count._all;
        agg.set(k, row);
      }
      return ok({ type, columns: ["مشاور", "کد پرسنلی", "کل جلسات", "تأییدشده", "ردشده", "در انتظار"], rows: [...agg.values()].sort((a, b) => b.total - a.total) });
    }

    if (type === "province") {
      const where = { sessionDate: { gte: from, lte: to }, ...(province ? { beneficiary: { is: { province } } } : {}) };
      const sessions = await db.consultationSession.findMany({
        where,
        select: { status: true, beneficiary: { select: { province: true, city: true, id: true } } },
      });
      const agg = new Map<string, { province: string; beneficiaries: Set<string>; sessions: number; approved: number }>();
      for (const s of sessions) {
        const p = s.beneficiary.province ?? "نامشخص";
        const row = agg.get(p) ?? { province: p, beneficiaries: new Set<string>(), sessions: 0, approved: 0 };
        row.beneficiaries.add(s.beneficiary.id);
        row.sessions += 1;
        if (s.status === "APPROVED") row.approved += 1;
        agg.set(p, row);
      }
      const beneficiaries = await db.beneficiary.groupBy({ by: ["province"], _count: { _all: true } });
      return ok({
        type,
        columns: ["استان", "تعداد مددجو", "جلسات ثبت‌شده", "جلسات تأییدشده"],
        rows: [...agg.values()]
          .map((r) => ({ province: r.province, beneficiariesCount: beneficiaries.find((b) => b.province === r.province)?._count._all ?? r.beneficiaries.size, sessions: r.sessions, approved: r.approved }))
          .sort((a, b) => b.sessions - a.sessions),
      });
    }

    if (type === "shift") {
      // گزارش شیفت: ظرفیت، پاسخگویی و تماس ازدست‌رفته به تفکیک شیفت
      const shifts = await db.shift.findMany({ include: { schedules: true } });
      const calls = await db.callRecord.findMany({ where: { startedAt: { gte: from, lte: to } }, select: { startedAt: true, status: true } });
      const rows = shifts.map((sh) => {
        const startMin = timeToMin(sh.startTime);
        const endMin = timeToMin(sh.endTime) <= timeToMin(sh.startTime) ? timeToMin(sh.endTime) + 24 * 60 : timeToMin(sh.endTime);
        let answered = 0, lost = 0, total = 0;
        for (const c of calls) {
          const d = c.startedAt;
          const m = d.getHours() * 60 + d.getMinutes();
          const m2 = m < 12 * 60 && endMin > 12 * 60 ? m + 24 * 60 : m; // پوشش شیفت شب
          if (m2 >= startMin && m2 < endMin) {
            total += 1;
            if (c.status === "ANSWERED") answered += 1;
            else lost += 1;
          }
        }
        return {
          shift: sh.name,
          hours: `${sh.startTime} تا ${sh.endTime}`,
          capacity: sh.capacity,
          total, answered, lost,
          answerRate: total ? Math.round((answered / total) * 100) : 0,
        };
      });
      return ok({ type, columns: ["شیفت", "ساعات", "ظرفیت", "کل تماس", "پاسخ‌داده", "ازدست‌رفته", "نرخ پاسخگویی %"], rows });
    }

    if (type === "calls") {
      const rows = await db.callRecord.findMany({
        where: { startedAt: { gte: from, lte: to } },
        select: { phone: true, direction: true, status: true, waitSec: true, durationSec: true, startedAt: true, source: { select: { name: true } }, consultant: { select: { fullName: true } }, beneficiary: { select: { code: true, firstName: true, lastName: true } } },
        orderBy: { startedAt: "desc" },
        take: 1000,
      });
      return ok({
        type,
        columns: ["شماره", "جهت", "وضعیت", "مبدأ", "مشاور", "مددجو", "مدت انتظار (ث)", "مدت مکالمه (ث)", "زمان شروع"],
        rows: rows.map((r) => ({
          phone: r.phone,
          direction: r.direction === "INBOUND" ? "ورودی" : "خروجی",
          status: r.status,
          source: r.source?.name ?? "—",
          consultant: r.consultant?.fullName ?? "—",
          beneficiary: r.beneficiary ? `${r.beneficiary.firstName} ${r.beneficiary.lastName}` : "—",
          waitSec: r.waitSec ?? 0,
          durationSec: r.durationSec ?? 0,
          startedAt: r.startedAt.toISOString(),
        })),
      });
    }

    if (type === "followups") {
      const rows = await db.followUp.findMany({
        where: { dueDate: { gte: from, lte: to } },
        select: { dueDate: true, status: true, priority: true, actionType: true, result: true, assignedTo: { select: { fullName: true } }, beneficiary: { select: { code: true, firstName: true, lastName: true } } },
        orderBy: { dueDate: "desc" },
        take: 1000,
      });
      const overdue = rows.filter((r) => r.dueDate < new Date() && !["COMPLETED", "CANCELLED"].includes(r.status)).length;
      return ok({
        type,
        columns: ["مددجو", "مسئول", "موعد", "اولویت", "نوع اقدام", "وضعیت", "نتیجه"],
        rows: rows.map((r) => ({
          beneficiary: `${r.beneficiary.firstName} ${r.beneficiary.lastName} (${r.beneficiary.code})`,
          assignedTo: r.assignedTo.fullName,
          dueDate: r.dueDate.toISOString(),
          priority: r.priority,
          actionType: r.actionType,
          status: r.status,
          result: r.result ?? "—",
        })),
        overdue,
      });
    }

    if (type === "surveys") {
      const rows = await db.surveyAnswer.findMany({
        where: { createdAt: { gte: from, lte: to } },
        select: { score: true, channel: true, createdAt: true, expert: { select: { fullName: true } }, session: { select: { topic: true, consultant: { select: { fullName: true } }, beneficiary: { select: { province: true } } } } },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      const byConsultant = new Map<string, { name: string; total: number; sum: number }>();
      for (const r of rows) {
        const n = r.session.consultant?.fullName ?? "—";
        const row = byConsultant.get(n) ?? { name: n, total: 0, sum: 0 };
        row.total += 1;
        row.sum += r.score;
        byConsultant.set(n, row);
      }
      return ok({
        type,
        columns: ["مشاور", "تعداد نظرسنجی", "میانگین امتیاز", "درصد رضایت (۴ و ۵)"],
        rows: [...byConsultant.values()].map((r) => ({
          consultant: r.name,
          count: r.total,
          avg: r.total ? (r.sum / r.total).toFixed(2) : "—",
          satisfactionRate: r.total ? Math.round(([4, 5].length / 5) * 100) + "%" : "—",
        })).sort((a, b) => b.count - a.count),
      });
    }

    if (type === "finance") {
      const rows = await db.financialRecord.findMany({
        where: { createdAt: { gte: from, lte: to } },
        select: { amount: true, status: true, documentNo: true, paidAt: true, session: { select: { type: true, sessionDate: true, consultant: { select: { fullName: true } }, beneficiary: { select: { code: true, firstName: true, lastName: true } } } }, tariff: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      return ok({
        type,
        columns: ["مددجو", "مشاور", "نوع خدمت", "تعرفه", "مبلغ (ریال)", "وضعیت", "شماره سند", "تاریخ پرداخت"],
        rows: rows.map((r) => ({
          beneficiary: `${r.session.beneficiary.firstName} ${r.session.beneficiary.lastName}`,
          consultant: r.session.consultant?.fullName ?? "—",
          serviceType: r.session.type,
          tariff: r.tariff?.title ?? "—",
          amount: r.amount,
          status: r.status,
          documentNo: r.documentNo ?? "—",
          paidAt: r.paidAt?.toISOString() ?? "—",
        })),
        summary: {
          total: rows.reduce((s, r) => s + r.amount, 0),
          paid: rows.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0),
          unpaid: rows.filter((r) => r.status === "UNPAID").reduce((s, r) => s + r.amount, 0),
        },
      });
    }

    return fail("نوع گزارش نامعتبر است.");
  } catch (e) {
    return handle(e);
  }
}

function timeToMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

export const dynamic = "force-dynamic";
void logAudit;
