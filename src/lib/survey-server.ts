// ابزارهای سمت سرور نظرسنجی — پورت scope.py، validation.py و national_code.py
// قیدهای سراسری: فقط داده‌های خودش + فرم‌های مجاز + قواعد لایه + محدودیت استانی
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fail } from "@/lib/api";
import { getSessionUser, SessionUser } from "@/lib/auth";
import { enDigits, jalaliStringToDate, gregorianToJalali } from "@/lib/jalali";
import { ALL_SURVEY_PERMS, SURVEY_FORMS, SURVEY_ROLE_DEFS, surveyFormBy } from "@/lib/survey";

export type SurveyUserRow = {
  id: string;
  role: string;
  userLevel: string;
  surveyRole: string;
  surveyPerms: string;
  allowedForms: string;
  accessLayer: string;
  department: string;
  position: string;
  provinceName: string;
};

export function parseCsv(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

export function isSurveyAdmin(user: SurveyUserRow): boolean {
  return user.userLevel === "admin" || user.role === "ADMIN";
}

/** دسترسی‌های نهایی — منطق یکسان با effective_permissions سامانه مبنا */
export function effectivePermissions(user: SurveyUserRow, roleDefPerms: string | null): string[] {
  if (isSurveyAdmin(user)) return [...ALL_SURVEY_PERMS];
  const own = parseCsv(user.surveyPerms).filter((p) => ALL_SURVEY_PERMS.includes(p));
  if (own.length) return ALL_SURVEY_PERMS.filter((p) => own.includes(p));
  const rp = parseCsv(roleDefPerms ?? "");
  if (rp.length) return ALL_SURVEY_PERMS.filter((p) => rp.includes(p));
  const fallback = SURVEY_ROLE_DEFS.find((r) => r.key === (user.surveyRole || "viewer"));
  return parseCsv(fallback?.permissions ?? "view");
}

export async function loadSurveyUser(user: SessionUser): Promise<{
  user: SurveyUserRow;
  perms: string[];
  roleName: string;
  roleLevel: string;
  allowedForms: string[];
} | null> {
  const row = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, role: true, userLevel: true, surveyRole: true, surveyPerms: true,
      allowedForms: true, accessLayer: true, department: true, position: true,
      provinceName: true, isActive: true,
    },
  });
  if (!row || !row.isActive) return null;
  const roleDef = await db.surveyRoleDef.findUnique({ where: { key: row.surveyRole || "viewer" } });
  const perms = effectivePermissions(row, roleDef?.permissions ?? null);
  return {
    user: row,
    perms,
    roleName: roleDef?.name ?? row.surveyRole,
    roleLevel: roleDef?.level ?? "user",
    allowedForms: parseCsv(row.allowedForms).filter((k) => surveyFormBy(k)),
  };
}

export type SurveyGuard = {
  user: SessionUser;
  row: SurveyUserRow;
  perms: string[];
  roleLevel: string;
};

/** احراز ورود + بارگذاری سیاق نظرسنجی؛ در صورت نبود دسترسی پاسخ خطا */
export async function requireSurvey(): Promise<SurveyGuard | NextResponse> {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  const ctx = await loadSurveyUser(user);
  if (!ctx) return fail("دسترسی به ماژول نظرسنجی مجاز نیست.", 403);
  return { user, row: ctx.user, perms: ctx.perms, roleLevel: ctx.roleLevel };
}

export function hasPerm(guard: SurveyGuard, perm: string): boolean {
  return guard.perms.includes(perm);
}

export function denyPerm(perm: string): NextResponse {
  const messages: Record<string, string> = {
    view: "دسترسی مشاهده به این بخش ندارید.",
    edit: "شما اجازهٔ ثبت یا ویرایش فرم ندارید.",
    print: "شما اجازهٔ چاپ و دریافت PDF ندارید.",
    export: "شما اجازهٔ گرفتن خروجی اکسل ندارید.",
    delete: "شما اجازهٔ حذف رکورد ندارید.",
    own_data: "شما اجازهٔ دیدن رکوردهای دیگر کاربران را ندارید.",
  };
  return fail(messages[perm] ?? "دسترسی مجاز نیست.", 403);
}

export function requireSurveyAdmin(guard: SurveyGuard): NextResponse | null {
  if (!isSurveyAdmin(guard.row)) return fail("این بخش فقط برای مدیر سامانه مجاز است.", 403);
  return null;
}

// ── قواعد لایه سازمانی (پورت form_access.py) ──
export async function layerRules(): Promise<Record<string, { province: boolean; department: boolean }>> {
  const rows = await db.surveyFormAccess.findMany();
  return Object.fromEntries(
    rows.map((r) => [r.formKey, { province: r.visibleToProvince, department: r.visibleToDepartment }])
  );
}

export function layerAllows(rules: Record<string, { province: boolean; department: boolean }>, formKey: string, layer: string): boolean {
  const rule = rules[formKey];
  if (!rule) return true; // پیش‌فرض: هر دو لایه می‌بینند
  return layer === "department" ? rule.department : rule.province;
}

/** مجموعه فرم‌های قابل مشاهده کاربر؛ null یعنی همه فرم‌های فعال */
export async function visibleFormKeys(row: SurveyUserRow): Promise<string[] | null> {
  if (isSurveyAdmin(row)) return null;
  const layer = (row.accessLayer || "province").trim() || "province";
  const rules = await layerRules();
  const enabled = SURVEY_FORMS.map((f) => f.key);
  let keys = enabled.filter((k) => layerAllows(rules, k, layer));
  const own = parseCsv(row.allowedForms).filter((k) => surveyFormBy(k) && enabled.includes(k));
  if (own.length) keys = keys.filter((k) => own.includes(k));
  return keys;
}

// ── محدودیت استانی (پورت scope.py) ──
async function provinceScopeId(row: SurveyUserRow): Promise<number | null> {
  if (isSurveyAdmin(row)) return null;
  const name = (row.provinceName || "").trim();
  if (!name) return null;
  const prov = await db.surveyProvince.findFirst({ where: { name } });
  return prov ? prov.id : -1; // نام نادرست → هیچ رکوردی فاش نشود
}

export function seesOnlyOwn(row: SurveyUserRow): boolean {
  return !isSurveyAdmin(row) && parseCsv(row.surveyPerms).includes("own_data") && !!row.surveyPerms;
}

/** شرط where مشترک همه گزارش‌ها — پورت apply_record_scope */
export async function applyRecordScope(row: SurveyUserRow): Promise<Record<string, unknown>> {
  if (isSurveyAdmin(row)) return {};
  const where: Record<string, unknown> = {};
  if (seesOnlyOwn(row)) {
    where.OR = [{ createdById: row.id }, { createdById: null }];
  }
  const keys = await visibleFormKeys(row);
  if (keys !== null) {
    where.formKey = keys.length ? { in: keys } : "__none__";
  }
  const pid = await provinceScopeId(row);
  if (pid !== null) where.provinceId = pid;
  return where;
}

export async function canViewRecord(row: SurveyUserRow, record: { formKey: string; provinceId: number; createdById: string | null }): Promise<boolean> {
  if (isSurveyAdmin(row)) return true;
  if (seesOnlyOwn(row) && record.createdById && record.createdById !== row.id) return false;
  const keys = await visibleFormKeys(row);
  if (keys !== null && !keys.includes(record.formKey || "tel")) return false;
  const pid = await provinceScopeId(row);
  if (pid !== null && record.provinceId !== pid) return false;
  return true;
}

// ── فیلترهای مشترک آرشیو/اکسل/داشبورد — پورت _apply_filters ──
export function toIntVal(v: unknown, fallback: number): number {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

export async function buildRecordWhere(sp: URLSearchParams, row: SurveyUserRow): Promise<Prisma.SurveyRecordWhereInput> {
  const scope = await applyRecordScope(row);
  const where: Prisma.SurveyRecordWhereInput = scope as Prisma.SurveyRecordWhereInput;

  const q = (sp.get("q") ?? "").trim();
  if (q) {
    where.OR = [
      where.OR,
      { firstName: { contains: q } },
      { lastName: { contains: q } },
      { nationalCode: { contains: q } },
      { phone: { contains: q } },
    ].filter(Boolean) as Prisma.SurveyRecordWhereInput["OR"];
  }
  const form = sp.get("form");
  if (form) where.formKey = form;
  const provinceId = toIntVal(sp.get("provinceId"), 0);
  if (provinceId) where.provinceId = provinceId;
  const countyId = toIntVal(sp.get("countyId"), 0);
  if (countyId) where.countyId = countyId;
  const contactId = toIntVal(sp.get("contactOptionId"), 0);
  if (contactId) where.contactOptionId = contactId;
  const counselor = sp.get("counselor");
  if (counselor) where.counselor = counselor.trim();
  const serviceType = sp.get("serviceType");
  if (serviceType) where.serviceType = serviceType.trim();
  if (sp.get("hasCriticism") === "1") where.criticism = { not: "" };
  if (sp.get("mine") === "1") where.createdById = row.id;

  const from = parseJalali((sp.get("from") ?? "").trim());
  if (from) where.surveyDate = { ...(where.surveyDate as object), gte: from.date };
  const to = parseJalali((sp.get("to") ?? "").trim());
  if (to) {
    const end = new Date(to.date);
    end.setHours(23, 59, 59, 999);
    where.surveyDate = { ...(where.surveyDate as object), lte: end };
  }
  return where;
}

// ── احراز هویت وب‌سرویس v1 با کلید X-API-Key ──
export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function authenticateApiKey(req: Request) {
  const key = req.headers.get("x-api-key") ?? "";
  if (!key) return null;
  const item = await db.surveyApiKey.findUnique({ where: { keyHash: hashApiKey(key) } });
  if (!item || !item.isActive) return null;
  await db.surveyApiKey.update({ where: { id: item.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  return item;
}

// ── اعتبارسنجی کد ملی (پورت national_code.py — الگوریتم رقم کنترلی) ──
export function normalizeNationalCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = enDigits(value).trim();
  if (!/^[0-9]{8,10}$/.test(code)) return null;
  const full = code.padStart(10, "0");
  if (new Set(full).size === 1) return null;
  const checksum = full.slice(0, 9).split("").reduce((acc, d, i) => acc + parseInt(d, 10) * (10 - i), 0);
  const remainder = checksum % 11;
  const expected = remainder < 2 ? remainder : 11 - remainder;
  return parseInt(full[9], 10) === expected ? full : null;
}

export function normalizeDigits(value: unknown): string {
  return typeof value === "string" ? enDigits(value) : "";
}

// ── تاریخ شمسی: پارس و برچسب ──
export function parseJalali(input: string): { date: Date; jalali: string } | null {
  const d = jalaliStringToDate(input);
  if (!d) return null;
  const { jy, jm, jd } = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return { date: d, jalali: `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}` };
}

// ── اعتبارسنجی کامل پیلود فرم (پورت validate_survey_payload) ──
export type SurveyPayloadError = { field: string; message: string };

export async function validateSurveyPayload(data: Record<string, unknown>) {
  const errors: SurveyPayloadError[] = [];
  const clean: Record<string, unknown> = {};
  const add = (field: string, message: string) => errors.push({ field, message });

  // فرم مبدأ
  const rawForm = String(data.formKey ?? data.form_key ?? "").trim();
  const form = surveyFormBy(rawForm) ?? surveyFormBy("tel");
  clean.formKey = form!.key;

  // نام و نام خانوادگی
  const firstName = String(data.firstName ?? "").trim();
  const lastName = String(data.lastName ?? "").trim();
  if (!firstName) add("firstName", "نام را وارد کنید.");
  else if (firstName.length < 2 || firstName.length > 60) add("firstName", "نام باید بین ۲ تا ۶۰ نویسه باشد.");
  if (!lastName) add("lastName", "نام خانوادگی را وارد کنید.");
  else if (lastName.length < 2 || lastName.length > 60) add("lastName", "نام خانوادگی باید بین ۲ تا ۶۰ نویسه باشد.");
  clean.firstName = firstName;
  clean.lastName = lastName;

  // کد ملی
  const code = normalizeNationalCode(data.nationalCode ?? data.national_code);
  if (!code) add("nationalCode", "کد ملی معتبر نیست؛ فقط ارقام مجاز است و رقم کنترلی باید درست باشد.");
  clean.nationalCode = code ?? "";

  // شماره تماس
  const phone = normalizeDigits(data.phone).trim();
  if (!/^09[0-9]{9}$/.test(phone)) add("phone", "شماره تماس باید به شکل ۱۱ رقمی و با ۰۹ آغاز شود.");
  clean.phone = phone;

  // استان و شهرستان
  const provinceId = parseInt(String(data.provinceId ?? ""), 10);
  const countyId = parseInt(String(data.countyId ?? ""), 10);
  const province = Number.isFinite(provinceId) ? await db.surveyProvince.findUnique({ where: { id: provinceId } }) : null;
  const county = Number.isFinite(countyId) ? await db.surveyCounty.findUnique({ where: { id: countyId } }) : null;
  if (!province) add("provinceId", "استان را انتخاب کنید.");
  if (!county) add("countyId", "شهرستان را انتخاب کنید.");
  else if (province && county.provinceId !== province.id) add("countyId", "شهرستان انتخاب‌شده با استان همخوان نیست.");
  clean.provinceId = province?.id ?? 0;
  clean.countyId = county?.id ?? 0;

  // تاریخ نظرسنجی — شمسی
  const parsed = parseJalali(normalizeDigits(data.surveyDate ?? data.survey_date ?? ""));
  if (!parsed) add("surveyDate", "تاریخ نامعتبر است؛ قالب درست مانند ۱۴۰۵/۰۸/۰۵ و مطابق تقویم شمسی باشد.");
  clean.surveyDate = parsed?.date ?? new Date();
  clean.surveyDateJalali = parsed?.jalali ?? "";

  // فیلدهای متنی اختیاری
  for (const [key, maxLen] of [["counselor", 120], ["serviceType", 120], ["supervisorName", 120], ["supervisorSignature", 255]] as const) {
    const rawKey = key === "serviceType" ? ["serviceType", "service_type"] : [key];
    let val = "";
    for (const k of rawKey) if (data[k] !== undefined) { val = String(data[k] ?? "").trim(); break; }
    if (val.length > maxLen) add(key, "این فیلد طولانی‌تر از حد مجاز است.");
    clean[key] = val;
  }

  // نقاط قوت و پیشنهاد بهبود
  for (const key of ["strengths", "strengthsExtra", "improvement", "improvementExtra"] as const) {
    const alt: Record<string, string> = { strengthsExtra: "strengths_extra", improvementExtra: "improvement_extra" };
    const val = String(data[key] ?? data[alt[key]] ?? "").trim();
    if (val.length > 500) add(key, "این فیلد طولانی‌تر از حد مجاز است (حداکثر ۵۰۰ نویسه).");
    clean[key] = val;
  }

  // انتقادات و پیشنهادات
  const criticism = String(data.criticism ?? "").trim();
  if (criticism.length > 2000) add("criticism", "بخش انتقادات و پیشنهادات حداکثر ۲۰۰۰ نویسه است.");
  clean.criticism = criticism;

  // تاریخ دریافت خدمت — اختیاری شمسی
  const rawServiceDate = normalizeDigits(data.serviceDate ?? data.service_date ?? "").trim();
  if (rawServiceDate) {
    const sd = parseJalali(rawServiceDate);
    if (!sd) add("serviceDate", "تاریخ دریافت خدمت نامعتبر است؛ قالب درست مانند ۱۴۰۵/۰۵/۱۰ است.");
    clean.serviceDate = sd?.jalali ?? rawServiceDate;
  } else {
    clean.serviceDate = "";
  }

  // اتصال به جلسه خدمت (اختیاری)
  const sessionId = String(data.sessionId ?? "").trim();
  if (sessionId) {
    const session = await db.consultationSession.findUnique({ where: { id: sessionId } });
    if (!session) add("sessionId", "جلسه متصل یافت نشد.");
    else {
      const existing = await db.surveyRecord.findUnique({ where: { sessionId } });
      const editId = String(data.editId ?? "").trim();
      if (existing && existing.id !== editId) add("sessionId", "برای این جلسه قبلاً نظرسنجی ثبت شده است.");
    }
  }
  clean.sessionId = sessionId || null;

  // وضعیت تماس — باید به همین فرم تعلق داشته باشد
  const contactId = parseInt(String(data.contactOptionId ?? ""), 10);
  const formContacts = await db.surveyContactOption.findMany({
    where: { isActive: true, formKeys: { contains: clean.formKey as string } },
    orderBy: { displayOrder: "asc" },
  });
  const contact = Number.isFinite(contactId) ? formContacts.find((c) => c.id === contactId) : null;
  if (!contact) add("contactOptionId", "وضعیت تماس را انتخاب کنید.");
  clean.contactOptionId = contact?.id ?? null;
  clean.contactRequiresAnswers = contact ? contact.requiresAnswers : true;

  // پاسخ‌های جدول — فقط سؤال‌های فعال همین فرم
  const activeQuestions = await db.surveyQuestion.findMany({
    where: { isActive: true, formKeys: { contains: clean.formKey as string } },
    orderBy: { displayOrder: "asc" },
  });
  const validLabels = new Set(["خیلی زیاد", "زیاد", "متوسط", "کم", "خیلی کم"]);
  const byQid = new Map<number, { questionId: number; valueLabel: string; valueScore: number }>();
  const rawAnswers = Array.isArray(data.answers) ? data.answers : [];
  const scoreMap: Record<string, number> = { "خیلی زیاد": 5, زیاد: 4, متوسط: 3, کم: 2, "خیلی کم": 1 };
  for (const item of rawAnswers) {
    if (!item || typeof item !== "object") continue;
    const it = item as Record<string, unknown>;
    const qid = parseInt(String(it.questionId ?? it.question_id ?? ""), 10);
    const label = String(it.value ?? it.valueLabel ?? "").trim();
    if (!activeQuestions.some((q) => q.id === qid)) continue;
    if (!validLabels.has(label)) {
      add(`answer_${qid}`, "مقدار پاسخ باید یکی از گزینه‌های جدول باشد.");
      continue;
    }
    byQid.set(qid, { questionId: qid, valueLabel: label, valueScore: scoreMap[label] ?? 0 });
  }
  const missing = activeQuestions.some((q) => !byQid.has(q.id));
  if (clean.contactRequiresAnswers && missing) {
    add("answers", "برای وضعیت تماس انتخاب‌شده، تکمیل همه سؤال‌های جدول الزامی است.");
  }
  clean.answers = activeQuestions.filter((q) => byQid.has(q.id)).map((q) => byQid.get(q.id)!);
  clean.activeQuestions = activeQuestions.map((q) => q.id);

  return { errors, clean };
}
