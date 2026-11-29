import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// رد جلسه — ثبت دلیل الزامی است (بخش ۴.۷ سند)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("approvals");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = String(body?.reason ?? "").trim();
    if (!reason) return fail("دلیل رد جلسه الزامی است و در تاریخچه ثبت می‌شود.");

    const session = await db.consultationSession.findUnique({ where: { id } });
    if (!session) return fail("جلسه یافت نشد.", 404);
    if (session.status === "APPROVED") return fail("جلسه تأییدشده قابل رد نیست.");

    const result = await db.$transaction(async (tx) => {
      const updated = await tx.consultationSession.update({
        where: { id },
        data: { status: "REJECTED", rejectionReason: reason },
      });
      await tx.sessionApproval.create({
        data: { sessionId: id, action: "REJECT", byUserId: auth.id, comment: reason },
      });
      return updated;
    });

    await logAudit(auth, "REJECT", "ConsultationSession", id, { reason });
    return ok(result);
  } catch (e) {
    return handle(e);
  }
}
