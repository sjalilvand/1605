// نقش‌های نظرسنجی — سیستمی + سفارشی — پورت api_roles.py
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { requireSurvey, requireSurveyAdmin } from "@/lib/survey-server";
import { ALL_SURVEY_PERMS } from "@/lib/survey";

export async function GET() {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  try {
    const roles = await db.surveyRoleDef.findMany({ orderBy: [{ displayOrder: "asc" }, { id: "asc" }] });
    return ok({ roles });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const level = body.level === "admin" ? "admin" : "user";
    const permissions = parsePerms(body.permissions);
    if (!name) return fail("نام نقش را وارد کنید.");
    if (name.length > 80) return fail("نام نقش حداکثر ۸۰ نویسه است.");
    const last = await db.surveyRoleDef.findFirst({ orderBy: [{ displayOrder: "desc" }] });
    const created = await db.surveyRoleDef.create({
      data: {
        key: `role_${Date.now().toString(36)}`,
        name,
        description,
        level,
        permissions,
        isSystem: false,
        displayOrder: (last?.displayOrder ?? 100) + 1,
      },
    });
    await logAudit(guard.user, "CREATE", "SurveyRoleDef", String(created.id), { name });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const body = await req.json();
    const id = parseInt(String(body.id ?? ""), 10);
    if (!Number.isFinite(id)) return fail("شناسه نامعتبر است.");
    const role = await db.surveyRoleDef.findUnique({ where: { id } });
    if (!role) return fail("نقش یافت نشد.", 404);
    const data: Record<string, unknown> = {};
    if (body.name !== undefined && String(body.name).trim()) data.name = String(body.name).trim();
    if (body.description !== undefined) data.description = String(body.description).trim();
    if (body.level !== undefined) data.level = body.level === "admin" ? "admin" : "user";
    if (body.permissions !== undefined) data.permissions = parsePerms(body.permissions);
    const updated = await db.surveyRoleDef.update({ where: { id }, data });
    await logAudit(guard.user, "UPDATE", "SurveyRoleDef", String(id), { name: updated.name });
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const id = parseInt(req.nextUrl.searchParams.get("id") ?? "", 10);
    if (!Number.isFinite(id)) return fail("شناسه نامعتبر است.");
    const role = await db.surveyRoleDef.findUnique({ where: { id } });
    if (!role) return fail("نقش یافت نشد.", 404);
    if (role.isSystem) return fail("نقش‌های سیستمی قابل حذف نیستند.");
    const users = await db.user.count({ where: { surveyRole: role.key } });
    if (users > 0) return fail(`این نقش به ${users} کاربر اختصاص دارد؛ ابتدا نقش آن‌ها را تغییر دهید.`);
    await db.surveyRoleDef.delete({ where: { id } });
    await logAudit(guard.user, "DELETE", "SurveyRoleDef", String(id), { name: role.name });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

function parsePerms(raw: unknown): string {
  if (!Array.isArray(raw)) return "view";
  const valid = raw.map(String).filter((p) => ALL_SURVEY_PERMS.includes(p));
  return valid.length ? valid.join(",") : "view";
}
