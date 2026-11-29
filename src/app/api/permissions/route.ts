// ماتریس گرافیکی دسترسی نقش × ماژول — ذخیره در دیتابیس و جایگزین مقادیر ثابت
// GET: ماتریس تلفیقی (پیش‌فرض کد + ردیف‌های دیتابیس) برای همه کاربران واردشده
// PUT: به‌روزرسانی سلول‌ها — فقط ADMIN
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok, requireUser } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { MODULE_PERMISSIONS, ROLES } from "@/lib/constants";
import { SURVEY_MODULE_DEFAULTS, SURVEY_MODULE_LABELS } from "@/lib/survey";

const MAIN_MODULE_LABELS: Record<string, string> = {
  dashboard: "داشبورد",
  beneficiaries: "مددجویان",
  calls: "تماس‌ها",
  consultants: "مشاوران",
  shifts: "شیفت‌ها",
  sessions: "جلسات مشاوره",
  approvals: "تأیید جلسات",
  followups: "پیگیری",
  referrals: "ارجاع",
  surveys: "نظرسنجی",
  evaluations: "ارزیابی تخصصی",
  finance: "مالی",
  sms: "پیامک",
  reports: "گزارش‌ها",
  users: "کاربران",
  settings: "تنظیمات",
  audit: "لاگ رخدادها",
};

function moduleLabels(): Record<string, string> {
  return { ...MAIN_MODULE_LABELS, ...SURVEY_MODULE_LABELS };
}

function moduleDefaults(): Record<string, string[]> {
  return { ...MODULE_PERMISSIONS, ...SURVEY_MODULE_DEFAULTS };
}

export async function GET() {
  const auth = await requireUser();
  if (isNextResponse(auth)) return auth;
  try {
    const defaults = moduleDefaults();
    const rows = await db.modulePermission.findMany();
    const matrix: Record<string, Record<string, boolean>> = {};
    const modules = Object.keys(defaults);
    const roleKeys = Object.keys(ROLES);
    for (const role of roleKeys) {
      matrix[role] = {};
      for (const mod of modules) {
        const override = rows.find((r) => r.roleKey === role && r.moduleKey === mod);
        matrix[role][mod] = override ? override.allowed : (defaults[mod] ?? []).includes(role);
      }
    }
    return ok({
      matrix,
      modules: modules.map((key) => ({ key, label: moduleLabels()[key] ?? key, group: key.startsWith("survey") ? "survey" : "main" })),
      roles: roleKeys.map((key) => ({ key, label: key })),
    });
  } catch (e) {
    return handle(e);
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireUser();
  if (isNextResponse(auth)) return auth;
  if (auth.role !== "ADMIN") return fail("تنظیم ماتریس دسترسی فقط برای مدیر سامانه مجاز است.", 403);
  try {
    const body = await req.json();
    const updates = Array.isArray(body.updates) ? body.updates : [];
    const validRoles = new Set(Object.keys(ROLES));
    const validModules = new Set(Object.keys(moduleDefaults()));
    for (const u of updates) {
      const roleKey = String(u.roleKey ?? "");
      const moduleKey = String(u.moduleKey ?? "");
      if (!validRoles.has(roleKey) || !validModules.has(moduleKey)) continue;
      await db.modulePermission.upsert({
        where: { roleKey_moduleKey: { roleKey, moduleKey } },
        update: { allowed: !!u.allowed },
        create: { roleKey, moduleKey, allowed: !!u.allowed },
      });
    }
    await logAudit(auth, "UPDATE", "ModulePermission", null, { updates: updates.length });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
