import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// ثبت رویداد دریافت خروجی گزارش (کنترل خروجی — بخش ۱۱ سند)
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  try {
    const body = await req.json().catch(() => ({}));
    await logAudit(user, "EXPORT", String(body?.entityType ?? "Report"), null, body?.details ?? null);
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

// تاریخچه عملیات و تغییرات — بخش ۱۱ سند (ثبت رویدادها)
export async function GET(req: NextRequest) {
  const auth = await requireModule("audit");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const action = sp.get("action") ?? "";
    const entityType = sp.get("entityType") ?? "";
    const page = toInt(sp.get("page"), 1);
    const pageSize = 30;
    const where: Record<string, unknown> = {};
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    const [total, items] = await Promise.all([
      db.auditLog.count({ where }),
      db.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { fullName: true } } },
      }),
    ]);
    return ok({ total, page, pageSize, items });
  } catch (e) {
    return handle(e);
  }
}
