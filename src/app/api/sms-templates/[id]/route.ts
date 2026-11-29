import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = String(body.name);
    if (body.body !== undefined) data.body = String(body.body);
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    const updated = await db.smsTemplate.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "SmsTemplate", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    await db.smsTemplate.delete({ where: { id } });
    await logAudit(auth, "DELETE", "SmsTemplate", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
