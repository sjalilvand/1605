import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    for (const k of ["name", "systemType", "direction"]) {
      if (body[k] !== undefined) data[k] = String(body[k]);
    }
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    const updated = await db.callSource.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "CallSource", id, data);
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
    const count = await db.callRecord.count({ where: { sourceId: id } });
    if (count > 0) return fail("این مبدأ دارای تماس ثبت‌شده است و قابل حذف نیست؛ آن را غیرفعال کنید.");
    await db.callSource.delete({ where: { id } });
    await logAudit(auth, "DELETE", "CallSource", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
