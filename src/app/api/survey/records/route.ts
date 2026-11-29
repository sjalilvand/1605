// رکوردهای نظرسنجی — پورت api_surveys.py
// GET: آرشیو با جست‌وجو/فیلتر/صفحه‌بندی + قیدهای دسترسی (own_data، فرم‌های مجاز، لایه، استان)
// POST: ثبت فرم جدید با اعتبارسنجی کامل سمت سرور
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok, toInt } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import {
  buildRecordWhere,
  denyPerm,
  hasPerm,
  requireSurvey,
  validateSurveyPayload,
  visibleFormKeys,
} from "@/lib/survey-server";

export async function GET(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "view")) return denyPerm("view");
  try {
    const where = await buildRecordWhere(req.nextUrl.searchParams, guard.row);
    const page = Math.max(1, toInt(req.nextUrl.searchParams.get("page"), 1));
    const pageSize = Math.min(200, Math.max(5, toInt(req.nextUrl.searchParams.get("pageSize"), 20)));
    const total = await db.surveyRecord.count({ where });
    const items = await db.surveyRecord.findMany({
      where,
      orderBy: [{ surveyDate: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        province: { select: { name: true } },
        county: { select: { name: true } },
        contactOption: { select: { id: true, text: true, requiresAnswers: true } },
        answers: { orderBy: { questionId: "asc" } },
        createdByUser: { select: { id: true, fullName: true } },
        session: {
          select: {
            id: true,
            type: true,
            sessionDate: true,
            beneficiary: { select: { id: true, code: true, firstName: true, lastName: true } },
            consultant: { select: { id: true, fullName: true } },
          },
        },
      },
    });
    return ok({ items, total, page, pageSize });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "edit")) return denyPerm("edit");
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { errors, clean } = await validateSurveyPayload(body);

    // فرم انتخابی باید در فرم‌های مجاز کاربر باشد (لایه + فرم‌های مجاز)
    const keys = await visibleFormKeys(guard.row);
    const formKey = String(clean.formKey);
    if (keys !== null && !keys.includes(formKey)) {
      return fail("ثبت این نوع فرم برای شما مجاز نیست.", 403);
    }

    if (errors.length) {
      return ok({ ok: false, errors }, 422);
    }

    const created = await db.surveyRecord.create({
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
        createdById: guard.row.id,
        answers: {
          create: (clean.answers as { questionId: number; valueLabel: string; valueScore: number }[]).map((a) => ({
            questionId: a.questionId,
            valueLabel: a.valueLabel,
            valueScore: a.valueScore,
            questionText: "",
          })),
        },
      },
      include: { answers: true },
    });

    // snapshot متن سؤال‌ها هنگام ثبت — معنای پاسخ‌های قدیمی با تغییر الگو عوض نمی‌شود
    const questions = await db.surveyQuestion.findMany({ where: { id: { in: created.answers.map((a) => a.questionId) } } });
    for (const a of created.answers) {
      const q = questions.find((x) => x.id === a.questionId);
      if (q && q.text !== a.questionText) {
        await db.surveyRecordAnswer.update({ where: { id: a.id }, data: { questionText: q.text } });
      }
    }

    await logAudit(guard.user, "CREATE", "SurveyRecord", created.id, { formKey, nationalCode: created.nationalCode });
    return ok({ ok: true, id: created.id }, 201);
  } catch (e) {
    return handle(e);
  }
}
