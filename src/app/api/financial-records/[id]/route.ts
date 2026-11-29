// به‌روزرسانی وضعیت پرداخت/شماره سند یک رکورد مالی — مسیر پویا
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";
import { logAudit } from "@/lib/auth";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("finance");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.status !== undefined) {
      data.status = String(body.status);
      if (body.status === "PAID") data.paidAt = new Date();
      if (body.status === "UNPAID") data.paidAt = null;
    }
    if (body.documentNo !== undefined) data.documentNo = body.documentNo ? String(body.documentNo) : null;
    const updated = await db.financialRecord.update({
      where: { id },
      data,
      include: { session: { select: { topic: true } }, tariff: true },
    });
    await logAudit(auth, "UPDATE", "FinancialRecord", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
