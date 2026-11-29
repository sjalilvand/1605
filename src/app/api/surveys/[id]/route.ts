import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { handle, isNextResponse, ok, requireModule } from "@/lib/api";

// امکان ثبت توضیح مشاور روی نتیجه نظرسنجی
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireModule("surveys");
  if (isNextResponse(auth)) return auth;
  try {
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.comment !== undefined) data.comment = body.comment ? String(body.comment) : null;
    const updated = await db.surveyAnswer.update({ where: { id }, data });
    await logAudit(auth, "UPDATE", "SurveyAnswer", id, data);
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}
