// ابزارهای احراز هویت: هش رمز با scrypt و نشست‌های مبتنی بر کوکی امن
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "sh_msc_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // ۱۲ ساعت

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function newSessionToken(): string {
  return createHash("sha256").update(randomBytes(32)).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.userSession.create({ data: { token, userId, expiresAt } });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  role: string;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const session = await db.userSession.findUnique({
      where: { token },
      include: { user: true },
    });
    if (!session) return null;
    if (session.expiresAt < new Date()) {
      await db.userSession.delete({ where: { id: session.id } }).catch(() => undefined);
      return null;
    }
    if (!session.user.isActive) return null;
    return {
      id: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      role: session.user.role,
    };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.userSession.deleteMany({ where: { token } }).catch(() => undefined);
  }
  store.delete(SESSION_COOKIE);
}

// ثبت رویداد در لاگ ممیزی (بخش ۱۱ سند)
export async function logAudit(
  user: SessionUser | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  details?: unknown
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: user?.id ?? null,
        username: user?.username ?? null,
        action,
        entityType,
        entityId: entityId ?? null,
        details: details ? JSON.stringify(details).slice(0, 2000) : null,
      },
    });
  } catch {
    // لاگ نباید جریان اصلی را متوقف کند
  }
}
