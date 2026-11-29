import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// تخصص‌های مشاوران و حوزه‌های مجاز
export async function GET() {
  const auth = await requireModule("consultants");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.specialty.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { consultants: true } } },
    });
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
    if (!name) return fail("نام تخصص الزامی است.");
    const created = await db.specialty.create({ data: { name } });
    await logAudit(auth, "CREATE", "Specialty", created.id, { name });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
