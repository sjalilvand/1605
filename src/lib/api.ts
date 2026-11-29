// کمکی‌های مشترک API: پاسخ یکسان، کنترل دسترسی و پارس خطا
import { NextResponse } from "next/server";
import { getSessionUser, SessionUser } from "@/lib/auth";
import { canAccess } from "@/lib/constants";
import { Prisma } from "@prisma/client";

export function ok<T>(data: T, init?: number) {
  return NextResponse.json(data, { status: init ?? 200 });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireUser(): Promise<SessionUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  return user;
}

export async function requireModule(module: string): Promise<SessionUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return fail("ابتدا وارد سامانه شوید.", 401);
  if (!canAccess(user.role, module)) return fail("دسترسی به این بخش برای نقش شما مجاز نیست.", 403);
  return user;
}

export function isNextResponse(x: unknown): x is NextResponse {
  return x instanceof NextResponse;
}

export function parseError(e: unknown): string {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return "رکورد تکراری است؛ مقدار یکتا قبلاً ثبت شده است.";
    if (e.code === "P2025") return "رکورد موردنظر یافت نشد.";
    if (e.code === "P2003") return "رکورد مرتبط یافت نشد؛ ابتدا آن را ثبت کنید.";
    return `خطای پایگاه داده: ${e.code}`;
  }
  if (e instanceof Error) return e.message;
  return "خطای ناشناخته رخ داد.";
}

export function handle(e: unknown) {
  return fail(parseError(e), 400);
}

// تبدیل امن رشته به عدد
export function toInt(v: unknown, fallback: number): number {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}
