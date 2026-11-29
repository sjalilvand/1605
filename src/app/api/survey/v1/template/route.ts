// وب‌سرویس v1 — ساختار فرم‌ها — پورت api_v1.py /template
// احراز هویت با هدر «X-API-Key»
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, ok } from "@/lib/api";
import { authenticateApiKey } from "@/lib/survey-server";
import { SURVEY_FORMS } from "@/lib/survey";

export async function GET(req: NextRequest) {
  const key = await authenticateApiKey(req);
  if (!key) return fail("کلید وب‌سرویس نامعتبر یا غیرفعال است. هدر X-API-Key را بفرستید.", 401);
  try {
    const questions = await db.surveyQuestion.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    const contacts = await db.surveyContactOption.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return ok({
      forms: SURVEY_FORMS.map((f) => ({
        key: f.key,
        title: f.title,
        short_title: f.shortTitle,
        subject_label: f.subjectLabel,
        questions: questions.filter((q) => q.formKeys.includes(f.key)).map((q) => ({ id: q.id, text: q.text })),
        contact_options: contacts
          .filter((c) => c.formKeys.includes(f.key))
          .map((c) => ({ id: c.id, text: c.text, requires_answers: c.requiresAnswers })),
        overall_question: f.overallQuestion,
      })),
    });
  } catch (e) {
    return handle(e);
  }
}
