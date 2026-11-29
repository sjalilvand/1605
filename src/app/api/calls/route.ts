import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// ثبت و مدیریت تماس‌های ورودی و خروجی — بخش ۴.۲ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("calls");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() ?? "";
    const direction = sp.get("direction") ?? "";
    const status = sp.get("status") ?? "";
    const sourceId = sp.get("sourceId") ?? "";
    const consultantId = sp.get("consultantId") ?? "";
    const from = sp.get("from");
    const to = sp.get("to");
    const page = toInt(sp.get("page"), 1);
    const pageSize = toInt(sp.get("pageSize"), 20);

    const where: Record<string, unknown> = {};
    if (direction) where.direction = direction;
    if (status) where.status = status;
    if (sourceId) where.sourceId = sourceId;
    if (consultantId) where.consultantId = consultantId;
    if (from || to) {
      where.startedAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }
    if (q) {
      where.OR = [{ phone: { contains: q } }, { externalCallId: { contains: q } }, { result: { contains: q } }];
    }

    const [total, items] = await Promise.all([
      db.callRecord.count({ where }),
      db.callRecord.findMany({
        where,
        orderBy: { startedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          source: { select: { name: true, code: true } },
          consultant: { select: { id: true, fullName: true } },
          beneficiary: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
        },
      }),
    ]);
    return ok({ total, page, pageSize, items });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("calls");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const phone = String(body.phone ?? "").trim();
    const startedAt = body.startedAt ? new Date(body.startedAt) : new Date();
    if (!phone) return fail("شماره تماس‌گیرنده الزامی است.");
    if (isNaN(startedAt.getTime())) return fail("تاریخ و ساعت شروع نامعتبر است.");

    const endedAt = body.endedAt ? new Date(body.endedAt) : null;
    let durationSec = body.durationSec ? toInt(body.durationSec, 0) : null;
    if (!durationSec && endedAt) durationSec = Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000));

    // اتصال خودکار به پرونده مددجو بر اساس شماره تماس
    const beneficiary = await db.beneficiary.findFirst({ where: { phone } });

    const created = await db.callRecord.create({
      data: {
        phone,
        direction: body.direction ?? "INBOUND",
        status: body.status ?? "ANSWERED",
        sourceId: body.sourceId || null,
        externalCallId: body.externalCallId ? String(body.externalCallId) : null,
        consultantId: body.consultantId || null,
        beneficiaryId: body.beneficiaryId || beneficiary?.id || null,
        startedAt,
        endedAt,
        durationSec,
        waitSec: body.waitSec ? toInt(body.waitSec, 0) : null,
        result: body.result ? String(body.result) : null,
        recordingUrl: body.recordingUrl ? String(body.recordingUrl) : null,
        createdByUserId: auth.id,
      },
      include: {
        source: { select: { name: true } },
        consultant: { select: { fullName: true } },
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
      },
    });
    await logAudit(auth, "CREATE", "CallRecord", created.id, { phone, direction: created.direction });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
