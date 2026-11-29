import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// تعریف شیفت‌ها: ساعات کاری از پنل تنظیمات قابل تغییر است، نه کد ثابت — بخش ۴.۴ سند
export async function GET() {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.shift.findMany({
      orderBy: { startTime: "asc" },
      include: { schedules: { include: { consultant: { select: { id: true, fullName: true } } } } },
    });
    return ok(items.map((s) => ({ ...s, days: JSON.parse(s.days) as number[] })));
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("shifts");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const startTime = String(body.startTime ?? "").trim();
    const endTime = String(body.endTime ?? "").trim();
    if (!name || !startTime || !endTime) return fail("نام، ساعت شروع و ساعت پایان شیفت الزامی است.");
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) return fail("قالب ساعت باید HH:MM باشد.");
    const created = await db.shift.create({
      data: {
        name,
        startTime,
        endTime,
        days: JSON.stringify(Array.isArray(body.days) && body.days.length ? body.days : [0, 1, 2, 3, 4]),
        capacity: body.capacity ? parseInt(String(body.capacity), 10) || 10 : 10,
        isActive: body.isActive ?? true,
      },
    });
    await logAudit(auth, "CREATE", "Shift", created.id, { name, startTime, endTime });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
