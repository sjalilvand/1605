import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.isFloating !== undefined) data.isFloating = Boolean(body.isFloating);
    if (body.isOff !== undefined) data.isOff = Boolean(body.isOff);
    if (body.replacementConsultantId !== undefined) data.replacementConsultantId = body.replacementConsultantId || null;
    if (body.note !== undefined) data.note = body.note ? String(body.note) : null;
    if (body.date !== undefined) data.date = body.date ? String(body.date) : null;
    const updated = await db.consultantSchedule.update({
      where: { id },
      data,
      include: { consultant: { select: { fullName: true } }, shift: true },
    });
    await logAudit(auth, "UPDATE", "ConsultantSchedule", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    await db.consultantSchedule.delete({ where: { id } });
    await logAudit(auth, "DELETE", "ConsultantSchedule", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
