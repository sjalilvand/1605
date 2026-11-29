"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, SearchInput, Pagination, TableWrap, EmptyState, JalaliCell } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";
import { BENEFICIARY_STATUS_LABELS } from "@/lib/constants";

type Item = {
  id: string; code: string; firstName: string; lastName: string; nationalId: string | null;
  province: string | null; city: string | null; phone: string; altPhone: string | null;
  status: string; notes: string | null; createdAt: string;
  callsCount: number; sessionsCount: number; approvedSessions: number; pendingFollowups: number; overdueFollowups: number;
};

type Detail = Item & {
  timeline: { kind: string; at: string; data: Record<string, unknown> }[];
  contacts: { id: string; phone: string; label: string | null }[];
};

const EMPTY_FORM = { code: "", firstName: "", lastName: "", nationalId: "", province: "", city: "", phone: "", altPhone: "", status: "OPEN", notes: "" };

const PROVINCES = ["تهران", "اصفهان", "خراسان رضوی", "فارس", "آذربایجان شرقی", "البرز", "خوزستان", "قم", "کرمان", "گیلان", "مازندران", "کرمانشاه", "یزد", "هرمزگان", "سیستان و بلوچستان"];

export function BeneficiariesView({ onViewSession }: { onViewSession: (sessionId: string) => void }) {
  const [items, setItems] = React.useState<Item[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY_FORM });
  const [detail, setDetail] = React.useState<Detail | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const data = await apiGet<{ total: number; items: Item[] }>(
      `/api/beneficiaries?q=${encodeURIComponent(q)}&status=${statusFilter}&page=${page}&pageSize=15`
    );
    setItems(data?.items ?? []);
    setTotal(data?.total ?? 0);
    setLoading(false);
  }, [q, statusFilter, page]);

  React.useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditId(null); setForm({ ...EMPTY_FORM }); setFormOpen(true); };
  const openEdit = (b: Item) => {
    setEditId(b.id);
    setForm({
      code: b.code, firstName: b.firstName, lastName: b.lastName, nationalId: b.nationalId ?? "",
      province: b.province ?? "", city: b.city ?? "", phone: b.phone, altPhone: b.altPhone ?? "",
      status: b.status, notes: b.notes ?? "",
    });
    setFormOpen(true);
  };

  const submit = async () => {
    const res = editId
      ? await apiSend(`/api/beneficiaries/${editId}`, "PATCH", form)
      : await apiSend("/api/beneficiaries", "POST", form);
    if (res) {
      setFormOpen(false);
      load();
    }
  };

  const showDetail = async (id: string) => {
    const d = await apiGet<Detail>(`/api/beneficiaries/${id}`);
    if (d) setDetail(d);
  };

  return (
    <div>
      <PageHeader
        title="مدیریت مددجویان"
        description="پرونده یکتا با تاریخچه تماس، جلسه، ارجاع و پیگیری"
        actions={<Button onClick={openNew}>ثبت مددجوی جدید</Button>}
      />
      <div className="flex flex-wrap gap-2 mb-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="جستجو با شناسه، نام یا شماره..." />
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="وضعیت پرونده" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه وضعیت‌ها</SelectItem>
            {Object.entries(BENEFICIARY_STATUS_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>شناسه</TableHead>
              <TableHead>نام و نام خانوادگی</TableHead>
              <TableHead>شماره تماس</TableHead>
              <TableHead>استان / شهرستان</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>تماس</TableHead>
              <TableHead>جلسه</TableHead>
              <TableHead>پیگیری</TableHead>
              <TableHead>تاریخ ثبت</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-mono text-xs">{b.code}</TableCell>
                <TableCell className="font-medium">{b.firstName} {b.lastName}</TableCell>
                <TableCell dir="ltr" className="text-xs text-left font-mono">{b.phone}</TableCell>
                <TableCell className="text-xs">{b.province ?? "—"} / {b.city ?? "—"}</TableCell>
                <TableCell><StatusBadge kind="beneficiary" value={b.status} /></TableCell>
                <TableCell className="text-center text-xs">{b.callsCount}</TableCell>
                <TableCell className="text-center text-xs">{b.sessionsCount} (تأیید: {b.approvedSessions})</TableCell>
                <TableCell className="text-center text-xs">
                  {b.pendingFollowups}
                  {b.overdueFollowups > 0 && <span className="text-destructive font-bold"> ({b.overdueFollowups} معوق)</span>}
                </TableCell>
                <TableCell><JalaliCell value={b.createdAt} /></TableCell>
                <TableCell className="text-left">
                  <div className="flex gap-1 justify-end">
                    <Button variant="outline" size="sm" onClick={() => showDetail(b.id)}>پرونده ۳۶۰°</Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(b)}>ویرایش</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && !loading && <EmptyState />}
      </TableWrap>
      <Pagination page={page} pageSize={15} total={total} onPage={setPage} />

      {/* فرم ثبت / ویرایش */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "ویرایش مددجو" : "ثبت مددجوی جدید"}</DialogTitle>
          </DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="شناسه سازمانی" required hint="شناسه یکتا؛ در صورت تکرار سامانه هشدار می‌دهد.">
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} disabled={!!editId} dir="ltr" className="text-left" />
            </Field>
            <Field label="شماره تماس اصلی" required>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="نام" required>
              <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </Field>
            <Field label="نام خانوادگی" required>
              <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </Field>
            <Field label="کد ملی">
              <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="شماره تماس جایگزین">
              <Input value={form.altPhone} onChange={(e) => setForm({ ...form, altPhone: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="استان">
              <Select value={form.province} onValueChange={(v) => setForm({ ...form, province: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب استان" /></SelectTrigger>
                <SelectContent>
                  {PROVINCES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="شهرستان">
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </Field>
            <Field label="وضعیت پرونده">
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(BENEFICIARY_STATUS_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="یادداشت">
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!form.code || !form.firstName || !form.lastName || !form.phone}>
              {editId ? "ذخیره تغییرات" : "ثبت مددجو"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* پرونده ۳۶۰ درجه */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>پرونده ۳۶۰ درجه — {detail?.firstName} {detail?.lastName}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                <div className="rounded-md border p-2"><div className="text-xs text-muted-foreground">شناسه</div><div className="font-mono text-xs">{detail.code}</div></div>
                <div className="rounded-md border p-2"><div className="text-xs text-muted-foreground">تماس</div><div dir="ltr" className="text-left font-mono text-xs">{detail.phone}</div></div>
                <div className="rounded-md border p-2"><div className="text-xs text-muted-foreground">استان</div>{detail.province ?? "—"}</div>
                <div className="rounded-md border p-2"><div className="text-xs text-muted-foreground">وضعیت</div><StatusBadge kind="beneficiary" value={detail.status} /></div>
              </div>
              <div>
                <h3 className="font-bold text-sm mb-2">خط زمانی رویدادها</h3>
                {detail.timeline.length === 0 ? (
                  <EmptyState text="هنوز رویدادی ثبت نشده است." />
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {detail.timeline.map((t, i) => (
                      <div key={i} className="flex items-start gap-3 rounded-md border p-2.5 text-sm">
                        <span className="text-xs font-medium bg-muted rounded px-1.5 py-0.5 whitespace-nowrap">
                          {t.kind === "CALL" ? "تماس" : t.kind === "SESSION" ? "جلسه" : t.kind === "FOLLOWUP" ? "پیگیری" : t.kind === "REFERRAL" ? "ارجاع" : "پیامک"}
                        </span>
                        <div className="flex-1 min-w-0">
                          {t.kind === "CALL" && (
                            <div>تماس {(t.data as Record<string, string>).direction === "INBOUND" ? "ورودی" : "خروجی"} از {(t.data as Record<string, string>).phone} — وضعیت: <StatusBadge kind="call" value={(t.data as Record<string, string>).status} /></div>
                          )}
                          {t.kind === "SESSION" && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>جلسه «{(t.data as Record<string, string>).topic}»</span>
                              <StatusBadge kind="session" value={(t.data as Record<string, string>).status} />
                              <button className="text-xs text-emerald-700 underline" onClick={() => { setDetail(null); onViewSession(t.data.id as string); }}>مشاهده جلسه</button>
                            </div>
                          )}
                          {t.kind === "FOLLOWUP" && (
                            <div>پیگیری: {(t.data as Record<string, string>).actionType === "CALL" ? "تماس" : (t.data as Record<string, string>).actionType === "SMS" ? "پیامک" : (t.data as Record<string, string>).actionType === "SESSION" ? "جلسه مجدد" : "سایر"} — <StatusBadge kind="followup" value={(t.data as Record<string, string>).status} /></div>
                          )}
                          {t.kind === "REFERRAL" && (
                            <div>ارجاع با دلیل «{(t.data as Record<string, string>).reason}» — <StatusBadge kind="referral" value={(t.data as Record<string, string>).status} /></div>
                          )}
                          {t.kind === "SMS" && <div>پیامک: {(t.data as Record<string, string>).body?.slice(0, 60)}</div>}
                        </div>
                        <JalaliCell value={t.at} withTime />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
