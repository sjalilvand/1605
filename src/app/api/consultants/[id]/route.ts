import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("consultants");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    for (const k of ["fullName", "education", "major", "employmentType", "location", "province", "notes"]) {
      if (body[k] !== undefined) data[k] = body[k] === "" ? null : String(body[k]);
    }
    if (body.capacity !== undefined) data.capacity = parseInt(String(body.capacity), 10) || 5;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.isOnline !== undefined) data.isOnline = Boolean(body.isOnline); // وضعیت آنلاین/آماده‌به‌کار پنل مشاور
    if (body.rating !== undefined) data.rating = body.rating === null ? null : Number(body.rating);
    if (body.personnelCode !== undefined && String(body.personnelCode).trim()) data.personnelCode = String(body.personnelCode).trim();
    if (body.specialtyIds !== undefined) {
      await db.consultantSpecialty.deleteMany({ where: { consultantId: id } });
      if ((body.specialtyIds as string[]).length) {
        await db.consultantSpecialty.createMany({
          data: (body.specialtyIds as string[]).map((sid: string, i: number) => ({
            consultantId: id,
            specialtyId: sid,
            isMain: i === 0,
          })),
        });
      }
    }
    const updated = await db.consultant.update({
      where: { id },
      data,
      include: { specialties: { include: { specialty: true } } },
    });
    await logAudit(auth, "UPDATE", "Consultant", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("consultants");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const count = await db.consultationSession.count({ where: { consultantId: id } });
    if (count > 0) return fail("این مشاور دارای جلسه ثبت‌شده است؛ وضعیت را غیرفعال کنید.");
    await db.consultant.delete({ where: { id } });
    await logAudit(auth, "DELETE", "Consultant", id);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
