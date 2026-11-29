import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("referrals");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.status !== undefined) data.status = String(body.status);
    if (body.result !== undefined) data.result = body.result ? String(body.result) : null;
    if (body.toConsultantId !== undefined) data.toConsultantId = body.toConsultantId || null;
    const updated = await db.referral.update({
      where: { id },
      data,
      include: {
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
        toConsultant: { select: { fullName: true } },
        toSpecialty: { select: { name: true } },
      },
    });
    await logAudit(auth, "UPDATE", "Referral", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
