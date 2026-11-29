import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// جزئیات جلسه همراه با تاریخچه کامل گردش تأیید — بخش ۵.۲ (ثبت سابقه)
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("sessions");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const session = await db.consultationSession.findUnique({
      where: { id },
      include: {
        beneficiary: true,
        consultant: { include: { specialties: { include: { specialty: true } } } },
        call: { include: { source: true } },
        approvals: { orderBy: { createdAt: "asc" }, include: { user: { select: { fullName: true, role: true } } } },
        followups: { include: { assignedTo: { select: { fullName: true } } } },
        referrals: true,
        survey: true,
        surveyRecord: {
          select: { id: true, formKey: true, firstName: true, lastName: true, surveyDate: true, criticism: true, contactOption: { select: { text: true } } },
        },
        evaluation: { include: { evaluator: { select: { fullName: true } } } },
        financialRecords: { include: { tariff: true } },
        createdByUser: { select: { fullName: true } },
      },
    });
    if (!session) return fail("جلسه یافت نشد.", 404);
    return ok(session);
  } catch (e) {
    return handle(e);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("sessions");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const session = await db.consultationSession.findUnique({ where: { id } });
    if (!session) return fail("جلسه یافت نشد.", 404);
    if (session.status === "APPROVED" && !["ADMIN", "CENTER_MANAGER", "SUPERVISOR"].includes(auth.role)) {
      return fail("جلسه تأییدشده فقط توسط مدیر یا ناظر قابل ویرایش است؛ اصلاح در تاریخچه ثبت می‌شود.");
    }

    const data: Record<string, unknown> = {};
    for (const k of ["topic", "summary", "outcome", "recommendation", "startTime", "endTime", "type"]) {
      if (body[k] !== undefined) data[k] = body[k] === "" ? null : String(body[k]);
    }
    if (body.sessionDate !== undefined && body.sessionDate) data.sessionDate = new Date(body.sessionDate);
    if (body.needsFollowup !== undefined) data.needsFollowup = Boolean(body.needsFollowup);
    if (body.consultantId !== undefined) data.consultantId = body.consultantId || undefined;
    if (body.callId !== undefined) data.callId = body.callId || null;

    const updated = await db.consultationSession.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "ConsultationSession", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
