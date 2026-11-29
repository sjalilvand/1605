// فهرست استان‌ها و شهرستان‌ها برای فرم‌های نظرسنجی — پورت api_locations.py
import { db } from "@/lib/db";
import { handle, isNextResponse, ok, requireUser } from "@/lib/api";

export async function GET() {
  const auth = await requireUser();
  if (isNextResponse(auth)) return auth;
  try {
    const provinces = await db.surveyProvince.findMany({
      orderBy: { id: "asc" },
      include: { counties: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
    });
    return ok({ provinces });
  } catch (e) {
    return handle(e);
  }
}
