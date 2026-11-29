"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, TableWrap, EmptyState, JalaliDatePicker, MiniStat, faNum } from "@/components/app/common";
import { apiGet, exportExcel } from "@/lib/client";
import { formatJalali } from "@/lib/jalali";

type ReportData = {
  type: string;
  columns: string[];
  rows: Record<string, unknown>[];
  summary?: { total: number; paid: number; unpaid: number };
  overdue?: number;
};

const REPORT_TYPES = [
  { value: "daily", label: "عملکرد روزانه و ماهانه" },
  { value: "consultant", label: "عملکرد مشاوران" },
  { value: "province", label: "گزارش استانی" },
  { value: "shift", label: "گزارش شیفت و پاسخگویی" },
  { value: "calls", label: "گزارش تفصیلی تماس‌ها" },
  { value: "followups", label: "گزارش پیگیری" },
  { value: "surveys", label: "گزارش نظرسنجی" },
  { value: "finance", label: "گزارش مالی" },
];

export function ReportsView() {
  const [type, setType] = React.useState("daily");
  const [from, setFrom] = React.useState<Date | null>(new Date(Date.now() - 30 * 86400000));
  const [to, setTo] = React.useState<Date | null>(new Date());
  const [data, setData] = React.useState<ReportData | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!from || !to) return;
    setLoading(true);
    const f = new Date(from);
    f.setHours(0, 0, 0, 0);
    const t = new Date(to);
    t.setHours(23, 59, 59, 999);
    const d = await apiGet<ReportData>(`/api/reports?type=${type}&from=${f.toISOString()}&to=${t.toISOString()}`);
    setData(d);
    setLoading(false);
  }, [type, from, to]);

  React.useEffect(() => { load(); }, [load]);

  const doExport = () => {
    if (!data) return;
    exportExcel(`report-${type}`, REPORT_TYPES.find((r) => r.value === type)?.label ?? "گزارش", data.columns, data.rows);
  };

  const renderCell = (key: string, v: unknown) => {
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return formatJalali(v, true);
    if (typeof v === "number" && v > 100000) return faNum(v);
    if (typeof v === "number") return faNum(v);
    return String(v ?? "—");
  };

  return (
    <div>
      <PageHeader
        title="مرکز گزارش‌ها"
        description="گزارش‌های عملیاتی و مدیریتی با فیلتر تاریخ و خروجی Excel"
        actions={data && <Button onClick={doExport}>خروجی اکسل</Button>}
      />
      <div className="flex flex-wrap gap-3 items-end mb-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">نوع گزارش</label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              {REPORT_TYPES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">از تاریخ</label>
          <JalaliDatePicker value={from} onChange={setFrom} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">تا تاریخ</label>
          <JalaliDatePicker value={to} onChange={setTo} />
        </div>
        <Button onClick={load} disabled={loading}>{loading ? "در حال استخراج..." : "استخراج گزارش"}</Button>
      </div>

      {data?.summary && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          <MiniStat label="مجموع (ریال)" value={faNum(data.summary.total)} />
          <MiniStat label="پرداخت‌شده (ریال)" value={faNum(data.summary.paid)} tone="good" />
          <MiniStat label="پرداخت‌نشده (ریال)" value={faNum(data.summary.unpaid)} tone="warn" />
        </div>
      )}
      {typeof data?.overdue === "number" && data.overdue > 0 && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 mb-4">
          موارد معوق در این بازه: {faNum(data.overdue)}
        </div>
      )}

      {data && data.rows.length > 0 ? (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                {data.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r, i) => (
                <TableRow key={i}>
                  {Object.keys(r).map((k) => (
                    <TableCell key={k} className="text-xs whitespace-nowrap">{renderCell(k, r[k])}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState text={loading ? "در حال استخراج..." : "داده‌ای برای این گزارش و بازه یافت نشد."} />
      )}
    </div>
  );
}
