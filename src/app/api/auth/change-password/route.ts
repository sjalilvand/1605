// تغییر رمز عبور کاربر جاری — پورت change_password
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, ok } from "@/lib/api";
import { getSessionUser, hashPassword, verifyPassword, logAudit } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return fail("ابتدا وارد سامانه شوید.", 401);
  try {
    const body = await req.json();
    const current = String(body.currentPassword ?? "");
    const next = String(body.newPassword ?? "");
    if (next.length < 6) return fail("رمز عبور جدید باید حداقل ۶ نویسه باشد.");
    const row = await db.user.findUnique({ where: { id: session.id } });
    if (!row) return fail("کاربر یافت نشد.", 404);
    if (!verifyPassword(current, row.passwordHash)) return fail("رمز عبور فعلی نادرست است.");
    await db.user.update({
      where: { id: session.id },
      data: { passwordHash: hashPassword(next), mustChangePassword: false },
    });
    await logAudit(session, "UPDATE", "User", session.id, { passwordChanged: true });
    return ok({ ok: true });
  } catch {
    return fail("عملیات ناموفق بود.");
  }
}
