"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PageHeader, MiniStat, EmptyState, faNum } from "@/components/app/common";
import { apiGet, exportExcel } from "@/lib/client";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { TriangleAlert } from "lucide-react";

type DashData = {
  periodDays: number;
  calls: { inbound: number; outbound: number; answered: number; noAnswer: number; abandoned: number; total: number };
  avgWaitSec: number;
  avgDurationSec: number;
  beneficiaries: number;
  sessions: { total: number; approved: number; rejected: number; pending: number; phone: number; inPerson: number };
  followups: { open: number; overdue: number };
  consultants: { active: number; online: number };
  satisfaction: { count: number; avg: number };
  quality: { count: number; avg: number };
  finance: { approvedCost: number; paidCost: number; unpaidCost: number };
  provinces: { name: string; count: number }[];
  dailyTrend: { label: string; calls: number; sessions: number }[];
  consultantPerf: { name: string; sessions: number }[];
  weeklyTrend: { week: number; calls: number; sessions: number }[];
};

const PIE_COLORS = ["#059669", "#d97706", "#dc2626", "#0891b2", "#7c3aed", "#64748b"];

function formatSec(s: number): string {
  if (!s) return "۰ ثانیه";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${faNum(m)} دقیقه و ${faNum(r)} ثانیه` : `${faNum(r)} ثانیه`;
}

export function DashboardView({ role }: { role: string }) {
  const [data, setData] = React.useState<DashData | null>(null);
  const [days, setDays] = React.useState("30");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    const d = await apiGet<DashData>(`/api/dashboard?days=${days}`);
    setData(d);
    setLoading(false);
  }, [days]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <EmptyState text="در حال بارگذاری داشبورد..." />;

  return (
    <div>
      <PageHeader
        title="داشبورد مدیریتی"
        description="نمای کلی عملیات مرکز مشاوره در بازه زمانی انتخابی"
        actions={
          <>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">۷ روز اخیر</SelectItem>
                <SelectItem value="30">۳۰ روز اخیر</SelectItem>
                <SelectItem value="90">۹۰ روز اخیر</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => exportExcel("dashboard-summary", "داشبورد", ["شاخص", "مقدار"], [
              { k: "تماس ورودی", v: data?.calls.inbound ?? 0 },
              { k: "تماس خروجی", v: data?.calls.outbound ?? 0 },
              { k: "جلسات تأییدشده", v: data?.sessions.approved ?? 0 },
              { k: "جلسات در انتظار", v: data?.sessions.pending ?? 0 },
              { k: "پیگیری معوق", v: data?.followups.overdue ?? 0 },
              { k: "میانگین رضایت", v: data?.satisfaction.avg ?? 0 },
              { k: "هزینه خدمات تأییدشده (ریال)", v: data?.finance.approvedCost ?? 0 },
            ])}>خروجی اکسل</Button>
          </>
        }
      />

      {data && data.followups.overdue > 0 && (
        <Alert className="mb-4 border-amber-300 bg-amber-50">
          <TriangleAlert className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-800">هشدار پیگیری معوق</AlertTitle>
          <AlertDescription className="text-amber-800">
            {faNum(data.followups.overdue)} وظیفه پیگیری از موعد خود گذشته است. برای مشاهده به بخش «پیگیری» مراجعه کنید.
          </AlertDescription>
        </Alert>
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MiniStat label="تماس ورودی / خروجی" value={`${faNum(data.calls.inbound)} / ${faNum(data.calls.outbound)}`} hint={`مجموع ${faNum(data.calls.total)} تماس`} />
            <MiniStat label="میانگین زمان انتظار" value={formatSec(data.avgWaitSec)} />
            <MiniStat label="میانگین مدت مکالمه" value={formatSec(data.avgDurationSec)} />
            <MiniStat label="مددجویان یکتا" value={faNum(data.beneficiaries)} />
            <MiniStat label="جلسات ثبت‌شده" value={faNum(data.sessions.total)} hint={`تلفنی ${faNum(data.sessions.phone)} | حضوری ${faNum(data.sessions.inPerson)}`} />
            <MiniStat label="تأییدشده / در انتظار / ردشده" value={`${faNum(data.sessions.approved)} / ${faNum(data.sessions.pending)} / ${faNum(data.sessions.rejected)}`} tone={data.sessions.pending > 0 ? "warn" : "good"} />
            <MiniStat label="پیگیری‌های باز / معوق" value={`${faNum(data.followups.open)} / ${faNum(data.followups.overdue)}`} tone={data.followups.overdue > 0 ? "bad" : "good"} />
            <MiniStat label="مشاوران فعال / آنلاین" value={`${faNum(data.consultants.active)} / ${faNum(data.consultants.online)}`} />
            <MiniStat label="میانگین رضایت مددجو" value={data.satisfaction.avg ? data.satisfaction.avg.toFixed(2).replace(/[0-9.]/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[+c] ?? c) + " از ۵" : "—"} hint={`${faNum(data.satisfaction.count)} نظرسنجی`} />
            <MiniStat label="میانگین ارزیابی تخصصی" value={data.quality.avg ? data.quality.avg.toFixed(2).replace(/[0-9.]/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[+c] ?? c) + " از ۵" : "—"} hint={`${faNum(data.quality.count)} ارزیابی`} />
            <MiniStat label="هزینه خدمات تأییدشده" value={faNum(data.finance.approvedCost) + " ریال"} />
            <MiniStat label="پرداخت‌شده / باقیمانده" value={`${faNum(data.finance.paidCost)} / ${faNum(data.finance.unpaidCost)}`} hint="ریال" />
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-base">روند روزانه تماس و جلسه (۱۴ روز اخیر)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.dailyTrend}>
                    <defs>
                      <linearGradient id="gCalls" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gSessions" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0891b2" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#0891b2" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="calls" name="تماس" stroke="#059669" fill="url(#gCalls)" />
                    <Area type="monotone" dataKey="sessions" name="جلسه" stroke="#0891b2" fill="url(#gSessions)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">وضعیت جلسات</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "تأییدشده", value: data.sessions.approved },
                        { name: "در انتظار", value: data.sessions.pending },
                        { name: "ردشده", value: data.sessions.rejected },
                      ]}
                      dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={3}
                    >
                      {PIE_COLORS.slice(0, 3).map((c, i) => <Cell key={i} fill={c} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">عملکرد مشاوران (جلسات تأییدشده)</CardTitle></CardHeader>
              <CardContent className="h-72">
                {data.consultantPerf.length === 0 ? <EmptyState /> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.consultantPerf} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="sessions" name="جلسه تأییدشده" fill="#059669" radius={[0, 6, 6, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">مددجویان به تفکیک استان</CardTitle></CardHeader>
              <CardContent className="h-72">
                {data.provinces.length === 0 ? <EmptyState /> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.provinces}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="مددجو" fill="#0891b2" radius={[6, 6, 0, 0]} barSize={26} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">ترکیب تماس‌ها بر اساس وضعیت</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "پاسخ‌داده‌شده", value: data.calls.answered },
                        { name: "بی‌پاسخ", value: data.calls.noAnswer },
                        { name: "قطع‌شده", value: data.calls.abandoned },
                      ]}
                      dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={3}
                    >
                      <Cell fill="#059669" /><Cell fill="#d97706" /><Cell fill="#dc2626" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
