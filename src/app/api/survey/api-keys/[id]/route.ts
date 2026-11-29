// فعال/غیرفعال‌سازی و حذف کلید وب‌سرویس — پورت api_keys.py
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { requireSurvey, requireSurveyAdmin } from "@/lib/survey-server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const { id } = await params;
    const body = await req.json();
    const item = await db.surveyApiKey.findUnique({ where: { id } });
    if (!item) return fail("کلید یافت نشد.", 404);
    const updated = await db.surveyApiKey.update({ where: { id }, data: { isActive: !!body.isActive } });
    await logAudit(guard.user, "UPDATE", "SurveyApiKey", id, { isActive: updated.isActive });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const { id } = await params;
    const item = await db.surveyApiKey.findUnique({ where: { id } });
    if (!item) return fail("کلید یافت نشد.", 404);
    await db.surveyApiKey.delete({ where: { id } });
    await logAudit(guard.user, "DELETE", "SurveyApiKey", id, { name: item.name });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
