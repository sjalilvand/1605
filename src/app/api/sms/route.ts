import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// پیامک و یادآوری: قالب، ارسال، وضعیت و کنترل تکرار — بخش ۴.۹ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("sms");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") ?? "";
    const kind = sp.get("kind") ?? "";
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (kind) where.kind = kind;
    const page = toInt(sp.get("page"), 1);
    const pageSize = toInt(sp.get("pageSize"), 30);
    const [total, items, templates] = await Promise.all([
      db.smsMessage.count({ where }),
      db.smsMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          beneficiary: { select: { code: true, firstName: true, lastName: true } },
          session: { select: { topic: true } },
        },
      }),
      db.smsTemplate.findMany({ orderBy: { name: "asc" } }),
    ]);
    return ok({ total, page, pageSize, items, templates });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("sms");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const message = String(body.body ?? "").trim();
    if (!phone || phone.length < 10) return fail("شماره موبایل معتبر وارد کنید.");
    if (!message) return fail("متن پیام الزامی است.");
    if (!body.beneficiaryId) return fail("انتخاب مددجو برای رعایت مجوز ارتباطی الزامی است."); // مبنای مجاز ارتباطی

    // کنترل تکرار: پیام یکسان به یک شماره در ۱۰ دقیقه اخیر
    const dup = await db.smsMessage.findFirst({
      where: { phone, body: message, createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } },
    });
    if (dup) return fail("این پیام به همین شماره به‌تازگی ثبت شده است؛ ارسال تکراری مجاز نیست.");

    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
    const sendNow = !scheduledAt || scheduledAt <= new Date();
    const created = await db.smsMessage.create({
      data: {
        phone,
        body: message,
        beneficiaryId: body.beneficiaryId || null,
        sessionId: body.sessionId || null,
        kind: body.kind ?? "CUSTOM",
        scheduledAt,
        status: sendNow ? "SENT" : "PENDING",
        sentAt: sendNow ? new Date() : null,
        createdByUserId: auth.id,
      },
      include: { beneficiary: { select: { code: true, firstName: true, lastName: true } } },
    });
    await logAudit(auth, "CREATE", "SmsMessage", created.id, { phone, kind: created.kind, status: created.status });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
