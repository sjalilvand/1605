import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = String(body.name);
    if (body.startTime !== undefined) {
      if (!/^\d{2}:\d{2}$/.test(String(body.startTime))) return fail("قالب ساعت باید HH:MM باشد.");
      data.startTime = String(body.startTime);
    }
    if (body.endTime !== undefined) {
      if (!/^\d{2}:\d{2}$/.test(String(body.endTime))) return fail("قالب ساعت باید HH:MM باشد.");
      data.endTime = String(body.endTime);
    }
    if (body.days !== undefined) data.days = JSON.stringify(body.days);
    if (body.capacity !== undefined) data.capacity = parseInt(String(body.capacity), 10) || 10;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    const updated = await db.shift.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "Shift", id, data);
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
    const count = await db.consultantSchedule.count({ where: { shiftId: id } });
    if (count > 0) return fail("ابتدا برنامه‌های کاری متصل به این شیفت را حذف کنید.");
    await db.shift.delete({ where: { id } });
    await logAudit(auth, "DELETE", "Shift", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
