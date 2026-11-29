import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// ثبت و مدیریت جلسات مشاوره تلفنی و حضوری — بخش ۴.۶ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("sessions");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() ?? "";
    const status = sp.get("status") ?? "";
    const type = sp.get("type") ?? "";
    const consultantId = sp.get("consultantId") ?? "";
    const beneficiaryId = sp.get("beneficiaryId") ?? "";
    const from = sp.get("from");
    const to = sp.get("to");
    const page = toInt(sp.get("page"), 1);
    const pageSize = toInt(sp.get("pageSize"), 20);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (consultantId) where.consultantId = consultantId;
    if (beneficiaryId) where.beneficiaryId = beneficiaryId;
    if (from || to) {
      where.sessionDate = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }
    if (q) {
      where.OR = [
        { topic: { contains: q } },
        { beneficiary: { is: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { code: { contains: q } }, { phone: { contains: q } }] } } },
      ];
    }

    const [total, items] = await Promise.all([
      db.consultationSession.count({ where }),
      db.consultationSession.findMany({
        where,
        orderBy: { sessionDate: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          beneficiary: { select: { id: true, code: true, firstName: true, lastName: true, phone: true, province: true } },
          consultant: { select: { id: true, fullName: true } },
          call: { select: { id: true, externalCallId: true, phone: true } },
          _count: { select: { followups: true, financialRecords: true } },
        },
      }),
    ]);
    return ok({ total, page, pageSize, items });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("sessions");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const beneficiaryId = String(body.beneficiaryId ?? "");
    const consultantId = String(body.consultantId ?? "");
    const type = String(body.type ?? "PHONE");
    const topic = String(body.topic ?? "").trim();
    const startTime = String(body.startTime ?? "").trim();
    const endTime = String(body.endTime ?? "").trim();
    const sessionDate = body.sessionDate ? new Date(body.sessionDate) : null;

    if (!beneficiaryId || !consultantId || !topic || !sessionDate || isNaN(sessionDate.getTime())) {
      return fail("مددجو، مشاور، موضوع و تاریخ جلسه الزامی است.");
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      return fail("ساعت شروع و پایان باید با قالب HH:MM ثبت شود.");
    }
    // کنترل اتصال تماس: جلسه تلفنی ترجیحاً به شناسه تماس متصل شود (بخش ۵.۲ اعتبارسنجی)
    let callId = body.callId || null;
    if (callId) {
      const call = await db.callRecord.findUnique({ where: { id: callId } });
      if (!call) return fail("تماس مرجع یافت نشد.");
      if (call.beneficiaryId && call.beneficiaryId !== beneficiaryId) {
        return fail("تماس انتخاب‌شده متعلق به پرونده دیگری است؛ تطابق مددجو و تماس بررسی شود.");
      }
    } else if (type === "PHONE") {
      const recentCall = await db.callRecord.findFirst({
        where: { beneficiaryId, direction: "INBOUND", status: "ANSWERED" },
        orderBy: { startedAt: "desc" },
      });
      callId = recentCall?.id ?? null; // اتصال خودکار به آخرین تماس پاسخ‌داده‌شده
    }
    // جلسه حضوری می‌تواند بدون تماس ثبت شود — بخش ۴.۷

    const created = await db.$transaction(async (tx) => {
      const session = await tx.consultationSession.create({
        data: {
          beneficiaryId,
          consultantId,
          callId,
          type,
          sessionDate,
          startTime,
          endTime,
          topic,
          summary: body.summary ? String(body.summary) : null,
          outcome: body.outcome ? String(body.outcome) : null,
          recommendation: body.recommendation ? String(body.recommendation) : null,
          needsFollowup: Boolean(body.needsFollowup),
          status: "PENDING",
          createdByUserId: auth.id,
        },
      });
      // ثبت سابقه گردش کار: ثبت اولیه
      await tx.sessionApproval.create({
        data: { sessionId: session.id, action: "SUBMIT", byUserId: auth.id, comment: body.summary ? null : "ثبت اولیه جلسه" },
      });
      return session;
    });

    await logAudit(auth, "CREATE", "ConsultationSession", created.id, { type, topic });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
