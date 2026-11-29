import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// سوابق مالی جلسات تأییدشده؛ وضعیت پرداخت و شماره سند — بخش ۴.۱۲ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("finance");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") ?? "";
    const consultantId = sp.get("consultantId") ?? "";
    const from = sp.get("from");
    const to = sp.get("to");
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (consultantId) where.session = { consultantId };
    if (from || to) {
      where.createdAt = { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) };
    }
    const items = await db.financialRecord.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        session: {
          select: {
            id: true, type: true, sessionDate: true, topic: true,
            consultant: { select: { id: true, fullName: true, personnelCode: true } },
            beneficiary: { select: { code: true, firstName: true, lastName: true } },
          },
        },
        tariff: true,
      },
    });
    const totalAmount = items.reduce((s, r) => s + (r.status === "CANCELLED" ? 0 : r.amount), 0);
    const paidAmount = items.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0);
    return ok({ items, totalAmount, paidAmount, unpaidAmount: totalAmount - paidAmount });
  } catch (e) {
    return handle(e);
  }
}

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
