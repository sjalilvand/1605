// کلیدهای وب‌سرویس — پورت api_keys.py
// فقط هش SHA-256 ذخیره می‌شود؛ کلید کامل فقط هنگام ساخت یک‌بار نمایش داده می‌شود
import { NextRequest } from "next/server";
import { createHash, randomBytes } from "crypto";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { requireSurvey, requireSurveyAdmin } from "@/lib/survey-server";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function GET() {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const items = await db.surveyApiKey.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, keyPrefix: true, isActive: true, createdAt: true, lastUsedAt: true },
    });
    return ok({ items });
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
    if (!name) return fail("نام کلید را وارد کنید.");
    if (name.length > 120) return fail("نام کلید حداکثر ۱۲۰ نویسه است.");
    const raw = `sk_${randomBytes(24).toString("hex")}`;
    const created = await db.surveyApiKey.create({
      data: {
        name,
        keyHash: hashApiKey(raw),
        keyPrefix: raw.slice(0, 10),
      },
    });
    await logAudit(guard.user, "CREATE", "SurveyApiKey", created.id, { name });
    return ok({ id: created.id, name, key: raw }, 201); // کلید فقط یک‌بار برمی‌گردد
  } catch (e) {
    return handle(e);
  }
}
