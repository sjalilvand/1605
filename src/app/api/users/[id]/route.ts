import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { ALL_SURVEY_PERMS } from "@/lib/survey";

function csvPerms(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  return raw.map(String).filter((p) => ALL_SURVEY_PERMS.includes(p)).join(",");
}

function csvForms(raw: unknown): string {
  const valid = ["tel", "individual", "group"];
  if (!Array.isArray(raw)) return "";
  return raw.map(String).filter((k) => valid.includes(k)).join(",");
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.fullName !== undefined) data.fullName = String(body.fullName);
    if (body.phone !== undefined) data.phone = body.phone ? String(body.phone) : null;
    if (body.role !== undefined) {
      if (!(body.role in ROLES)) return fail("نقش انتخابی معتبر نیست.");
      data.role = String(body.role);
    }
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.password) {
      const password = String(body.password);
      if (password.length < 6) return fail("رمز عبور باید حداقل ۶ نویسه باشد.");
      data.passwordHash = hashPassword(password);
      data.mustChangePassword = false;
    }
    if (body.userLevel !== undefined) data.userLevel = body.userLevel === "admin" ? "admin" : "user";
    if (body.surveyRole !== undefined) data.surveyRole = String(body.surveyRole || "viewer");
    if (body.surveyPerms !== undefined) data.surveyPerms = csvPerms(body.surveyPerms);
    if (body.allowedForms !== undefined) data.allowedForms = csvForms(body.allowedForms);
    if (body.accessLayer !== undefined) data.accessLayer = body.accessLayer === "department" ? "department" : "province";
    if (body.department !== undefined) data.department = String(body.department ?? "").trim();
    if (body.position !== undefined) data.position = String(body.position ?? "").trim();
    if (body.provinceName !== undefined) data.provinceName = String(body.provinceName ?? "").trim();
    if (body.mustChangePassword !== undefined) data.mustChangePassword = Boolean(body.mustChangePassword);
    if (data.isActive === false && id === auth.id) return fail("غیرفعال‌سازی حساب خودتان مجاز نیست.");
    if (data.userLevel === "user" && id === auth.id) return fail("تنزل سطح حساب خودتان مجاز نیست.");
    const updated = await db.user.update({
      where: { id },
      data,
      select: { id: true, username: true, fullName: true, role: true, isActive: true, phone: true, userLevel: true, surveyRole: true, accessLayer: true },
    });
    await logAudit(auth, "UPDATE", "User", id, { ...data, passwordHash: undefined });
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
