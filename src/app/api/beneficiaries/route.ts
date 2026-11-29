import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// فهرست مددجویان با جستجو (شناسه، نام، شماره تماس) — بخش ۴.۱ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("beneficiaries");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() ?? "";
    const status = sp.get("status") ?? "";
    const province = sp.get("province") ?? "";
    const page = toInt(sp.get("page"), 1);
    const pageSize = toInt(sp.get("pageSize"), 20);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (province) where.province = { contains: province };
    if (q) {
      where.OR = [
        { code: { contains: q } },
        { firstName: { contains: q } },
        { lastName: { contains: q } },
        { phone: { contains: q } },
        { nationalId: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      db.beneficiary.count({ where }),
      db.beneficiary.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          calls: { select: { id: true } },
          sessions: { select: { id: true, status: true } },
          followups: { select: { id: true, status: true, dueDate: true } },
        },
      }),
    ]);

    return ok({
      total,
      page,
      pageSize,
      items: items.map((b) => ({
        ...b,
        nationalId: b.nationalId ? b.nationalId.slice(0, 4) + "****" : null, // حداقل‌سازی اطلاعات حساس
        callsCount: b.calls.length,
        sessionsCount: b.sessions.length,
        approvedSessions: b.sessions.filter((s) => s.status === "APPROVED").length,
        pendingFollowups: b.followups.filter((f) => !["COMPLETED", "CANCELLED"].includes(f.status)).length,
        overdueFollowups: b.followups.filter((f) => f.dueDate < new Date() && !["COMPLETED", "CANCELLED"].includes(f.status)).length,
        _counts: undefined,
        calls: undefined,
        sessions: undefined,
        followups: undefined,
      })),
    });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("beneficiaries");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const code = String(body.code ?? "").trim();
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    if (!code || !firstName || !lastName || !phone) {
      return fail("شناسه سازمانی، نام، نام خانوادگی و شماره تماس الزامی است.");
    }
    // تشخیص پرونده تکراری بر اساس شماره تماس یا کد ملی (بخش ۴.۱)
    const dup = await db.beneficiary.findFirst({
      where: { OR: [{ code }, ...(body.nationalId ? [{ nationalId: String(body.nationalId) }] : [])] },
    });
    if (dup) return fail(`پرونده تکراری: مددجویی با شناسه ${dup.code} از قبل ثبت شده است.`);
    const phoneDup = await db.beneficiary.findFirst({ where: { phone } });
    if (phoneDup) return fail(`هشدار پرونده تکراری: شماره تماس قبلاً برای مددجو «${phoneDup.firstName} ${phoneDup.lastName}» (شناسه ${phoneDup.code}) ثبت شده است.`);

    const created = await db.beneficiary.create({
      data: {
        code,
        firstName,
        lastName,
        nationalId: body.nationalId ? String(body.nationalId) : null,
        province: body.province ? String(body.province) : null,
        city: body.city ? String(body.city) : null,
        phone,
        altPhone: body.altPhone ? String(body.altPhone) : null,
        status: body.status ?? "OPEN",
        notes: body.notes ? String(body.notes) : null,
        contacts: body.contacts?.length
          ? { create: body.contacts.map((c: { phone: string; label?: string }) => ({ phone: String(c.phone), label: c.label ?? null })) }
          : undefined,
      },
    });
    await logAudit(auth, "CREATE", "Beneficiary", created.id, { code, name: `${firstName} ${lastName}` });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
