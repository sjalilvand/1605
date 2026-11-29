import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

const DEFAULT_SETTINGS: Record<string, string> = {
  center_name: "مرکز مشاوره خدمات مددجویی",
  work_start_time: "08:00",
  work_end_time: "20:00",
  work_days: "0,1,2,3,4",
  default_call_source: "165",
  session_approval_deadline_hours: "48",
  followup_default_days: "3",
  sms_sender_name: "مرکز مشاوره",
};

// تنظیمات عمومی: ساعات کاری، مهلت تأیید، پارامترهای پیش‌فرض — بخش ۴.۱۴ سند
export async function GET() {
  const auth = await requireModule("dashboard");
  if (isNextResponse(auth)) return auth;
  try {
    const rows = await db.setting.findMany();
    const map: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const r of rows) map[r.key] = r.value;
    return ok(map);
  } catch (e) {
    return handle(e);
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    if (typeof body !== "object" || body === null) return fail("داده تنظیمات نامعتبر است.");
    const entries = Object.entries(body as Record<string, unknown>).filter(([k]) => k in DEFAULT_SETTINGS);
    for (const [key, value] of entries) {
      await db.setting.upsert({ where: { key }, update: { value: String(value) }, create: { key, value: String(value) } });
    }
    await logAudit(auth, "UPDATE", "Setting", null, entries);
    const rows = await db.setting.findMany();
    const map: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const r of rows) map[r.key] = r.value;
    return ok(map);
  } catch (e) {
    return handle(e);
  }
}
