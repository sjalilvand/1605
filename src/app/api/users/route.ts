import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { ALL_SURVEY_PERMS } from "@/lib/survey";

// پارس امن CSV دسترسی‌های نظرسنجی
function csvPerms(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  return raw.map(String).filter((p) => ALL_SURVEY_PERMS.includes(p)).join(",");
}

function csvForms(raw: unknown): string {
  const valid = ["tel", "individual", "group"];
  if (!Array.isArray(raw)) return "";
  return raw.map(String).filter((k) => valid.includes(k)).join(",");
}

// مدیریت کاربران و نقش‌ها — بخش ۴.۱۴ و ۱۰ سند
export async function GET() {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true, username: true, fullName: true, role: true, phone: true, isActive: true, createdAt: true,
        userLevel: true, surveyRole: true, surveyPerms: true, allowedForms: true, accessLayer: true,
        department: true, position: true, provinceName: true, mustChangePassword: true,
        consultant: { select: { id: true, fullName: true } },
      },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const fullName = String(body.fullName ?? "").trim();
    const role = String(body.role ?? "");
    if (!username || username.length < 3) return fail("نام کاربری باید حداقل ۳ نویسه باشد.");
    if (password.length < 6) return fail("رمز عبور باید حداقل ۶ نویسه باشد.");
    if (!fullName) return fail("نام و نام خانوادگی الزامی است.");
    if (!(role in ROLES)) return fail("نقش انتخابی معتبر نیست.");
    const dup = await db.user.findUnique({ where: { username } });
    if (dup) return fail("این نام کاربری قبلاً ثبت شده است.");

    const created = await db.user.create({
      data: {
        username,
        passwordHash: hashPassword(password),
        fullName,
        role,
        phone: body.phone ? String(body.phone) : null,
        isActive: body.isActive ?? true,
        ...(body.userLevel !== undefined ? { userLevel: body.userLevel === "admin" ? "admin" : "user" } : {}),
        ...(body.surveyRole !== undefined ? { surveyRole: String(body.surveyRole || "viewer") } : {}),
        ...(body.surveyPerms !== undefined ? { surveyPerms: csvPerms(body.surveyPerms) } : {}),
        ...(body.allowedForms !== undefined ? { allowedForms: csvForms(body.allowedForms) } : {}),
        ...(body.accessLayer !== undefined ? { accessLayer: body.accessLayer === "department" ? "department" : "province" } : {}),
        ...(body.department !== undefined ? { department: String(body.department ?? "").trim() } : {}),
        ...(body.position !== undefined ? { position: String(body.position ?? "").trim() } : {}),
        ...(body.provinceName !== undefined ? { provinceName: String(body.provinceName ?? "").trim() } : {}),
      },
      select: { id: true, username: true, fullName: true, role: true, isActive: true },
    });
    await logAudit(auth, "CREATE", "User", created.id, { username, role });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
