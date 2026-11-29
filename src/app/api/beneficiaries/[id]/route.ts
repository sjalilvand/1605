import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// پرونده ۳۶۰ درجه مددجو با خط زمانی رویدادها — بخش ۴.۱ و ۱۲ سند
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("beneficiaries");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const b = await db.beneficiary.findUnique({
      where: { id },
      include: {
        contacts: true,
        calls: {
          orderBy: { startedAt: "desc" },
          include: { source: true, consultant: { select: { fullName: true } } },
        },
        sessions: {
          orderBy: { sessionDate: "desc" },
          include: { consultant: { select: { fullName: true } } },
        },
        followups: {
          orderBy: { dueDate: "desc" },
          include: { assignedTo: { select: { fullName: true } } },
        },
        referrals: {
          orderBy: { createdAt: "desc" },
          include: {
            toConsultant: { select: { fullName: true } },
            toSpecialty: { select: { name: true } },
          },
        },
        smsMessages: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });
    if (!b) return fail("پرونده مددجو یافت نشد.", 404);

    const timeline = [
      ...b.calls.map((c) => ({ kind: "CALL", at: c.startedAt, data: c })),
      ...b.sessions.map((s) => ({ kind: "SESSION", at: s.sessionDate, data: s })),
      ...b.followups.map((f) => ({ kind: "FOLLOWUP", at: f.dueDate, data: f })),
      ...b.referrals.map((r) => ({ kind: "REFERRAL", at: r.createdAt, data: r })),
      ...b.smsMessages.map((m) => ({ kind: "SMS", at: m.createdAt, data: m })),
    ].sort((a, x) => (x.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));

    return ok({ ...b, nationalId: b.nationalId ? b.nationalId.slice(0, 4) + "****" : null, timeline });
  } catch (e) {
    return handle(e);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("beneficiaries");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    for (const k of ["firstName", "lastName", "phone", "altPhone", "province", "city", "status", "notes"]) {
      if (body[k] !== undefined) data[k] = body[k] === "" ? null : String(body[k]);
    }
    if (body.nationalId !== undefined) data.nationalId = body.nationalId ? String(body.nationalId) : null;
    const updated = await db.beneficiary.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "Beneficiary", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("users"); // حذف فقط برای مدیر سامانه
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    await db.beneficiary.delete({ where: { id } });
    await logAudit(auth, "DELETE", "Beneficiary", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
