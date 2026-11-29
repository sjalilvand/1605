import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// مدیریت مشاوران: پروفایل، تخصص، ظرفیت و وضعیت — بخش ۴.۳ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("consultants");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() ?? "";
    const active = sp.get("active") ?? "";
    const online = sp.get("online") ?? "";
    const specialtyId = sp.get("specialtyId") ?? "";

    const where: Record<string, unknown> = {};
    if (active === "1") where.isActive = true;
    if (active === "0") where.isActive = false;
    if (online === "1") where.isOnline = true;
    if (q) {
      where.OR = [{ fullName: { contains: q } }, { personnelCode: { contains: q } }, { major: { contains: q } }];
    }
    if (specialtyId) where.specialties = { some: { specialtyId } };

    const items = await db.consultant.findMany({
      where,
      orderBy: { fullName: "asc" },
      include: {
        specialties: { include: { specialty: true } },
        _count: { select: { sessions: true } },
      },
    });
    return ok(
      items.map((c) => ({
        ...c,
        specialtyNames: c.specialties.map((s) => s.specialty.name),
        mainSpecialty: c.specialties.find((s) => s.isMain)?.specialty.name ?? c.specialties[0]?.specialty.name ?? null,
        sessionsCount: c._count.sessions,
        _count: undefined,
      }))
    );
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("consultants");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const personnelCode = String(body.personnelCode ?? "").trim();
    if (!fullName || !personnelCode) return fail("نام و کد پرسنلی مشاور الزامی است.");
    const created = await db.consultant.create({
      data: {
        fullName,
        personnelCode,
        education: body.education ? String(body.education) : null,
        major: body.major ? String(body.major) : null,
        employmentType: body.employmentType ?? "FULL_TIME",
        location: body.location ? String(body.location) : null,
        province: body.province ? String(body.province) : null,
        capacity: body.capacity ? parseInt(String(body.capacity), 10) || 5 : 5,
        isActive: body.isActive ?? true,
        notes: body.notes ? String(body.notes) : null,
        specialties: body.specialtyIds?.length
          ? {
              create: (body.specialtyIds as string[]).map((sid: string, i: number) => ({
                specialtyId: sid,
                isMain: i === 0,
              })),
            }
          : undefined,
      },
      include: { specialties: { include: { specialty: true } } },
    });
    await logAudit(auth, "CREATE", "Consultant", created.id, { fullName, personnelCode });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
