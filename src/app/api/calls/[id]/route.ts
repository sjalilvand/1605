import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// ویرایش نتیجه تماس و اتصال به پرونده مددجو
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("calls");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const existing = await db.callRecord.findUnique({ where: { id } });
    if (!existing) return fail("تماس یافت نشد.", 404);

    const data: Record<string, unknown> = {};
    if (body.result !== undefined) data.result = body.result ? String(body.result) : null;
    if (body.status !== undefined) data.status = String(body.status);
    if (body.consultantId !== undefined) data.consultantId = body.consultantId || null;
    if (body.beneficiaryId !== undefined) data.beneficiaryId = body.beneficiaryId || null;
    if (body.recordingUrl !== undefined) data.recordingUrl = body.recordingUrl ? String(body.recordingUrl) : null;

    const updated = await db.callRecord.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "CallRecord", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    await db.callRecord.delete({ where: { id } });
    await logAudit(auth, "DELETE", "CallRecord", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

export const dynamic = "force-dynamic";
void toInt;
