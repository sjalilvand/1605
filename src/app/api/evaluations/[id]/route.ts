import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

// ثبت توضیح مشاور روی ارزیابی تخصصی (بخش ۴.۱۱)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("evaluations");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.consultantComment !== undefined) data.consultantComment = body.consultantComment ? String(body.consultantComment) : null;
    const updated = await db.evaluation.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "Evaluation", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
