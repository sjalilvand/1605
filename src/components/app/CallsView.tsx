"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, SearchInput, Pagination, TableWrap, EmptyState, JalaliCell, JalaliDatePicker } from "@/components/app/common";
import { BeneficiaryPicker, useReference, type BeneficiaryRef, type ConsultantRef } from "@/components/app/reference";
import { apiGet, apiSend, apiUpload } from "@/lib/client";
import { CALL_DIRECTION_LABELS, CALL_STATUS_LABELS } from "@/lib/constants";

type Item = {
  id: string; phone: string; direction: string; status: string; externalCallId: string | null;
  startedAt: string; endedAt: string | null; durationSec: number | null; waitSec: number | null;
  result: string | null; recordingUrl: string | null; importedBatch: string | null;
  source: { name: string } | null;
  consultant: { id: string; fullName: string } | null;
  beneficiary: { id: string; code: string; firstName: string; lastName: string } | null;
};

const EMPTY = { phone: "", direction: "INBOUND", status: "ANSWERED", sourceId: "", consultantId: "", externalCallId: "", waitSec: "", durationSec: "", result: "", recordingUrl: "" };

export function CallsView() {
  const { consultants, sources, loaded } = useReference();
  const [items, setItems] = React.useState<Item[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [direction, setDirection] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [sourceId, setSourceId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [formOpen, setFormOpen] = React.useState(false);
  const [form, setForm] = React.useState({ ...EMPTY });
  const [startDate, setStartDate] = React.useState<Date | null>(new Date());
  const [startClock, setStartClock] = React.useState("09:00");
  const [editId, setEditId] = React.useState<string | null>(null);
  const [linkB, setLinkB] = React.useState<BeneficiaryRef | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [dryResult, setDryResult] = React.useState<{ total: number; valid: number; errors: string[] } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const data = await apiGet<{ total: number; items: Item[] }>(
      `/api/calls?q=${encodeURIComponent(q)}&direction=${direction}&status=${status}&sourceId=${sourceId}&page=${page}&pageSize=15`
    );
    setItems(data?.items ?? []);
    setTotal(data?.total ?? 0);
    setLoading(false);
  }, [q, direction, status, sourceId, page]);

  React.useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setEditId(null);
    setForm({ ...EMPTY, sourceId: sources[0]?.id ?? "" });
    setStartDate(new Date());
    setStartClock("09:00");
    setLinkB(null);
    setFormOpen(true);
  };

  const openEdit = (c: Item) => {
    setEditId(c.id);
    setForm({
      phone: c.phone, direction: c.direction, status: c.status,
      sourceId: "", consultantId: c.consultant?.id ?? "", externalCallId: c.externalCallId ?? "",
      waitSec: c.waitSec?.toString() ?? "", durationSec: c.durationSec?.toString() ?? "",
      result: c.result ?? "", recordingUrl: c.recordingUrl ?? "",
    });
    setStartDate(new Date(c.startedAt));
    setLinkB(c.beneficiary ? { id: c.beneficiary.id, code: c.beneficiary.code, firstName: c.beneficiary.firstName, lastName: c.beneficiary.lastName, phone: c.phone, status: "OPEN" } : null);
    setFormOpen(true);
  };

  const submit = async () => {
    const started = startDate ?? new Date();
    started.setHours(parseInt(startClock.split(":")[0] ?? "9", 10), parseInt(startClock.split(":")[1] ?? "0", 10), 0, 0);
    if (editId) {
      const res = await apiSend(`/api/calls/${editId}`, "PATCH", {
        status: form.status, result: form.result, recordingUrl: form.recordingUrl,
        consultantId: form.consultantId || null, beneficiaryId: linkB?.id ?? null,
      });
      if (res) setFormOpen(false);
    } else {
      const res = await apiSend("/api/calls", "POST", {
        ...form,
        beneficiaryId: linkB?.id ?? null,
        startedAt: started.toISOString(),
        waitSec: form.waitSec || undefined,
        durationSec: form.durationSec || undefined,
      });
      if (res) setFormOpen(false);
    }
    load();
  };

  // ورود فایل تماس (CSV/Excel)
  const handleImport = async (file: File, dry: boolean) => {
    const fd = new FormData();
    fd.append("file", file);
    if (dry) fd.append("dryRun", "1");
    const res = await apiUpload<{ total: number; valid: number; errors: string[]; imported?: number }>("/api/calls/import", fd);
    if (res) {
      if (dry) setDryResult(res);
      else {
        setImportOpen(false);
        setDryResult(null);
        load();
      }
    }
  };

  return (
    <div>
      <PageHeader
        title="مدیریت تماس‌ها"
        description="ثبت تماس‌های ورودی و خروجی، وضعیت، مدت و اتصال به پرونده مددجو"
        actions={
          <>
            <Button variant="outline" onClick={() => { setDryResult(null); setImportOpen(true); }}>ورود از فایل</Button>
            <Button onClick={openNew}>ثبت تماس</Button>
          </>
        }
      />
      <div className="flex flex-wrap gap-2 mb-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="جستجوی شماره، شناسه تماس یا نتیجه..." />
        <Select value={direction} onValueChange={(v) => { setDirection(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="جهت" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {Object.entries(CALL_DIRECTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="وضعیت" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {Object.entries(CALL_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sourceId} onValueChange={(v) => { setSourceId(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="مبدأ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه مبدأها</SelectItem>
            {sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>شماره</TableHead>
              <TableHead>جهت</TableHead>
              <TableHead>مبدأ</TableHead>
              <TableHead>شناسه تماس</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>مددجو متصل</TableHead>
              <TableHead>مشاور</TableHead>
              <TableHead>زمان شروع</TableHead>
              <TableHead>مدت / انتظار</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((c) => (
              <TableRow key={c.id}>
                <TableCell dir="ltr" className="text-left font-mono text-xs">{c.phone}</TableCell>
                <TableCell><StatusBadge kind="" value={c.direction} /></TableCell>
                <TableCell className="text-xs">{c.source?.name ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs">{c.externalCallId ?? "—"}</TableCell>
                <TableCell><StatusBadge kind="call" value={c.status} /></TableCell>
                <TableCell className="text-xs">{c.beneficiary ? `${c.beneficiary.firstName} ${c.beneficiary.lastName}` : <span className="text-muted-foreground">متصل نشده</span>}</TableCell>
                <TableCell className="text-xs">{c.consultant?.fullName ?? "—"}</TableCell>
                <TableCell><JalaliCell value={c.startedAt} withTime /></TableCell>
                <TableCell className="text-xs">{c.durationSec ? `${Math.floor(c.durationSec / 60)}:${String(c.durationSec % 60).padStart(2, "0")}` : "—"}</TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => openEdit(c)}>ویرایش</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && !loading && <EmptyState />}
      </TableWrap>
      <Pagination page={page} pageSize={15} total={total} onPage={setPage} />

      {/* فرم ثبت/ویرایش تماس */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? "ویرایش تماس" : "ثبت تماس جدید"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="شماره تماس‌گیرنده" required>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} disabled={!!editId} dir="ltr" className="text-left" />
            </Field>
            <Field label="شناسه تماس (سامانه مبدأ)">
              <Input value={form.externalCallId} onChange={(e) => setForm({ ...form, externalCallId: e.target.value })} disabled={!!editId} dir="ltr" className="text-left" />
            </Field>
            <Field label="جهت">
              <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v })} disabled={!!editId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CALL_DIRECTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="وضعیت">
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CALL_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="سامانه مبدأ">
              <Select value={form.sourceId} onValueChange={(v) => setForm({ ...form, sourceId: v })} disabled={!!editId}>
                <SelectTrigger><SelectValue placeholder="انتخاب مبدأ" /></SelectTrigger>
                <SelectContent>
                  {sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="مشاور پاسخ‌دهنده">
              <Select value={form.consultantId} onValueChange={(v) => setForm({ ...form, consultantId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب مشاور" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {consultants.filter((c) => c.isActive).map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            {!editId && (
              <>
                <Field label="تاریخ و ساعت شروع" required>
                  <div className="flex gap-2">
                    <JalaliDatePicker value={startDate} onChange={setStartDate} />
                    <Input type="time" value={startClock} onChange={(e) => setStartClock(e.target.value)} className="w-28" />
                  </div>
                </Field>
                <Field label="مدت انتظار (ثانیه)">
                  <Input value={form.waitSec} onChange={(e) => setForm({ ...form, waitSec: e.target.value })} dir="ltr" className="text-left" />
                </Field>
                <Field label="مدت مکالمه (ثانیه)">
                  <Input value={form.durationSec} onChange={(e) => setForm({ ...form, durationSec: e.target.value })} dir="ltr" className="text-left" />
                </Field>
              </>
            )}
            <div className={editId ? "" : "sm:col-span-2"}>
              <Field label="اتصال به پرونده مددجو" hint="در صورت خالی بودن، اتصال خودکار بر اساس شماره انجام می‌شود.">
                <BeneficiaryPicker value={linkB} onChange={setLinkB} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="نتیجه تماس">
                <Textarea value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} rows={2} />
              </Field>
            </div>
            {editId && (
              <div className="sm:col-span-2">
                <Field label="آدرس فایل ضبط‌شده" hint="فقط با مجوز و زیرساخت ضبط مکالمه در دسترس قرار می‌گیرد.">
                  <Input value={form.recordingUrl} onChange={(e) => setForm({ ...form, recordingUrl: e.target.value })} dir="ltr" className="text-left" />
                </Field>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!editId && !form.phone}>{editId ? "ذخیره" : "ثبت تماس"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ورود فایل */}
      <Dialog open={importOpen} onOpenChange={(o) => { setImportOpen(o); if (!o) setDryResult(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>ورود تماس‌ها از فایل استاندارد</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground leading-6">
            فایل CSV یا Excel با ستون‌های زیر را بارگذاری کنید (ترتیب ستون‌ها مهم نیست):
            <br />
            <span dir="ltr" className="font-mono text-xs">ExternalCallId | Phone | Direction | Source | StartedAt | EndedAt | DurationSec | WaitSec | Status | Result</span>
            <br />
            ستون‌های فارسی مثل «شناسه تماس، شماره، جهت، مبدأ، زمان شروع، وضعیت، مدت مکالمه» نیز پذیرفته می‌شود. تا فراهم‌شدن API سامانه‌های ۱۶۵ و نواتل، این مسیر ورود داده است.
          </p>
          <Input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImport(f, true); }} />
          {dryResult && (
            <div className="rounded-md border p-3 text-sm space-y-1">
              <div>مجموع سطرها: <b>{dryResult.total}</b> — سطرهای معتبر: <b className="text-emerald-700">{dryResult.valid}</b></div>
              {dryResult.errors.length > 0 && (
                <div className="text-xs text-destructive max-h-32 overflow-y-auto">
                  {dryResult.errors.map((e, i) => <div key={i}>{e}</div>)}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" onClick={() => {
                  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
                  if (input?.files?.[0]) handleImport(input.files[0], false);
                }} disabled={dryResult.valid === 0}>تأیید و ثبت {dryResult.valid} تماس</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
