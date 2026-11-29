import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, destroySession, getSessionUser, logAudit, verifyPassword } from "@/lib/auth";
import { fail, handle, ok } from "@/lib/api";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");
    if (!username || !password) return fail("نام کاربری و رمز عبور الزامی است.");

    const user = await db.user.findUnique({ where: { username } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return fail("نام کاربری یا رمز عبور نادرست است.", 401);
    }
    if (!user.isActive) return fail("حساب کاربری شما غیرفعال است.", 403);

    await createSession(user.id);
    const sessionUser = { id: user.id, username: user.username, fullName: user.fullName, role: user.role };
    await logAudit(sessionUser, "LOGIN", "User", user.id, { username });
    return ok(sessionUser);
  } catch (e) {
    return handle(e);
  }
}
