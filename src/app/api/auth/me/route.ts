// سیاق کاربر جاری — شامل ماژول نظرسنجی (سطح، نقش، دسترسی‌ها، فرم‌های مجاز، لایه)
import { getSessionUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { loadSurveyUser, visibleFormKeys } from "@/lib/survey-server";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  const ctx = await loadSurveyUser(user);
  if (!ctx) return fail("ابتدا وارد سامانه شوید.", 401);
  const visible = await visibleFormKeys(ctx.user);
  return ok({
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    survey: {
      level: ctx.user.userLevel === "admin" || ctx.user.role === "ADMIN" ? "admin" : "user",
      role: ctx.user.surveyRole,
      roleName: ctx.roleName,
      perms: ctx.perms,
      allowedForms: ctx.allowedForms,
      visibleForms: visible ?? ["tel", "individual", "group"],
      layer: (ctx.user.accessLayer || "province") as "province" | "department",
      department: ctx.user.department,
      provinceName: ctx.user.provinceName,
      mustChangePassword: !!(ctx.user as { mustChangePassword?: boolean }).mustChangePassword,
    },
  });
}
