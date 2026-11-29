import { getSessionUser } from "@/lib/auth";
import { fail, handle, ok } from "@/lib/api";
import { db } from "@/lib/db";

// فهرست سبک کاربران فعال برای انتخابگرها (مسئول پیگیری، ارجاع و ...)
export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  try {
    const items = await db.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, role: true },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}
