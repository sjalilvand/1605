import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// سامانه‌های مبدأ تماس (۱۶۵، نواتل و ...) — بخش ۲.۱ و ۸ سند
export async function GET() {
  const auth = await requireModule("calls");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.callSource.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { calls: true } } } });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const code = String(body.code ?? "").trim();
    if (!name || !code) return fail("نام و کد سامانه مبدأ الزامی است.");
    const created = await db.callSource.create({
      data: {
        name,
        code,
        systemType: body.systemType ?? "OTHER",
        direction: body.direction ?? "INBOUND",
        isActive: body.isActive ?? true,
      },
    });
    await logAudit(auth, "CREATE", "CallSource", created.id, { name, code });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
