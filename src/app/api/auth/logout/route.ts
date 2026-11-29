import { NextResponse } from "next/server";
import { destroySession, getSessionUser, logAudit } from "@/lib/auth";
import { ok } from "@/lib/api";

export async function POST() {
  const user = await getSessionUser();
  await destroySession();
  await logAudit(user, "LOGOUT", "User", user?.id ?? null);
  return ok({ ok: true });
}
