// آمار وب‌سرویس v1 — همان داشبورد با کلید X-API-Key — پورت api_v1.py /dashboard
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, ok } from "@/lib/api";
import { authenticateApiKey, buildRecordWhere } from "@/lib/survey-server";
import { SURVEY_ADMIN_API_ROW } from "../admin-row";
import { formatJalali } from "@/lib/jalali";
import { NO_ANSWER_LABEL, RATING_LABELS, SATISFIED_LABELS, SURVEY_FORMS } from "@/lib/survey";

export async function GET(req: NextRequest) {
  const key = await authenticateApiKey(req);
  if (!key) return fail("کلید وب‌سرویس ارسال نشده یا نامعتبر است. هدر X-API-Key را بفرستید.", 401);
  try {
    const where = await buildRecordWhere(req.nextUrl.searchParams, SURVEY_ADMIN_API_ROW);
    const records = await db.surveyRecord.findMany({
      where,
      select: { id: true, formKey: true, surveyDate: true, contactOptionId: true, answers: { select: { questionText: true, valueLabel: true } } },
    });
    const total = records.length;
    const by_form = SURVEY_FORMS.map((f) => {
      const rows = records.filter((r) => (r.formKey || "tel") === f.key);
      let answered = 0;
      let satisfied = 0;
      for (const r of rows) {
        const a = r.answers.find((x) => x.questionText === f.overallQuestion);
        if (a) {
          answered++;
          if (SATISFIED_LABELS.includes(a.valueLabel)) satisfied++;
        }
      }
      return {
        key: f.key,
        short_title: f.shortTitle,
        total: rows.length,
        answered,
        satisfied,
        satisfied_rate: answered ? Math.round((satisfied * 1000.0) / answered) / 10 : null,
      };
    });
    const by_day = [...records.reduce((m, r) => {
      const label = formatJalali(r.surveyDate);
      m.set(label, (m.get(label) ?? 0) + 1);
      return m;
    }, new Map<string, number>())].map(([date, count]) => ({ date, count })).sort((a, b) => (a.date < b.date ? -1 : 1));
    return ok({
      total,
      no_answer_label: NO_ANSWER_LABEL,
      rating_labels: RATING_LABELS,
      by_form,
      by_day,
    });
  } catch (e) {
    return handle(e);
  }
}
