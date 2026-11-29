// مدیریت الگوی فرم نظرسنجی — پورت api_template.py
// سؤال‌ها و وضعیت‌های تماس هر فرم: افزودن، ویرایش متن، فعال/غیرفعال، جابه‌جایی ترتیب، حذف، جای‌گذاری گروهی
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok } from "@/lib/api";
import { logAudit } from "@/lib/auth";
import { requireSurvey, requireSurveyAdmin } from "@/lib/survey-server";
import { surveyFormBy } from "@/lib/survey";

// GET: الگوی فرم‌ها — activeOnly برای صفحه ثبت، کامل برای مدیریت الگو
export async function GET(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  try {
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "1";
    const formKey = req.nextUrl.searchParams.get("formKey");
    const questions = await db.surveyQuestion.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(formKey ? { formKeys: { contains: formKey } } : {}),
      },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    const contacts = await db.surveyContactOption.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(formKey ? { formKeys: { contains: formKey } } : {}),
      },
      orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    });
    return ok({ questions, contacts });
  } catch (e) {
    return handle(e);
  }
}

// POST: افزودن سؤال/وضعیت تماس یا جای‌گذاری گروهی (هر سطر = یک سؤال)
export async function POST(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const body = await req.json();
    const type = String(body.type ?? "question");
    const formKey = String(body.formKey ?? "");
    if (!surveyFormBy(formKey)) return fail("فرم معتبر نیست.");
    const maxOrder = type === "contact"
      ? await db.surveyContactOption.count({ where: { formKeys: { contains: formKey } } })
      : await db.surveyQuestion.count({ where: { formKeys: { contains: formKey } } });

    if (type === "bulk") {
      const raw = String(body.texts ?? "");
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return fail("متن جای‌گذاری خالی است؛ هر سطر یک سؤال است.");
      let added = 0;
      let order = maxOrder;
      for (const text of lines) {
        const dup = await db.surveyQuestion.findFirst({ where: { text, formKeys: { contains: formKey } } });
        if (dup) continue;
        await db.surveyQuestion.create({ data: { text, formKeys: formKey, displayOrder: order++ } });
        added++;
      }
      await logAudit(guard.user, "CREATE", "SurveyTemplate", formKey, { bulk: true, added });
      return ok({ ok: true, added });
    }

    const text = String(body.text ?? "").trim();
    if (!text) return fail("متن را وارد کنید.");
    if (text.length > 500) return fail("متن حداکثر ۵۰۰ نویسه است.");
    if (type === "contact") {
      const created = await db.surveyContactOption.create({
        data: { text, formKeys: formKey, displayOrder: maxOrder, requiresAnswers: body.requiresAnswers !== false },
      });
      await logAudit(guard.user, "CREATE", "SurveyTemplate", formKey, { contact: created.id });
      return ok(created, 201);
    }
    const created = await db.surveyQuestion.create({ data: { text, formKeys: formKey, displayOrder: maxOrder } });
    await logAudit(guard.user, "CREATE", "SurveyTemplate", formKey, { question: created.id });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}

// PATCH: ویرایش متن، فعال/غیرفعال، جابه‌جایی ترتیب
export async function PATCH(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const body = await req.json();
    const id = parseInt(String(body.id ?? ""), 10);
    const type = String(body.type ?? "question");
    if (!Number.isFinite(id)) return fail("شناسه نامعتبر است.");

    if (type === "contact") {
      const item = await db.surveyContactOption.findUnique({ where: { id } });
      if (!item) return fail("ردیف یافت نشد.", 404);
      const data: Record<string, unknown> = {};
      if (body.text !== undefined) {
        const text = String(body.text).trim();
        if (!text || text.length > 500) return fail("متن نامعتبر است.");
        data.text = text;
      }
      if (body.isActive !== undefined) data.isActive = !!body.isActive;
      if (body.requiresAnswers !== undefined) data.requiresAnswers = !!body.requiresAnswers;
      if (body.move === "up" || body.move === "down") {
        const siblings = await db.surveyContactOption.findMany({
          where: { formKeys: { contains: item.formKeys.split(",")[0] } },
          orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        });
        const idx = siblings.findIndex((s) => s.id === id);
        const swapWith = body.move === "up" ? siblings[idx - 1] : siblings[idx + 1];
        if (swapWith) {
          await db.surveyContactOption.update({ where: { id: item.id }, data: { displayOrder: swapWith.displayOrder } });
          await db.surveyContactOption.update({ where: { id: swapWith.id }, data: { displayOrder: item.displayOrder } });
        }
      }
      const updated = await db.surveyContactOption.update({ where: { id }, data });
      await logAudit(guard.user, "UPDATE", "SurveyTemplate", `contact:${id}`, {});
      return ok(updated);
    }

    const item = await db.surveyQuestion.findUnique({ where: { id } });
    if (!item) return fail("ردیف یافت نشد.", 404);
    const data: Record<string, unknown> = {};
    if (body.text !== undefined) {
      const text = String(body.text).trim();
      if (!text || text.length > 500) return fail("متن نامعتبر است.");
      data.text = text;
    }
    if (body.isActive !== undefined) data.isActive = !!body.isActive;
    if (body.move === "up" || body.move === "down") {
      const firstForm = item.formKeys.split(",")[0] || "tel";
      const siblings = await db.surveyQuestion.findMany({
        where: { formKeys: { contains: firstForm } },
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      });
      const idx = siblings.findIndex((s) => s.id === id);
      const swapWith = body.move === "up" ? siblings[idx - 1] : siblings[idx + 1];
      if (swapWith) {
        await db.surveyQuestion.update({ where: { id: item.id }, data: { displayOrder: swapWith.displayOrder } });
        await db.surveyQuestion.update({ where: { id: swapWith.id }, data: { displayOrder: item.displayOrder } });
      }
    }
    const updated = await db.surveyQuestion.update({ where: { id }, data });
    await logAudit(guard.user, "UPDATE", "SurveyTemplate", `question:${id}`, {});
    return ok(updated);
  } catch (e) {
    return handle(e);
  }
}

// DELETE: حذف ردیف الگو — اگر پاسخی ثبت شده باشد حذف مجاز نیست
export async function DELETE(req: NextRequest) {
  const guard = await requireSurvey();
  if (isNextResponse(guard)) return guard;
  const adminErr = requireSurveyAdmin(guard);
  if (adminErr) return adminErr;
  try {
    const sp = req.nextUrl.searchParams;
    const id = parseInt(sp.get("id") ?? "", 10);
    const type = sp.get("type") ?? "question";
    if (!Number.isFinite(id)) return fail("شناسه نامعتبر است.");
    if (type === "contact") {
      const used = await db.surveyRecord.count({ where: { contactOptionId: id } });
      if (used > 0) return fail("این وضعیت تماس در رکوردهای ثبت‌شده استفاده شده و قابل حذف نیست؛ می‌توانید غیرفعالش کنید.");
      await db.surveyContactOption.delete({ where: { id } });
    } else {
      const used = await db.surveyRecordAnswer.count({ where: { questionId: id } });
      if (used > 0) return fail("این سؤال در رکوردهای ثبت‌شده استفاده شده و قابل حذف نیست؛ می‌توانید غیرفعالش کنید.");
      await db.surveyQuestion.delete({ where: { id } });
    }
    await logAudit(guard.user, "DELETE", "SurveyTemplate", `${type}:${id}`, {});
    return ok({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
