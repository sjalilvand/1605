"use client";

// فرم ثبت/ویرایش نظرسنجی — پورت فرم.html و form.js سامانه مبنا
// هر سه فرم (تلفنی/فردی/گروهی) با همین کامپوننت از رجیستری رندر می‌شود
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, JalaliDatePicker } from "@/components/app/common";
import { apiGet, apiSend, cls } from "@/lib/client";
import { RATING_OPTIONS, SURVEY_FORMS, surveyFormBy } from "@/lib/survey";
import { enDigits, formatJalali } from "@/lib/jalali";

export type SurveyPrefill = {
  sessionId?: string;
  formKey?: string;
  firstName?: string;
  lastName?: string;
  nationalCode?: string;
  phone?: string;
  provinceName?: string;
  countyName?: string;
  counselor?: string;
  serviceType?: string;
  serviceDate?: string;
};

type QuestionRow = { id: number; text: string };
type ContactRow = { id: number; text: string; requiresAnswers: boolean };
type ProvinceRow = { id: number; name: string; counties: { id: number; name: string }[] };

const EMPTY = {
  firstName: "",
  lastName: "",
  nationalCode: "",
  phone: "",
  provinceId: "",
  countyId: "",
  surveyDate: null as Date | null,
  contactOptionId: "",
  counselor: "",
  serviceType: "",
  serviceDate: "",
  strengths: "",
  strengthsExtra: "",
  improvement: "",
  improvementExtra: "",
  supervisorName: "",
  supervisorSignature: "",
  criticism: "",
};

// اعتبارسنجی سریع کد ملی در مرورگر (رقم کنترلی) — همان الگوریتم سرور
function isValidNationalCode(value: string): boolean {
  const code = enDigits(value).trim();
  if (!/^[0-9]{8,10}$/.test(code)) return false;
  const full = code.padStart(10, "0");
  if (new Set(full).size === 1) return false;
  const checksum = full.slice(0, 9).split("").reduce((acc, d, i) => acc + parseInt(d, 10) * (10 - i), 0);
  const remainder = checksum % 11;
  const expected = remainder < 2 ? remainder : 11 - remainder;
  return parseInt(full[9], 10) === expected;
}

export function SurveyRecordForm({
  formKey,
  editId,
  prefill,
  onSaved,
  onCancel,
}: {
  formKey: string;
  editId?: string | null;
  prefill?: SurveyPrefill | null;
  onSaved?: (id: string) => void;
  onCancel?: () => void;
}) {
  const form = surveyFormBy(formKey) ?? SURVEY_FORMS[0];
  const [f, setF] = React.useState({ ...EMPTY, surveyDate: new Date() });
  const [questions, setQuestions] = React.useState<QuestionRow[]>([]);
  const [contacts, setContacts] = React.useState<ContactRow[]>([]);
  const [provinces, setProvinces] = React.useState<ProvinceRow[]>([]);
  const [consultants, setConsultants] = React.useState<{ id: string; fullName: string }[]>([]);
  const [answers, setAnswers] = React.useState<Record<number, string>>({});
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [sessionInfo, setSessionInfo] = React.useState<string | null>(null);
  const set = (k: keyof typeof EMPTY, v: unknown) => setF((s) => ({ ...s, [k]: v }));

  // بارگذاری الگو و داده مرجع
  React.useEffect(() => {
    (async () => {
      const tpl = await apiGet<{ questions: QuestionRow[]; contacts: ContactRow[] }>(
        `/api/survey/template?activeOnly=1&formKey=${form.key}`
      );
      setQuestions(tpl?.questions ?? []);
      setContacts(tpl?.contacts ?? []);
      const loc = await apiGet<{ provinces: ProvinceRow[] }>("/api/survey/locations");
      setProvinces(loc?.provinces ?? []);
      const cons = await apiGet<{ id: string; fullName: string }[]>("/api/users/light");
      setConsultants(cons ?? []);
    })();
  }, [form.key]);

  // بارگذاری رکورد در حالت ویرایش
  React.useEffect(() => {
    if (!editId) return;
    (async () => {
      const r = await apiGet<{
        firstName: string; lastName: string; nationalCode: string; phone: string;
        province: { id: number }; county: { id: number }; surveyDate: string;
        contactOptionId: number | null; counselor: string; serviceType: string; serviceDate: string;
        strengths: string; strengthsExtra: string; improvement: string; improvementExtra: string;
        supervisorName: string; supervisorSignature: string; criticism: string; sessionId: string | null;
        session: { id: string; type: string; sessionDate: string; beneficiary: { firstName: string; lastName: string; code: string }; consultant: { fullName: string } } | null;
        answers: { questionId: number; valueLabel: string }[];
      }>(`/api/survey/records/${editId}`);
      if (!r) return;
      setF({
        firstName: r.firstName, lastName: r.lastName, nationalCode: r.nationalCode, phone: r.phone,
        provinceId: String(r.province.id), countyId: String(r.county.id),
        surveyDate: new Date(r.surveyDate), contactOptionId: r.contactOptionId ? String(r.contactOptionId) : "",
        counselor: r.counselor, serviceType: r.serviceType, serviceDate: r.serviceDate,
        strengths: r.strengths, strengthsExtra: r.strengthsExtra, improvement: r.improvement, improvementExtra: r.improvementExtra,
        supervisorName: r.supervisorName, supervisorSignature: r.supervisorSignature, criticism: r.criticism,
      });
      setAnswers(Object.fromEntries(r.answers.map((a) => [a.questionId, a.valueLabel])));
      if (r.session) {
        setSessionInfo(`متصل به جلسه: ${r.session.beneficiary.firstName} ${r.session.beneficiary.lastName} — ${r.session.consultant.fullName}`);
      }
    })();
  }, [editId]);

  // اعمال پیش‌پرکردن از جلسه خدمت
  const appliedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!prefill || editId) return;
    const sig = JSON.stringify(prefill);
    if (appliedRef.current === sig) return;
    appliedRef.current = sig;
    const p = prefill;
    setF((s) => ({
      ...s,
      firstName: p.firstName || s.firstName,
      lastName: p.lastName || s.lastName,
      nationalCode: p.nationalCode && isValidNationalCode(p.nationalCode) ? p.nationalCode : s.nationalCode,
      phone: p.phone || s.phone,
      counselor: p.counselor || s.counselor,
      serviceType: p.serviceType || s.serviceType,
      serviceDate: p.serviceDate || s.serviceDate,
    }));
    if (p.provinceName) {
      const prov = provinces.find((x) => x.name === p.provinceName);
      if (prov) {
        set("provinceId", String(prov.id));
        if (p.countyName) {
          const cnt = prov.counties.find((c) => c.name === p.countyName);
          if (cnt) set("countyId", String(cnt.id));
        }
      }
    }
    if (p.sessionId) setSessionInfo("این نظرسنجی به خدمت متصل می‌شود.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill, provinces.length]);

  const contact = contacts.find((c) => String(c.id) === f.contactOptionId);
  const requiresAll = contact ? contact.requiresAnswers : true;
  const unanswered = questions.filter((q) => !answers[q.id]);
  const canSubmit =
    f.firstName && f.lastName && f.nationalCode && f.phone && f.provinceId && f.countyId && f.surveyDate && f.contactOptionId &&
    (!requiresAll || unanswered.length === 0);

  const submit = async () => {
    setSaving(true);
    setFieldErrors({});
    const payload = {
      formKey: form.key,
      editId: editId ?? "",
      firstName: f.firstName, lastName: f.lastName, nationalCode: f.nationalCode, phone: f.phone,
      provinceId: f.provinceId, countyId: f.countyId,
      surveyDate: f.surveyDate ? formatJalali(f.surveyDate) : "",
      contactOptionId: f.contactOptionId || null,
      counselor: f.counselor, serviceType: f.serviceType, serviceDate: f.serviceDate,
      strengths: f.strengths, strengthsExtra: f.strengthsExtra,
      improvement: f.improvement, improvementExtra: f.improvementExtra,
      supervisorName: f.supervisorName, supervisorSignature: f.supervisorSignature,
      criticism: f.criticism,
      sessionId: prefill?.sessionId ?? null,
      answers: Object.entries(answers).map(([qid, value]) => ({ questionId: Number(qid), value })),
    };
    const res = editId
      ? await apiSend<{ ok: boolean; errors?: { field: string; message: string }[] }>(`/api/survey/records/${editId}`, "PATCH", payload)
      : await apiSend<{ ok: boolean; id?: string; errors?: { field: string; message: string }[] }>("/api/survey/records", "POST", payload);
    setSaving(false);
    if (!res) return;
    if (res.ok === false && res.errors) {
      const map: Record<string, string> = {};
      for (const e of res.errors) map[e.field] = e.message;
      setFieldErrors(map);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const createdId = (res as { id?: string }).id;
    if (createdId) onSaved?.(createdId);
    else if (res.ok) onSaved?.(editId ?? "");
  };

  const err = (key: string) => fieldErrors[key] && <p className="text-xs text-destructive mt-1">{fieldErrors[key]}</p>;
  const counties = provinces.find((p) => String(p.id) === f.provinceId)?.counties ?? [];

  return (
    <div className="space-y-4">
      {fieldErrors.answers && (
        <div className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">{fieldErrors.answers}</div>
      )}

      {/* بخش ۱ — مشخصات */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="text-sm font-bold border-b pb-2">{form.subjectLabel}</div>
          {sessionInfo && (
            <div className="text-xs rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2">
              {sessionInfo}
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="نام" required>
              <Input value={f.firstName} onChange={(e) => set("firstName", e.target.value)} />
              {err("firstName")}
            </Field>
            <Field label="نام خانوادگی" required>
              <Input value={f.lastName} onChange={(e) => set("lastName", e.target.value)} />
              {err("lastName")}
            </Field>
            <Field label="کد ملی" required hint="۱۰ رقم — رقم کنترلی بررسی می‌شود">
              <Input value={f.nationalCode} onChange={(e) => set("nationalCode", enDigits(e.target.value).replace(/[^0-9]/g, "").slice(0, 10))} dir="ltr" className="text-left" inputMode="numeric" />
              {err("nationalCode")}
            </Field>
            <Field label={form.phoneLabel} required>
              <Input value={f.phone} onChange={(e) => set("phone", enDigits(e.target.value).replace(/[^0-9]/g, "").slice(0, 11))} dir="ltr" className="text-left" placeholder="09xxxxxxxxx" inputMode="numeric" />
              {err("phone")}
            </Field>
            <Field label="استان" required>
              <Select value={f.provinceId} onValueChange={(v) => { set("provinceId", v); set("countyId", ""); }}>
                <SelectTrigger><SelectValue placeholder="انتخاب استان" /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {provinces.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {err("provinceId")}
            </Field>
            <Field label="شهرستان" required>
              <Select value={f.countyId} onValueChange={(v) => set("countyId", v)} disabled={!f.provinceId}>
                <SelectTrigger><SelectValue placeholder={f.provinceId ? "انتخاب شهرستان" : "ابتدا استان"} /></SelectTrigger>
                <SelectContent className="max-h-64">
                  {counties.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {err("countyId")}
            </Field>
            <Field label="تاریخ نظرسنجی (شمسی)" required>
              <JalaliDatePicker value={f.surveyDate} onChange={(d) => set("surveyDate", d)} />
              {err("surveyDate")}
            </Field>
          </div>
        </CardContent>
      </Card>

      {/* بخش ۲ — اطلاعات خدمت */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="text-sm font-bold border-b pb-2">اطلاعات خدمت</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="مشاور" hint="انتخاب از فهرست یا تایپ آزاد">
              <Input value={f.counselor} onChange={(e) => set("counselor", e.target.value)} list="consultant-list" />
              <datalist id="consultant-list">
                {consultants.map((c) => <option key={c.id} value={c.fullName} />)}
              </datalist>
            </Field>
            <Field label="نوع خدمت">
              <Input value={f.serviceType} onChange={(e) => set("serviceType", e.target.value)} placeholder="مثلاً مشاوره تلفنی" />
            </Field>
            <Field label={form.serviceDateLabel} hint="مثل ۱۴۰۵/۰۵/۱۰">
              <Input value={f.serviceDate} onChange={(e) => set("serviceDate", e.target.value)} dir="ltr" className="text-left" placeholder="1405/05/10" />
              {err("serviceDate")}
            </Field>
            <Field label="وضعیت تماس" required>
              <Select value={f.contactOptionId} onValueChange={(v) => set("contactOptionId", v)}>
                <SelectTrigger><SelectValue placeholder="انتخاب وضعیت" /></SelectTrigger>
                <SelectContent>
                  {contacts.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.text}</SelectItem>)}
                </SelectContent>
              </Select>
              {contact && !contact.requiresAnswers && (
                <p className="text-xs text-amber-700 mt-1">برای این وضعیت، تکمیل جدول امتیازدهی الزامی نیست.</p>
              )}
              {err("contactOptionId")}
            </Field>
          </div>
        </CardContent>
      </Card>

      {/* بخش ۳ — جدول امتیازدهی */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <div className="text-sm font-bold">جدول امتیازدهی</div>
            <div className="text-xs text-muted-foreground">
              {requiresAll ? "پاسخ به همه سؤال‌ها الزامی است" : `پاسخ‌ها اختیاری است (${questions.length - unanswered.length} از ${questions.length} پاسخ داده شد)`}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-2 py-2 text-right font-medium w-10">ردیف</th>
                  <th className="px-2 py-2 text-right font-medium">سؤال</th>
                  {RATING_OPTIONS.map((o) => (
                    <th key={o.score} className="px-2 py-2 text-center font-medium whitespace-nowrap">{o.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {questions.map((q, i) => (
                  <tr key={q.id} className={cls("border-b", requiresAll && !answers[q.id] && "bg-amber-50/60")}>
                    <td className="px-2 py-2 text-xs text-muted-foreground text-center">{i + 1}</td>
                    <td className="px-2 py-2 leading-6">{q.text}</td>
                    {RATING_OPTIONS.map((o) => (
                      <td key={o.score} className="px-2 py-2 text-center">
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          aria-label={`${q.text} — ${o.label}`}
                          checked={answers[q.id] === o.label}
                          onChange={() => setAnswers((s) => ({ ...s, [q.id]: o.label }))}
                          className="h-4 w-4 accent-emerald-600 cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                {questions.length === 0 && (
                  <tr><td colSpan={7} className="py-6 text-center text-muted-foreground">سؤالی برای این فرم فعال نیست.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* بخش ۴ */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="text-sm font-bold border-b pb-2">{form.section4Title}</div>
          {form.hasStrengths && (
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="نقاط قوت مشاوره (خط اول)">
                <Textarea value={f.strengths} onChange={(e) => set("strengths", e.target.value)} rows={2} maxLength={500} />
              </Field>
              <Field label="نقاط قوت (خط ادامه)">
                <Textarea value={f.strengthsExtra} onChange={(e) => set("strengthsExtra", e.target.value)} rows={2} maxLength={500} />
              </Field>
              <Field label="پیشنهاد بهبود (خط اول)">
                <Textarea value={f.improvement} onChange={(e) => set("improvement", e.target.value)} rows={2} maxLength={500} />
              </Field>
              <Field label="پیشنهاد بهبود (خط ادامه)">
                <Textarea value={f.improvementExtra} onChange={(e) => set("improvementExtra", e.target.value)} rows={2} maxLength={500} />
              </Field>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="کارشناس نظارت حرفه‌ای (نام)">
              <Input value={f.supervisorName} onChange={(e) => set("supervisorName", e.target.value)} maxLength={120} />
            </Field>
            <Field label="مهر و امضا">
              <Input value={f.supervisorSignature} onChange={(e) => set("supervisorSignature", e.target.value)} maxLength={255} />
            </Field>
          </div>
        </CardContent>
      </Card>

      {/* بخش ۵ — انتقادات و پیشنهادات */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="text-sm font-bold border-b pb-2">انتقادات و پیشنهادات</div>
          <Textarea value={f.criticism} onChange={(e) => set("criticism", e.target.value)} rows={3} maxLength={2000} placeholder="نظر شما درباره کیفیت خدمات چیست؟ (اختیاری — حداکثر ۲۰۰۰ نویسه)" />
        </CardContent>
      </Card>

      {/* اقدامات */}
      <div className="flex flex-wrap gap-2 justify-end">
        <Button variant="outline" onClick={onCancel}>انصراف</Button>
        <Button onClick={submit} disabled={saving || !canSubmit} className="bg-emerald-600 hover:bg-emerald-700">
          {saving ? "در حال ذخیره..." : editId ? "ذخیره تغییرات" : "ثبت نظرسنجی"}
        </Button>
      </div>
      {!canSubmit && (
        <p className="text-xs text-muted-foreground text-left">
          {requiresAll && unanswered.length > 0
            ? `${unanswered.length.toLocaleString("fa-IR")} سؤال بدون پاسخ مانده است.`
            : "موارد ستاره‌دار را تکمیل کنید."}
        </p>
      )}
    </div>
  );
}
