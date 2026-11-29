import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// تأیید جلسه — گردش کار بخش ۵.۲ سند؛ جلوگیری از تأیید تکراری (بخش ۴.۷)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("approvals");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const session = await db.consultationSession.findUnique({ where: { id } });
    if (!session) return fail("جلسه یافت نشد.", 404);
    if (session.status === "APPROVED") return fail("این جلسه قبلاً تأیید شده است و تأیید تکراری مجاز نیست.");
    if (session.status === "REJECTED") return fail("جلسه ردشده است؛ ابتدا باید اصلاح و مجدداً ثبت شود.");

    const result = await db.$transaction(async (tx) => {
      const updated = await tx.consultationSession.update({
        where: { id },
        data: { status: "APPROVED", rejectionReason: null },
      });
      await tx.sessionApproval.create({
        data: {
          sessionId: id,
          action: "APPROVE",
          byUserId: auth.id,
          comment: body.comment ? String(body.comment) : null,
        },
      });
      // محاسبه مالی خودکار بر اساس تعرفه مصوب برای جلسات واجد شرایط (بخش ۴.۱۲)
      const serviceType = ["PHONE", "IN_PERSON", "FOLLOWUP", "EXTRA"].includes(updated.type) ? updated.type : null;
      if (serviceType) {
        const tariffs = await tx.tariff.findMany({
          where: { serviceType, isActive: true, validFrom: { lte: updated.sessionDate } },
          orderBy: { validFrom: "desc" },
        });
        const tariff = tariffs.find((t) => !t.validTo || t.validTo >= updated.sessionDate) ?? null;
        if (tariff) {
          const dup = await tx.financialRecord.findFirst({ where: { sessionId: id, tariffId: tariff.id } });
          if (!dup) {
            await tx.financialRecord.create({
              data: { sessionId: id, tariffId: tariff.id, amount: tariff.amount, status: "UNPAID" },
            });
          }
        }
      }
      return updated;
    });

    await logAudit(auth, "APPROVE", "ConsultationSession", id, { comment: body.comment ?? null });
    return ok(result);
  } catch (e) {
    return handle(e);
  }
}
