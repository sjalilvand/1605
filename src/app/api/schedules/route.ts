import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// برنامه کاری اختصاصی مشاور، شیفت شناور، مرخصی و جانشین — بخش ۴.۴ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const consultantId = sp.get("consultantId") ?? "";
    const shiftId = sp.get("shiftId") ?? "";
    const where: Record<string, unknown> = {};
    if (consultantId) where.consultantId = consultantId;
    if (shiftId) where.shiftId = shiftId;
    const items = await db.consultantSchedule.findMany({
      where,
      orderBy: [{ shiftId: "asc" }, { date: "asc" }],
      include: {
        consultant: { select: { id: true, fullName: true, personnelCode: true } },
        shift: true,
        replacement: { select: { id: true, fullName: true } },
      },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const consultantId = String(body.consultantId ?? "");
    const shiftId = String(body.shiftId ?? "");
    if (!consultantId || !shiftId) return fail("انتخاب مشاور و شیفت الزامی است.");
    const date = body.date ? String(body.date) : null; // YYYY-MM-DD یا null برای برنامه هفتگی
    const dup = await db.consultantSchedule.findFirst({ where: { consultantId, shiftId, date } });
    if (dup) return fail("این برنامه کاری قبلاً برای مشاور ثبت شده است.");
    const created = await db.consultantSchedule.create({
      data: {
        consultantId,
        shiftId,
        date,
        isFloating: Boolean(body.isFloating),
        isOff: Boolean(body.isOff),
        replacementConsultantId: body.replacementConsultantId || null,
        note: body.note ? String(body.note) : null,
      },
      include: { consultant: { select: { fullName: true } }, shift: true },
    });
    await logAudit(auth, "CREATE", "ConsultantSchedule", created.id, { consultantId, shiftId, date });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
