import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// ثبت نتیجه پیگیری: تماس، عدم پاسخگویی، نیاز به جلسه مجدد، تکمیل — بخش ۴.۸ سند
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("followups");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.status !== undefined) data.status = String(body.status);
    if (body.result !== undefined) data.result = body.result ? String(body.result) : null;
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;
    if (body.priority !== undefined) data.priority = String(body.priority);
    if (body.dueDate !== undefined && body.dueDate) data.dueDate = new Date(body.dueDate);
    if (body.assignedToId !== undefined) data.assignedToId = body.assignedToId || undefined;
    data.updatedAt = new Date();

    const updated = await db.followUp.update({
      where: { id },
      data,
      include: {
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
        assignedTo: { select: { fullName: true } },
        session: { select: { topic: true } },
      },
    });
    await logAudit(auth, "UPDATE", "FollowUp", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("followups");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    await db.followUp.delete({ where: { id } });
    await logAudit(auth, "DELETE", "FollowUp", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
