import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// ارجاع پرونده به مشاور/تخصص دیگر — بخش ۴.۸ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("referrals");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") ?? "";
    const beneficiaryId = sp.get("beneficiaryId") ?? "";
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (beneficiaryId) where.beneficiaryId = beneficiaryId;
    const items = await db.referral.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
        session: { select: { topic: true } },
        fromConsultant: { select: { fullName: true } },
        toConsultant: { select: { fullName: true } },
        toSpecialty: { select: { name: true } },
      },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("referrals");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const beneficiaryId = String(body.beneficiaryId ?? "");
    const reason = String(body.reason ?? "").trim();
    if (!beneficiaryId || !reason) return fail("مددجو و دلیل ارجاع الزامی است.");
    if (!body.toConsultantId && !body.toSpecialtyId) return fail("مشاور مقصد یا تخصص مقصد باید انتخاب شود.");
    const created = await db.referral.create({
      data: {
        beneficiaryId,
        sessionId: body.sessionId || null,
        fromConsultantId: body.fromConsultantId || null,
        toConsultantId: body.toConsultantId || null,
        toSpecialtyId: body.toSpecialtyId || null,
        reason,
      },
      include: {
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
        toConsultant: { select: { fullName: true } },
        toSpecialty: { select: { name: true } },
      },
    });
    await logAudit(auth, "CREATE", "Referral", created.id, { beneficiaryId, reason });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
