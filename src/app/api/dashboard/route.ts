import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

// شاخص‌های داشبورد مدیریتی — بخش ۶.۱ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("dashboard");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const days = parseInt(sp.get("days") ?? "30", 10) || 30;
    const from = new Date(Date.now() - days * 24 * 3600 * 1000);

    const [
      inboundCalls, outboundCalls, answeredCalls, noAnswerCalls, abandonedCalls,
      avgWait, avgDuration,
      uniqueBeneficiaries,
      sessionsTotal, sessionsApproved, sessionsRejected, sessionsPending,
      sessionsPhone, sessionsInPerson,
      openFollowups, overdueFollowups,
      activeConsultants, onlineConsultants,
      surveys, avgSatisfaction,
      evaluations, avgEvaluation,
      financeRows,
      provinces,
      weeklyTrend,
    ] = await Promise.all([
      db.callRecord.count({ where: { startedAt: { gte: from }, direction: "INBOUND" } }),
      db.callRecord.count({ where: { startedAt: { gte: from }, direction: "OUTBOUND" } }),
      db.callRecord.count({ where: { startedAt: { gte: from }, status: "ANSWERED" } }),
      db.callRecord.count({ where: { startedAt: { gte: from }, status: "NO_ANSWER" } }),
      db.callRecord.count({ where: { startedAt: { gte: from }, status: "ABANDONED" } }),
      db.callRecord.aggregate({ where: { startedAt: { gte: from } }, _avg: { waitSec: true } }),
      db.callRecord.aggregate({ where: { startedAt: { gte: from } }, _avg: { durationSec: true } }),
      db.beneficiary.count(),
      db.consultationSession.count({ where: { sessionDate: { gte: from } } }),
      db.consultationSession.count({ where: { sessionDate: { gte: from }, status: "APPROVED" } }),
      db.consultationSession.count({ where: { sessionDate: { gte: from }, status: "REJECTED" } }),
      db.consultationSession.count({ where: { sessionDate: { gte: from }, status: "PENDING" } }),
      db.consultationSession.count({ where: { sessionDate: { gte: from }, type: "PHONE" } }),
      db.consultationSession.count({ where: { sessionDate: { gte: from }, type: "IN_PERSON" } }),
      db.followUp.count({ where: { status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
      db.followUp.count({ where: { dueDate: { lt: new Date() }, status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
      db.consultant.count({ where: { isActive: true } }),
      db.consultant.count({ where: { isActive: true, isOnline: true } }),
      db.surveyAnswer.count({ where: { createdAt: { gte: from } } }),
      db.surveyAnswer.aggregate({ where: { createdAt: { gte: from } }, _avg: { score: true } }),
      db.evaluation.count({ where: { createdAt: { gte: from } } }),
      db.evaluation.aggregate({ where: { createdAt: { gte: from } }, _avg: { totalScore: true } }),
      db.financialRecord.findMany({ where: { status: { not: "CANCELLED" } }, select: { amount: true, status: true, createdAt: true } }),
      db.beneficiary.groupBy({ by: ["province"], _count: { _all: true } }),
      Promise.all([0, 1, 2, 3].map(async (w) => {
        const start = new Date(Date.now() - (w + 1) * 7 * 24 * 3600 * 1000);
        const end = new Date(Date.now() - w * 7 * 24 * 3600 * 1000);
        const [calls, sessions] = await Promise.all([
          db.callRecord.count({ where: { startedAt: { gte: start, lt: end } } }),
          db.consultationSession.count({ where: { sessionDate: { gte: start, lt: end } } }),
        ]);
        return { week: w + 1, calls, sessions };
      })),
    ]);

    // روند روزانه ۱۴ روز اخیر
    const dailyTrend: { label: string; calls: number; sessions: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      dayStart.setDate(dayStart.getDate() - i);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);
      const [c, s] = await Promise.all([
        db.callRecord.count({ where: { startedAt: { gte: dayStart, lt: dayEnd } } }),
        db.consultationSession.count({ where: { sessionDate: { gte: dayStart, lt: dayEnd } } }),
      ]);
      const label = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", { month: "2-digit", day: "2-digit" }).format(dayStart);
      dailyTrend.push({ label, calls: c, sessions: s });
    }

    // عملکرد مشاوران (جلسات تأییدشده در بازه)
    const consultantPerf = await db.consultationSession.groupBy({
      by: ["consultantId"],
      where: { sessionDate: { gte: from }, status: "APPROVED" },
      _count: { _all: true },
    });
    const consultants = await db.consultant.findMany({
      where: { id: { in: consultantPerf.map((c) => c.consultantId) } },
      select: { id: true, fullName: true },
    });
    const perfRows = consultantPerf
      .map((c) => ({
        name: consultants.find((x) => x.id === c.consultantId)?.fullName ?? "—",
        sessions: c._count._all,
      }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 7);

    const approvedCost = financeRows.reduce((s, r) => s + r.amount, 0);
    const paidCost = financeRows.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0);

    return ok({
      periodDays: days,
      calls: { inbound: inboundCalls, outbound: outboundCalls, answered: answeredCalls, noAnswer: noAnswerCalls, abandoned: abandonedCalls, total: inboundCalls + outboundCalls },
      avgWaitSec: Math.round(avgWait._avg.waitSec ?? 0),
      avgDurationSec: Math.round(avgDuration._avg.durationSec ?? 0),
      beneficiaries: uniqueBeneficiaries,
      sessions: { total: sessionsTotal, approved: sessionsApproved, rejected: sessionsRejected, pending: sessionsPending, phone: sessionsPhone, inPerson: sessionsInPerson },
      followups: { open: openFollowups, overdue: overdueFollowups },
      consultants: { active: activeConsultants, online: onlineConsultants },
      satisfaction: { count: surveys, avg: avgSatisfaction._avg.score ?? 0 },
      quality: { count: evaluations, avg: avgEvaluation._avg.totalScore ?? 0 },
      finance: { approvedCost, paidCost, unpaidCost: approvedCost - paidCost },
      provinces: provinces
        .filter((p) => p.province)
        .map((p) => ({ name: p.province as string, count: p._count._all }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      dailyTrend,
      consultantPerf: perfRows,
      weeklyTrend,
    });
  } catch (e) {
    return handle(e);
  }
}
