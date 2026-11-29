"use client";

import * as React from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import "react-multi-date-picker/styles/layouts/mobile.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatJalali } from "@/lib/jalali";
import {
  CALL_STATUS_LABELS,
  SESSION_STATUS_LABELS,
  FOLLOWUP_STATUS_LABELS,
  PRIORITY_LABELS,
  REFERRAL_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  BENEFICIARY_STATUS_LABELS,
} from "@/lib/constants";

// ورودی تاریخ شمسی
export function JalaliDatePicker({
  value,
  onChange,
  placeholder = "انتخاب تاریخ",
  disabled,
}: {
  value: Date | null;
  onChange: (d: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const dateValue = React.useMemo(
    () => (value ? new DateObject({ date: value, calendar: persian, locale: persian_fa }) : null),
    [value]
  );
  return (
    <DatePicker
      value={dateValue}
      onChange={(d) => onChange(d ? (d as DateObject).toDate() : null)}
      calendar={persian}
      locale={persian_fa}
      calendarPosition="bottom-right"
      editable={false}
      disabled={disabled}
      containerClassName="w-full"
      inputClass="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      placeholder={placeholder}
    />
  );
}

const badgeVariants: Record<string, string> = {
  ANSWERED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  NO_ANSWER: "bg-amber-100 text-amber-800 border-amber-300",
  ABANDONED: "bg-orange-100 text-orange-800 border-orange-300",
  BUSY: "bg-zinc-100 text-zinc-700 border-zinc-300",
  FAILED: "bg-red-100 text-red-800 border-red-300",
  PENDING: "bg-amber-100 text-amber-800 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  REJECTED: "bg-red-100 text-red-800 border-red-300",
  OPEN: "bg-sky-100 text-sky-800 border-sky-300",
  CLOSED: "bg-zinc-100 text-zinc-700 border-zinc-300",
  SUSPENDED: "bg-orange-100 text-orange-800 border-orange-300",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-300",
  SCHEDULED: "bg-sky-100 text-sky-800 border-sky-300",
  IN_PROGRESS: "bg-amber-100 text-amber-800 border-amber-300",
  CONTACTED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  NEEDS_SESSION: "bg-orange-100 text-orange-800 border-orange-300",
  LOW: "bg-zinc-100 text-zinc-700 border-zinc-300",
  MEDIUM: "bg-amber-100 text-amber-800 border-amber-300",
  HIGH: "bg-red-100 text-red-800 border-red-300",
  NEW: "bg-sky-100 text-sky-800 border-sky-300",
  ACCEPTED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  UNPAID: "bg-amber-100 text-amber-800 border-amber-300",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-300",
  SENT: "bg-emerald-100 text-emerald-800 border-emerald-300",
  INBOUND: "bg-violet-100 text-violet-800 border-violet-300",
  OUTBOUND: "bg-teal-100 text-teal-800 border-teal-300",
};

const labelMaps: Record<string, Record<string, string>> = {
  call: CALL_STATUS_LABELS,
  session: SESSION_STATUS_LABELS,
  followup: FOLLOWUP_STATUS_LABELS,
  priority: PRIORITY_LABELS,
  referral: REFERRAL_STATUS_LABELS,
  payment: PAYMENT_STATUS_LABELS,
  beneficiary: BENEFICIARY_STATUS_LABELS,
};

export function StatusBadge({ kind, value }: { kind: string; value: string }) {
  const label = labelMaps[kind]?.[value] ?? value;
  const variant = badgeVariants[value] ?? "bg-muted text-muted-foreground border-border";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${variant}`}>
      {label}
    </span>
  );
}

export function JalaliCell({ value, withTime = false }: { value: string | Date | null | undefined; withTime?: boolean }) {
  return <span className="text-xs whitespace-nowrap">{formatJalali(value, withTime)}</span>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, children, required, hint }: { label: string; children: React.ReactNode; required?: boolean; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium leading-none">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function EmptyState({ text = "داده‌ای برای نمایش وجود ندارد." }: { text?: string }) {
  return <div className="py-10 text-center text-sm text-muted-foreground">{text}</div>;
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [local, setLocal] = React.useState(value);
  React.useEffect(() => setLocal(value), [value]);
  React.useEffect(() => {
    const t = setTimeout(() => onChange(local), 400);
    return () => clearTimeout(t);
  }, [local]);
  return <Input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className="w-full sm:w-64" />;
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return <div className="text-xs text-muted-foreground mt-2">مجموع: {total.toLocaleString("fa-IR")}</div>;
  return (
    <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
      <div className="text-xs text-muted-foreground">
        صفحه {page.toLocaleString("fa-IR")} از {pages.toLocaleString("fa-IR")} — مجموع {total.toLocaleString("fa-IR")} رکورد
      </div>
      <div className="flex gap-1.5">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>قبلی</Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>بعدی</Button>
      </div>
    </div>
  );
}

export function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border overflow-x-auto max-h-[70vh] overflow-y-auto">{children}</div>;
}

export function MiniStat({ label, value, hint, tone = "default" }: { label: string; value: React.ReactNode; hint?: string; tone?: "default" | "warn" | "good" | "bad" }) {
  const toneCls =
    tone === "warn" ? "bg-amber-50 border-amber-200" : tone === "good" ? "bg-emerald-50 border-emerald-200" : tone === "bad" ? "bg-red-50 border-red-200" : "bg-card";
  return (
    <div className={`rounded-lg border p-4 ${toneCls}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

export function faNum(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString("fa-IR");
}
