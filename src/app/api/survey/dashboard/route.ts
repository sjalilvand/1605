// داشبورد تحلیلی نظرسنجی — پورت کامل services/dashboard.py
// شاخص‌ها، فراوانی هر سؤال، وضعیت تماس، برترین استان‌ها، روند روزانه، تحلیل تلفیقی بین‌فرمی
// پاسخ‌های خالی «بدون پاسخ» جداگانه گزارش می‌شوند و از میانگین حذف می‌گردند
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handle, isNextResponse, ok } from "@/lib/api";
import { formatJalali } from "@/lib/jalali";
import { buildRecordWhere, denyPerm, hasPerm, requireSurvey } from "@/lib/survey-server";
import { NO_ANSWER_LABEL, RATING_LABELS, SATISFIED_LABELS, SURVEY_FORMS, surveyFormBy } from "@/lib/survey";

export async function GET(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  if (!hasPerm(guard, "view")) return denyPerm("view");
  try {
    const where = await buildRecordWhere(req.nextUrl.searchParams, guard.row);
    const records = await db.surveyRecord.findMany({
      where,
      select: {
        id: true,
        formKey: true,
        provinceId: true,
        surveyDate: true,
        contactOptionId: true,
        answers: { select: { questionId: true, questionText: true, valueLabel: true, valueScore: true } },
      },
    });
    const total = records.length;

    // وضعیت‌های تماس و تکمیل‌شدگی
    const contactIds = [...new Set(records.map((r) => r.contactOptionId).filter((x): x is number => x !== null))];
    const contactRows = contactIds.length ? await db.surveyContactOption.findMany({ where: { id: { in: contactIds } } }) : [];
    let completed = 0;
    const contactCounts = new Map<string, number>();
    for (const r of records) {
      const opt = r.contactOptionId ? contactRows.find((c) => c.id === r.contactOptionId) : null;
      const label = opt?.text ?? "بدون وضعیت";
      contactCounts.set(label, (contactCounts.get(label) ?? 0) + 1);
      if (opt?.requiresAnswers) completed++;
    }
    const by_contact = [...contactCounts.entries()]
      .map(([text, count]) => ({ text, count }))
      .sort((a, b) => b.count - a.count);
    const completion_rate = total ? Math.round((completed * 1000.0) / total) / 10 : 0;

    // سؤال‌ها: فیلتر فرم فعال فقط سؤال‌های همان فرم؛ همه‌فرم = سؤال‌های فعال همه فرم‌ها
    const formKey = req.nextUrl.searchParams.get("form");
    const questions = await db.surveyQuestion.findMany({
      where: { isActive: true, ...(formKey ? { formKeys: { contains: formKey } } : {}) },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    const by_question = questions.map((q) => {
      const counts: Record<string, number> = {};
      for (const label of RATING_LABELS) counts[label] = 0;
      let answered = 0;
      for (const r of records) {
        const a = r.answers.find((x) => x.questionId === q.id);
        if (a && counts[a.valueLabel] !== undefined) {
          counts[a.valueLabel]++;
          answered++;
        }
      }
      const satisfied = SATISFIED_LABELS.reduce((acc, l) => acc + (counts[l] ?? 0), 0);
      return {
        id: q.id,
        text: q.text,
        counts,
        no_answer: Math.max(0, total - answered),
        answered,
        satisfied,
        satisfied_rate: answered ? Math.round((satisfied * 1000.0) / answered) / 10 : null,
      };
    });

    // برترین استان‌ها
    const provinceIds = [...new Set(records.map((r) => r.provinceId))];
    const provinces = provinceIds.length ? await db.surveyProvince.findMany({ where: { id: { in: provinceIds } } }) : [];
    const provinceCounts = new Map<string, number>();
    for (const r of records) {
      const name = provinces.find((p) => p.id === r.provinceId)?.name ?? "نامشخص";
      provinceCounts.set(name, (provinceCounts.get(name) ?? 0) + 1);
    }
    const by_province = [...provinceCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // روند روزانه (برچسب شمسی)
    const dayCounts = new Map<string, number>();
    for (const r of records) {
      const label = formatJalali(r.surveyDate);
      dayCounts.set(label, (dayCounts.get(label) ?? 0) + 1);
    }
    const by_day = [...dayCounts.entries()]
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    // تحلیل تلفیقی بین‌فرمی — درصد رضایت از خدمات ارائه‌شده (سؤال «رضایت کل» هر فرم)
    const formFilter = formKey ? surveyFormBy(formKey) : null;
    const formsForCombined = formFilter ? [formFilter] : SURVEY_FORMS;
    const per_form = formsForCombined.map((f) => {
      const formRecords = records.filter((r) => (r.formKey || "tel") === f.key);
      let answered = 0;
      let satisfied = 0;
      const counts: Record<string, number> = {};
      for (const label of RATING_LABELS) counts[label] = 0;
      for (const r of formRecords) {
        const a = r.answers.find((x) => x.questionText === f.overallQuestion || x.questionId === by_question.find((bq) => bq.text === f.overallQuestion)?.id);
        if (a && counts[a.valueLabel] !== undefined) {
          counts[a.valueLabel]++;
          answered++;
          if (SATISFIED_LABELS.includes(a.valueLabel)) satisfied++;
        }
      }
      return {
        key: f.key,
        title: f.title,
        short_title: f.shortTitle,
        total: formRecords.length,
        overall_question: f.overallQuestion,
        answered,
        satisfied,
        satisfied_rate: answered ? Math.round((satisfied * 1000.0) / answered) / 10 : null,
        counts,
        no_answer: Math.max(0, formRecords.length - answered),
      };
    });
    const total_answered = per_form.reduce((a, x) => a + x.answered, 0);
    const total_satisfied = per_form.reduce((a, x) => a + x.satisfied, 0);

    return ok({
      total,
      completed,
      completion_rate,
      no_answer_label: NO_ANSWER_LABEL,
      rating_labels: RATING_LABELS,
      by_question,
      by_contact,
      by_province,
      by_day,
      form_filter: formKey ?? "",
      combined: {
        label: "درصد رضایت از خدمات ارائه‌شده",
        total_records: per_form.reduce((a, x) => a + x.total, 0),
        answered: total_answered,
        satisfied: total_satisfied,
        satisfied_rate: total_answered ? Math.round((total_satisfied * 1000.0) / total_answered) / 10 : null,
        per_form,
      },
    });
  } catch (e) {
    return handle(e);
  }
}
