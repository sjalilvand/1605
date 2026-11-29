import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// تعرفه خدمات با تاریخ اعتبار و قواعد مصوب — بخش ۴.۱۲ سند
export async function GET() {
  const auth = await requireModule("finance");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.tariff.findMany({
      orderBy: { validFrom: "desc" },
      include: { _count: { select: { financialRecords: true } } },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("finance");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const serviceType = String(body.serviceType ?? "");
    const title = String(body.title ?? "").trim();
    const amount = parseInt(String(body.amount ?? ""), 10);
    const validFrom = body.validFrom ? new Date(body.validFrom) : null;
    if (!serviceType || !title || !amount || amount <= 0 || !validFrom || isNaN(validFrom.getTime())) {
      return fail("نوع خدمت، عنوان، مبلغ و تاریخ اعتبار الزامی است.");
    }
    const created = await db.tariff.create({
      data: {
        serviceType,
        title,
        amount,
        validFrom,
        validTo: body.validTo ? new Date(body.validTo) : null,
        isActive: body.isActive ?? true,
      },
    });
    await logAudit(auth, "CREATE", "Tariff", created.id, { title, amount });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
