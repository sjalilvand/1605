import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("finance");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.title !== undefined) data.title = String(body.title);
    if (body.amount !== undefined) data.amount = parseInt(String(body.amount), 10) || 0;
    if (body.validFrom !== undefined && body.validFrom) data.validFrom = new Date(body.validFrom);
    if (body.validTo !== undefined) data.validTo = body.validTo ? new Date(body.validTo) : null;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    const updated = await db.tariff.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "Tariff", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
