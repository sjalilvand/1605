// قواعد دیده‌شدن هر فرم در دو لایه سازمانی — پورت api_form_access.py
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { requireSurvey, requireSurveyAdmin } from "@/lib/survey-server";
import { SURVEY_FORMS } from "@/lib/survey";

export async function GET() {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  try {
    const rows = await db.surveyFormAccess.findMany();
    const rules = SURVEY_FORMS.map((f) => {
      const row = rows.find((r) => r.formKey === f.key);
      return {
        formKey: f.key,
        title: f.title,
        shortTitle: f.shortTitle,
        visibleToProvince: row?.visibleToProvince ?? true,
        visibleToDepartment: row?.visibleToDepartment ?? true,
      };
    });
    return ok({ rules });
  } catch (e) {
    return handle(e);
  }
}

export async function PUT(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const body = await req.json();
    const rules = Array.isArray(body.rules) ? body.rules : [];
    for (const r of rules) {
      const formKey = String(r.formKey ?? "");
      if (!surveyKeyValid(formKey)) continue;
      await db.surveyFormAccess.upsert({
        where: { formKey },
        update: { visibleToProvince: !!r.visibleToProvince, visibleToDepartment: !!r.visibleToDepartment },
        create: { formKey, visibleToProvince: !!r.visibleToProvince, visibleToDepartment: !!r.visibleToDepartment },
      });
    }
    await logAudit(guard.user, "UPDATE", "SurveyFormAccess", null, { rules: rules.length });
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

function surveyKeyValid(key: string): boolean {
  return SURVEY_FORMS.some((f) => f.key === key);
}
