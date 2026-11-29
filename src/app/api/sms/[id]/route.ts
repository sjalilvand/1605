import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("sms");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.status !== undefined) {
      data.status = String(body.status);
      if (body.status === "SENT") data.sentAt = new Date();
    }
    if (body.error !== undefined) data.error = body.error ? String(body.error) : null;
    const updated = await db.smsMessage.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "SmsMessage", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
