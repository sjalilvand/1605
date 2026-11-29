"use client";

import * as React from "react";
import { apiGet } from "@/lib/client";

// داده مرجع مشترک برای انتخابگرها
export type ConsultantRef = { id: string; fullName: string; personnelCode: string; isActive: boolean; isOnline: boolean; capacity: number; specialtyNames?: string[]; mainSpecialty?: string | null; rating?: number | null };
export type SpecialtyRef = { id: string; name: string; isActive: boolean };
export type BeneficiaryRef = { id: string; code: string; firstName: string; lastName: string; phone: string; province?: string | null; status: string };
export type ShiftRef = { id: string; name: string; startTime: string; endTime: string; days: number[]; capacity: number; isActive: boolean };
export type CallSourceRef = { id: string; name: string; code: string; direction: string; isActive: boolean };
export type UserRef = { id: string; fullName: string; role: string };

export function useReference() {
  const [consultants, setConsultants] = React.useState<ConsultantRef[]>([]);
  const [specialties, setSpecialties] = React.useState<SpecialtyRef[]>([]);
  const [shifts, setShifts] = React.useState<ShiftRef[]>([]);
  const [sources, setSources] = React.useState<CallSourceRef[]>([]);
  const [loaded, setLoaded] = React.useState(false);

  const load = React.useCallback(async () => {
    const [cs, sp, sh, src] = await Promise.all([
      apiGet<ConsultantRef[]>("/api/consultants"),
      apiGet<SpecialtyRef[]>("/api/specialties"),
      apiGet<ShiftRef[]>("/api/shifts"),
      apiGet<CallSourceRef[]>("/api/call-sources"),
    ]);
    setConsultants(cs ?? []);
    setSpecialties(sp ?? []);
    setShifts(sh ?? []);
    setSources(src ?? []);
    setLoaded(true);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return { consultants, specialties, shifts, sources, reload: load, loaded };
}

// فهرست سبک کاربران برای انتخابگرها
export function useUsers() {
  const [users, setUsers] = React.useState<UserRef[]>([]);
  React.useEffect(() => {
    apiGet<UserRef[]>("/api/users/light").then((d) => setUsers(d ?? []));
  }, []);
  return { users };
}

export function BeneficiaryPicker({
  value,
  onChange,
  className,
}: {
  value: BeneficiaryRef | null;
  onChange: (b: BeneficiaryRef | null) => void;
  className?: string;
}) {
  const [q, setQ] = React.useState("");
  const [items, setItems] = React.useState<BeneficiaryRef[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    const t = setTimeout(async () => {
      const data = await apiGet<{ items: BeneficiaryRef[] }>(`/api/beneficiaries?q=${encodeURIComponent(q)}&pageSize=10`);
      setItems(data?.items ?? []);
      setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [q, open]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <div className="flex h-9 items-center rounded-md border border-input bg-transparent px-3 text-sm">
        {value ? (
          <span className="flex-1 truncate">
            {value.firstName} {value.lastName} — {value.code} ({value.phone})
          </span>
        ) : (
          <input
            className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            placeholder="جستجو با نام، شناسه یا شماره تماس..."
            value={q}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
          />
        )}
        {value && (
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => onChange(null)}>
            حذف
          </button>
        )}
      </div>
      {open && !value && (
        <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-60 overflow-y-auto">
          {loading && <div className="p-3 text-xs text-muted-foreground">در حال جستجو...</div>}
          {!loading && items.length === 0 && <div className="p-3 text-xs text-muted-foreground">موردی یافت نشد.</div>}
          {items.map((b) => (
            <button
              key={b.id}
              type="button"
              className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-accent text-right"
              onClick={() => {
                onChange(b);
                setOpen(false);
                setQ("");
              }}
            >
              <span>
                {b.firstName} {b.lastName} — {b.code}
              </span>
              <span className="text-xs text-muted-foreground">{b.phone}</span>
            </button>
          ))}
        </div>
      )}
      {open && !value && <div className="fixed inset-0 -z-10" onClick={() => setOpen(false)} />}
    </div>
  );
}
