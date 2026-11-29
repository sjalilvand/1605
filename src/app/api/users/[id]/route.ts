import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";
import { ROLES } from "@/lib/constants";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.fullName !== undefined) data.fullName = String(body.fullName);
    if (body.phone !== undefined) data.phone = body.phone ? String(body.phone) : null;
    if (body.role !== undefined) {
      if (!(body.role in ROLES)) return fail("نقش انتخابی معتبر نیست.");
      data.role = String(body.role);
    }
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.password) {
      const password = String(body.password);
      if (password.length < 6) return fail("رمز عبور باید حداقل ۶ نویسه باشد.");
      data.passwordHash = hashPassword(password);
    }
    if (data.isActive === false && id === auth.id) return fail("غیرفعال‌سازی حساب خودتان مجاز نیست.");
    const updated = await db.user.update({
      where: { id },
      data,
      select: { id: true, username: true, fullName: true, role: true, isActive: true, phone: true },
    });
    await logAudit(auth, "UPDATE", "User", id, { ...data, passwordHash: undefined });
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
