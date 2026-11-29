// نمای چاپ A4 رکورد نظرسنجی — پورت sheet_tel.html و sheet.html
// دقیقاً یک صفحه A4 با سربرگ رسمی، جدول امتیازدهی و بخش‌های فرم
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { loadSurveyUser, canViewRecord } from "@/lib/survey-server";
import { RATING_LABELS, surveyFormBy, surveyFormShort } from "@/lib/survey";
import { formatJalali } from "@/lib/jalali";
import PrintButtons from "./print-buttons";

export const dynamic = "force-dynamic";

export default async function SurveyPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) redirect("/");
  const { id } = await params;
  const ctx = await loadSurveyUser(session);
  if (!ctx) redirect("/");
  const record = await db.surveyRecord.findUnique({
    where: { id },
    include: {
      province: { select: { name: true } },
      county: { select: { name: true } },
      contactOption: { select: { text: true } },
      answers: { orderBy: { questionId: "asc" }, include: { question: { select: { text: true, displayOrder: true } } } },
      createdByUser: { select: { fullName: true } },
    },
  });
  if (!record) notFound();
  if (!(await canViewRecord(ctx.user, record))) redirect("/");

  const form = surveyFormBy(record.formKey) ?? surveyFormBy("tel")!;
  // سؤال‌های فعال فرم به ترتیب الگو + پاسخ‌ها
  const questions = await db.surveyQuestion.findMany({
    where: { isActive: true, formKeys: { contains: form.key } },
    orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
  });
  const answerOf = (qid: number) => record.answers.find((a) => a.questionId === qid);

  return (
    <div className="min-h-screen bg-zinc-100 py-6 print:py-0" dir="rtl">
      <div className="no-print max-w-[210mm] mx-auto mb-4 flex items-center justify-between gap-2 px-4">
        <div className="text-sm text-zinc-600">
          نمای چاپ A4 — فرم شماره {record.id.slice(-6).toUpperCase()}
        </div>
        <PrintButtons />
      </div>

      <div className="print-sheet bg-white mx-auto w-[210mm] max-w-full p-8 shadow-lg text-[13px] leading-6">
        {/* سربرگ */}
        <div className="text-center border-b-2 border-zinc-800 pb-3">
          <div className="text-lg font-bold">سامانه یکپارچه مدیریت خدمات مشاوره</div>
          <div className="text-xl font-bold mt-1">{form.title}</div>
          <div className="mt-1 text-xs text-zinc-600">تاریخ نظرسنجی: {formatJalali(record.surveyDate)} — شماره رکورد: {record.id.slice(-6).toUpperCase()}</div>
        </div>

        {/* بخش ۱ — مشخصات */}
        <div className="mt-4 border border-zinc-700 rounded print-avoid-break">
          <div className="bg-zinc-100 border-b border-zinc-700 px-3 py-1.5 font-bold">{form.subjectLabel}</div>
          <table className="w-full border-collapse text-[12.5px]">
            <tbody>
              <tr className="border-b border-zinc-300">
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 w-32 text-right font-medium">نام</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">{record.firstName}</td>
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 w-32 text-right font-medium">نام خانوادگی</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">{record.lastName}</td>
              </tr>
              <tr className="border-b border-zinc-300">
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">کد ملی</th>
                <td className="border-l border-zinc-300 px-2 py-1.5 font-mono" dir="ltr">{record.nationalCode}</td>
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">{form.phoneLabel}</th>
                <td className="border-l border-zinc-300 px-2 py-1.5 font-mono" dir="ltr">{record.phone}</td>
              </tr>
              <tr className="border-b border-zinc-300">
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">استان</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">{record.province.name}</td>
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">شهرستان</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">{record.county.name}</td>
              </tr>
              <tr>
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">مشاور</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">{record.counselor || "—"}</td>
                <th className="border-l border-zinc-300 px-2 py-1.5 bg-zinc-50 text-right font-medium">نوع خدمت</th>
                <td className="border-l border-zinc-300 px-2 py-1.5">
                  {record.serviceType || "—"}
                  {record.serviceDate ? ` — ${form.serviceDateLabel}: ${record.serviceDate}` : ""}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* بخش ۲ — وضعیت تماس */}
        <div className="mt-3 flex items-center gap-3 border border-zinc-700 rounded px-3 py-2 print-avoid-break">
          <span className="font-bold">وضعیت تماس:</span>
          <span>{record.contactOption?.text ?? "—"}</span>
        </div>

        {/* بخش ۳ — جدول امتیازدهی */}
        <div className="mt-3 border border-zinc-700 rounded print-avoid-break">
          <div className="bg-zinc-100 border-b border-zinc-700 px-3 py-1.5 font-bold">جدول امتیازدهی</div>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-zinc-700 bg-zinc-50">
                <th className="border-l border-zinc-300 px-2 py-1.5 text-right font-medium w-10">ردیف</th>
                <th className="border-l border-zinc-300 px-2 py-1.5 text-right font-medium">سؤال</th>
                {RATING_LABELS.map((label) => (
                  <th key={label} className="border-l border-zinc-300 px-1.5 py-1.5 text-center font-medium whitespace-nowrap">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {questions.map((q, i) => {
                const a = answerOf(q.id);
                return (
                  <tr key={q.id} className="border-b border-zinc-300">
                    <td className="border-l border-zinc-300 px-2 py-1.5 text-center text-zinc-500">{i + 1}</td>
                    <td className="border-l border-zinc-300 px-2 py-1.5 leading-5">{q.text}</td>
                    {RATING_LABELS.map((label) => (
                      <td key={label} className="border-l border-zinc-300 px-1.5 py-1.5 text-center">
                        {a?.valueLabel === label ? <span className="inline-block w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] leading-4">✓</span> : ""}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* بخش ۴ — نقاط قوت و پیشنهاد بهبود / نظارت حرفه‌ای */}
        <div className="mt-3 border border-zinc-700 rounded px-3 py-2 print-avoid-break">
          <div className="font-bold border-b border-zinc-300 pb-1 mb-2">{form.section4Title}</div>
          {form.hasStrengths && (
            <div className="grid grid-cols-2 gap-3 mb-2">
              <div>
                <div className="text-xs font-medium text-zinc-600 mb-1">نقاط قوت مشاوره {surveyFormShort(form.key)}</div>
                <div className="border-b border-dotted border-zinc-500 min-h-6 px-1">{record.strengths || ""}</div>
                <div className="border-b border-dotted border-zinc-500 min-h-6 px-1 mt-1">{record.strengthsExtra || ""}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-600 mb-1">پیشنهاد بهبود</div>
                <div className="border-b border-dotted border-zinc-500 min-h-6 px-1">{record.improvement || ""}</div>
                <div className="border-b border-dotted border-zinc-500 min-h-6 px-1 mt-1">{record.improvementExtra || ""}</div>
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-600">کارشناس نظارت حرفه‌ای:</span>
            <span className="border-b border-dotted border-zinc-500 min-w-48 px-1 text-center">{record.supervisorName || ""}</span>
            <span className="text-xs font-medium text-zinc-600 mr-3">مهر و امضا:</span>
            <span className="border-b border-dotted border-zinc-500 min-w-48 px-1 text-center">{record.supervisorSignature || ""}</span>
          </div>
        </div>

        {/* بخش ۵ — انتقادات و پیشنهادات */}
        <div className="mt-3 border border-zinc-700 rounded px-3 py-2 print-avoid-break">
          <div className="text-xs font-medium text-zinc-600 mb-1">انتقادات و پیشنهادات</div>
          <div className="min-h-12 whitespace-pre-wrap">{record.criticism || ""}</div>
        </div>

        {/* پانوشت */}
        <div className="mt-4 flex items-center justify-between text-[11px] text-zinc-600">
          <div>ثبت‌کننده: {record.createdByUser?.fullName ?? "—"}</div>
          <div>تاریخ چاپ: {formatJalali(new Date())}</div>
        </div>
      </div>
    </div>
  );
}
