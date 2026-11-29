// مشاهده/ویرایش/حذف یک رکورد نظرسنجی — پورت api_surveys.py ({id})
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import {
  canViewRecord,
  denyPerm,
  hasPerm,
  requireSurvey,
  validateSurveyPayload,
  visibleFormKeys,
} from "@/lib/survey-server";

const includeFull = {
  province: { select: { id: true, name: true } },
  county: { select: { id: true, name: true } },
  contactOption: { select: { id: true, text: true, requiresAnswers: true } },
  answers: { orderBy: { questionId: "asc" } },
  createdByUser: { select: { id: true, fullName: true } },
  session: {
    select: {
      id: true,
      type: true,
      sessionDate: true,
      beneficiary: { select: { id: true, code: true, firstName: true, lastName: true, nationalId: true, phone: true, province: true, city: true } },
      consultant: { select: { id: true, fullName: true } },
    },
  },
} as const;

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "view")) return denyPerm("view");
  try {
    const { id } = await params;
    const record = await db.surveyRecord.findUnique({ where: { id }, include: includeFull });
    if (!record) return fail("رکورد یافت نشد.", 404);
    if (!(await canViewRecord(guard.row, record))) return fail("دسترسی به این رکورد ندارید.", 403);
    return ok(record);
  } catch (e) {
    return handle(e);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "edit")) return denyPerm("edit");
  try {
    const { id } = await params;
    const existing = await db.surveyRecord.findUnique({ where: { id }, include: { answers: true } });
    if (!existing) return fail("رکورد یافت نشد.", 404);
    if (!(await canViewRecord(guard.row, existing))) return fail("دسترسی به این رکورد ندارید.", 403);

    const body = (await req.json()) as Record<string, unknown>;
    const { errors, clean } = await validateSurveyPayload({ ...body, editId: id });

    const keys = await visibleFormKeys(guard.row);
    const formKey = String(clean.formKey);
    if (keys !== null && !keys.includes(formKey)) {
      return fail("ویرایش این نوع فرم برای شما مجاز نیست.", 403);
    }
    if (errors.length) return ok({ ok: false, errors }, 422);

    await db.surveyRecord.update({
      where: { id },
      data: {
        formKey,
        firstName: String(clean.firstName),
        lastName: String(clean.lastName),
        nationalCode: String(clean.nationalCode),
        phone: String(clean.phone),
        provinceId: Number(clean.provinceId),
        countyId: Number(clean.countyId),
        surveyDate: clean.surveyDate as Date,
        contactOptionId: clean.contactOptionId as number | null,
        counselor: String(clean.counselor ?? ""),
        serviceType: String(clean.serviceType ?? ""),
        serviceDate: String(clean.serviceDate ?? ""),
        strengths: String(clean.strengths ?? ""),
        strengthsExtra: String(clean.strengthsExtra ?? ""),
        improvement: String(clean.improvement ?? ""),
        improvementExtra: String(clean.improvementExtra ?? ""),
        supervisorName: String(clean.supervisorName ?? ""),
        supervisorSignature: String(clean.supervisorSignature ?? ""),
        criticism: String(clean.criticism ?? ""),
        sessionId: (clean.sessionId as string | null) ?? null,
      },
    });

    // بازنویسی پاسخ‌ها
    await db.surveyRecordAnswer.deleteMany({ where: { recordId: id } });
    const answers = clean.answers as { questionId: number; valueLabel: string; valueScore: number }[];
    if (answers.length) {
      const questions = await db.surveyQuestion.findMany({ where: { id: { in: answers.map((a) => a.questionId) } } });
      await db.surveyRecordAnswer.createMany({
        data: answers.map((a) => ({
          recordId: id,
          questionId: a.questionId,
          valueLabel: a.valueLabel,
          valueScore: a.valueScore,
          questionText: questions.find((q) => q.id === a.questionId)?.text ?? "",
        })),
      });
    }

    await logAudit(guard.user, "UPDATE", "SurveyRecord", id, { formKey });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "delete")) return denyPerm("delete");
  try {
    const { id } = await params;
    const existing = await db.surveyRecord.findUnique({ where: { id } });
    if (!existing) return fail("رکورد یافت نشد.", 404);
    if (!(await canViewRecord(guard.row, existing))) return fail("دسترسی به این رکورد ندارید.", 403);
    await db.surveyRecord.delete({ where: { id } });
    await logAudit(guard.user, "DELETE", "SurveyRecord", id, { formKey: existing.formKey, nationalCode: existing.nationalCode });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
