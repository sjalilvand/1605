"use client";

// داشبورد تحلیلی نظرسنجی — پورت dashboard.html و dashboard.js سامانه مبنا
// شاخص‌های کلیدی، فراوانی هر سؤال، وضعیت تماس، برترین استان‌ها، روند روزانه، تحلیل تلفیقی
import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, MiniStat, EmptyState, faNum, JalaliDatePicker } from "@/components/app/common";
import { apiGet } from "@/lib/client";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { NO_ANSWER_LABEL, RATING_LABELS, SURVEY_FORMS, surveyFormShort } from "@/lib/survey";

type QuestionStat = {
  id: number; text: string; counts: Record<string, number>;
  no_answer: number; answered: number; satisfied: number; satisfied_rate: number | null;
};
type DashData = {
  total: number;
  completed: number;
  completion_rate: number;
  no_answer_label: string;
  rating_labels: string[];
  by_question: QuestionStat[];
  by_contact: { text: string; count: number }[];
  by_province: { name: string; count: number }[];
  by_day: { date: string; count: number }[];
  combined: {
    label: string; total_records: number; answered: number; satisfied: number;
    satisfied_rate: number | null;
    per_form: { key: string; short_title: string; total: number; answered: number; satisfied: number; satisfied_rate: number | null; counts: Record<string, number>; no_answer: number }[];
  };
};

const PIE_COLORS = ["#059669", "#d97706", "#dc2626", "#0891b2", "#7c3aed", "#64748b", "#0d9488", "#be185d"];
const RATING_COLORS: Record<string, string> = {
  "خیلی زیاد": "#059669",
  زیاد: "#34d399",
  متوسط: "#d97706",
  کم: "#f97316",
  "خیلی کم": "#dc2626",
};

export function SurveyDashboardTab() {
  const [data, setData] = React.useState<DashData | null>(null);
  const [form, setForm] = React.useState("all");
  const [from, setFrom] = React.useState<Date | null>(null);
  const [to, setTo] = React.useState<Date | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams();
    if (form !== "all") sp.set("form", form);
    if (from) sp.set("from", fromDate(from));
    if (to) sp.set("to", fromDate(to));
    const d = await apiGet<DashData>(`/api/survey/dashboard?${sp.toString()}`);
    setData(d);
    setLoading(false);
  }, [form, from, to]);

  React.useEffect(() => { load(); }, [load]);

  if (loading && !data) return <EmptyState text="در حال بارگذاری داشبورد نظرسنجی..." />;
  if (!data) return <EmptyState />;

  const answeredRate = data.combined.satisfied_rate;

  return (
    <div className="space-y-5">
      <PageHeader
        title="داشبورد نظرسنجی"
        description="تحلیل رضایت مراجعین از خدمات مشاوره — فراوانی پاسخ‌ها، وضعیت تماس و روند روزانه"
        actions={
          <>
            <Select value={form} onValueChange={setForm}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه فرم‌ها</SelectItem>
                {SURVEY_FORMS.map((f) => <SelectItem key={f.key} value={f.key}>{f.shortTitle}</SelectItem>)}
              </SelectContent>
            </Select>
            <JalaliDatePicker value={from} onChange={setFrom} placeholder="از تاریخ" />
            <JalaliDatePicker value={to} onChange={setTo} placeholder="تا تاریخ" />
          </>
        }
      />

      {/* شاخص‌های کلیدی */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat label="کل رکوردهای نظرسنجی" value={faNum(data.total)} />
        <MiniStat label="نظرسنجی تکمیل‌شده (پاسخ داده)" value={faNum(data.completed)} hint={`نرخ تکمیل: ${faNum(data.completion_rate)}٪`} tone="good" />
        <MiniStat label={data.combined.label} value={answeredRate === null ? "—" : `${faNum(answeredRate)}٪`} hint={`${faNum(data.combined.satisfied)} راضی از ${faNum(data.combined.answered)} پاسخ`} tone={answeredRate !== null && answeredRate >= 70 ? "good" : "warn"} />
        <MiniStat label="میانگین روزانه (۳۰ روز اخیر)" value={faNum(data.by_day.slice(-30).length ? Math.round(data.by_day.slice(-30).reduce((a, x) => a + x.count, 0) / Math.min(30, data.by_day.length)) : 0)} />
      </div>

      {/* تحلیل تلفیقی بین‌فرمی */}
      <Card>
        <CardHeader><CardTitle className="text-sm">{data.combined.label} — تفکیک فرم‌ها</CardTitle></CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.combined.per_form.map((pf) => (
              <div key={pf.key} className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">{pf.short_title}</div>
                <div className="text-xl font-bold mt-1">{pf.satisfied_rate === null ? "—" : `${faNum(pf.satisfied_rate)}٪`}</div>
                <div className="text-xs text-muted-foreground mt-1">{faNum(pf.satisfied)} راضی از {faNum(pf.answered)} پاسخ — {faNum(pf.total)} رکورد</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* فراوانی هر سؤال */}
      <Card>
        <CardHeader><CardTitle className="text-sm">فراوانی گزینه‌ها به تفکیک سؤال</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {data.by_question.map((q) => (
            <div key={q.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="text-xs font-medium leading-5">{q.text}</div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {q.satisfied_rate === null ? "بدون پاسخ" : `${faNum(q.satisfied_rate)}٪ رضایت`} — {NO_ANSWER_LABEL}: {faNum(q.no_answer)}
                </div>
              </div>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={RATING_LABELS.map((label) => ({ label, count: q.counts[label] ?? 0 }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                    <Tooltip formatter={(v: number) => faNum(v)} />
                    <Bar dataKey="count" name="تعداد" radius={[4, 4, 0, 0]}>
                      {RATING_LABELS.map((label) => (
                        <Cell key={label} fill={RATING_COLORS[label] ?? "#64748b"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
          {data.by_question.length === 0 && <EmptyState text="سؤالی برای نمایش وجود ندارد." />}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* وضعیت تماس */}
        <Card>
          <CardHeader><CardTitle className="text-sm">وضعیت تماس</CardTitle></CardHeader>
          <CardContent className="h-72">
            {data.by_contact.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.by_contact} dataKey="count" nameKey="text" innerRadius={50} outerRadius={90} paddingAngle={2}>
                    {data.by_contact.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => faNum(v)} />
                  <Legend formatter={(v: string) => <span style={{ fontSize: 12 }}>{v}</span>} />
                </PieChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </CardContent>
        </Card>

        {/* برترین استان‌ها */}
        <Card>
          <CardHeader><CardTitle className="text-sm">برترین استان‌ها</CardTitle></CardHeader>
          <CardContent className="h-72">
            {data.by_province.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_province} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => faNum(v)} />
                  <Bar dataKey="count" name="رکورد" fill="#059669" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </CardContent>
        </Card>
      </div>

      {/* روند روزانه */}
      <Card>
        <CardHeader><CardTitle className="text-sm">روند روزانه ثبت نظرسنجی</CardTitle></CardHeader>
        <CardContent className="h-64">
          {data.by_day.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.by_day}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                <Tooltip formatter={(v: number) => faNum(v)} />
                <Line type="monotone" dataKey="count" name="رکورد" stroke="#059669" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyState />}
        </CardContent>
      </Card>
    </div>
  );
}

function fromDate(d: Date): string {
  const { jy, jm, jd } = toJalali(d);
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

function toJalali(d: Date): { jy: number; jm: number; jd: number } {
  // استفاده از Intl برای تبدیل سریع — دقیقاً مثل formatJalali
  const fmt = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit" });
  const parts = fmt.formatToParts(d);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  return { jy: get("year"), jm: get("month"), jd: get("day") };
}

// برای نمایش برچسب کوتاه فرم‌ها در متن‌ها
export function surveyShortLabel(key: string): string {
  return surveyFormShort(key);
}
