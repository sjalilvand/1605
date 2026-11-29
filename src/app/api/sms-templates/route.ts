import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function POST(req: NextRequest) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const message = String(body.body ?? "").trim();
    if (!name || !message) return fail("نام قالب و متن پیام الزامی است.");
    const created = await db.smsTemplate.create({ data: { name, body: message } });
    await logAudit(auth, "CREATE", "SmsTemplate", created.id, { name });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
