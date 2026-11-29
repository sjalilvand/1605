// وب‌سرویس v1 — رکوردها — پورت api_v1.py /surveys
// GET  /api/survey/v1/records?id=...  یا با فیلتر/صفحه‌بندی  — فهرست یا جزئیات
// POST /api/survey/v1/records — ثبت نظرسنجی از سیستم دیگر (همان اعتبارسنجی کامل)
// احراز هویت با هدر «X-API-Key»
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, ok, toInt } from "@/lib/api";
import { authenticateApiKey, buildRecordWhere, validateSurveyPayload } from "@/lib/survey-server";
import { SURVEY_ADMIN_API_ROW } from "../admin-row";

export async function GET(req: NextRequest) {
  const key = await authenticateApiKey(req);
  if (!key) return fail("کلید وب‌سرویس نامعتبر یا غیرفعال است. هدر X-API-Key را بفرستید.", 401);
  try {
    const sp = req.nextUrl.searchParams;
    const singleId = sp.get("id");
    if (singleId) {
      const record = await db.surveyRecord.findUnique({
        where: { id: singleId },
        include: {
          province: { select: { name: true } },
          county: { select: { name: true } },
          contactOption: { select: { text: true } },
          answers: { orderBy: { questionId: "asc" }, select: { questionText: true, valueLabel: true, valueScore: true } },
        },
      });
      if (!record) return fail("رکورد یافت نشد.", 404);
      return ok(record);
    }
    const where = await buildRecordWhere(sp, SURVEY_ADMIN_API_ROW);
    const page = Math.max(1, toInt(sp.get("page"), 1));
    const pageSize = Math.min(200, Math.max(5, toInt(sp.get("pageSize"), 20)));
    const total = await db.surveyRecord.count({ where });
    const items = await db.surveyRecord.findMany({
      where,
      orderBy: [{ surveyDate: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        province: { select: { name: true } },
        county: { select: { name: true } },
        contactOption: { select: { text: true } },
        answers: { select: { questionText: true, valueLabel: true, valueScore: true } },
      },
    });
    return ok({ items, total, page, pageSize });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const key = await authenticateApiKey(req);
  if (!key) return fail("کلید وب‌سرویس نامعتبر یا غیرفعال است. هدر X-API-Key را بفرستید.", 401);
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { errors, clean } = await validateSurveyPayload(body);
    if (errors.length) return ok({ ok: false, errors }, 422);
    const created = await db.surveyRecord.create({
      data: {
        formKey: String(clean.formKey),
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
        answers: {
          create: (clean.answers as { questionId: number; valueLabel: string; valueScore: number }[]).map((a) => ({
            questionId: a.questionId,
            valueLabel: a.valueLabel,
            valueScore: a.valueScore,
          })),
        },
      },
    });
    return ok({ ok: true, id: created.id }, 201);
  } catch (e) {
    return handle(e);
  }
}
