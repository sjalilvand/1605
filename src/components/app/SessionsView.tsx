"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, SearchInput, Pagination, TableWrap, EmptyState, JalaliCell, JalaliDatePicker } from "@/components/app/common";
import { BeneficiaryPicker, useReference, type BeneficiaryRef } from "@/components/app/reference";
import { apiGet, apiSend } from "@/lib/client";
import { SESSION_TYPE_LABELS, SESSION_STATUS_LABELS } from "@/lib/constants";

type Item = {
  id: string; type: string; status: string; sessionDate: string; startTime: string; endTime: string;
  topic: string; needsFollowup: boolean; rejectionReason: string | null;
  beneficiary: { id: string; code: string; firstName: string; lastName: string; phone: string; province: string | null };
  consultant: { id: string; fullName: string };
  call: { externalCallId: string | null } | null;
};

export function SessionsView({
  role,
  onOpenDetail,
}: {
  role: string;
  onOpenDetail: (id: string) => void;
}) {
  const { consultants, loaded } = useReference();
  const [items, setItems] = React.useState<Item[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [type, setType] = React.useState("");
  const [consultantId, setConsultantId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [formOpen, setFormOpen] = React.useState(false);
  const [b, setB] = React.useState<BeneficiaryRef | null>(null);
  const [form, setForm] = React.useState({
    consultantId: "", type: "PHONE", topic: "", summary: "", outcome: "", recommendation: "",
    startTime: "10:00", endTime: "10:45", needsFollowup: false, callId: "",
  });
  const [date, setDate] = React.useState<Date | null>(new Date());
  const [reloadKey, setReloadKey] = React.useState(0);

  const load = React.useCallback(async () => {
    setLoading(true);
    const data = await apiGet<{ total: number; items: Item[] }>(
      `/api/sessions?q=${encodeURIComponent(q)}&status=${status}&type=${type}&consultantId=${consultantId}&page=${page}&pageSize=15`
    );
    setItems(data?.items ?? []);
    setTotal(data?.total ?? 0);
    setLoading(false);
  }, [q, status, type, consultantId, page]);

  React.useEffect(() => { load(); }, [load, reloadKey]);

  const submit = async () => {
    if (!b || !date) return;
    const res = await apiSend("/api/sessions", "POST", {
      beneficiaryId: b.id,
      consultantId: form.consultantId,
      type: form.type,
      sessionDate: date.toISOString(),
      startTime: form.startTime,
      endTime: form.endTime,
      topic: form.topic,
      summary: form.summary || null,
      outcome: form.outcome || null,
      recommendation: form.recommendation || null,
      needsFollowup: form.needsFollowup,
      callId: form.callId || null,
    });
    if (res) {
      setFormOpen(false);
      setB(null);
      setForm({ consultantId: "", type: "PHONE", topic: "", summary: "", outcome: "", recommendation: "", startTime: "10:00", endTime: "10:45", needsFollowup: false, callId: "" });
      load();
    }
  };

  const canCreate = ["ADMIN", "CENTER_MANAGER", "RECEPTION", "CONSULTANT"].includes(role);
  const tabStatus = (v: string) => {
    setStatus(v === "queue" ? "PENDING" : v === "all" ? "" : v);
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        title="جلسات مشاوره"
        description="ثبت جلسه تلفنی و حضوری و گردش کار تأیید، رد و اصلاح با تاریخچه کامل"
        actions={canCreate && <Button onClick={() => setFormOpen(true)}>ثبت جلسه جدید</Button>}
      />

      <Tabs value={status === "PENDING" ? "queue" : status === "" ? "all" : status} onValueChange={tabStatus}>
        <TabsList className="mb-3">
          <TabsTrigger value="all">همه جلسات</TabsTrigger>
          <TabsTrigger value="queue">صف بررسی و تأیید</TabsTrigger>
          <TabsTrigger value="APPROVED">تأییدشده</TabsTrigger>
          <TabsTrigger value="REJECTED">ردشده</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap gap-2 mb-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="جستجو با موضوع، نام یا شناسه مددجو..." />
        <Select value={type} onValueChange={(v) => { setType(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="نوع جلسه" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {Object.entries(SESSION_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={consultantId} onValueChange={(v) => { setConsultantId(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="مشاور" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه مشاوران</SelectItem>
            {consultants.map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>مددجو</TableHead>
              <TableHead>مشاور</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>موضوع</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead>ساعت</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((s) => (
              <TableRow key={s.id} className={s.status === "PENDING" ? "bg-amber-50/40" : ""}>
                <TableCell>
                  <div className="font-medium text-sm">{s.beneficiary.firstName} {s.beneficiary.lastName}</div>
                  <div className="text-xs text-muted-foreground font-mono" dir="ltr">{s.beneficiary.phone}</div>
                </TableCell>
                <TableCell className="text-xs">{s.consultant.fullName}</TableCell>
                <TableCell className="text-xs">{SESSION_TYPE_LABELS[s.type] ?? s.type}</TableCell>
                <TableCell className="text-xs max-w-48 truncate">{s.topic}</TableCell>
                <TableCell><JalaliCell value={s.sessionDate} /></TableCell>
                <TableCell className="text-xs font-mono" dir="ltr">{s.startTime}-{s.endTime}</TableCell>
                <TableCell>
                  <StatusBadge kind="session" value={s.status} />
                  {s.rejectionReason && <div className="text-xs text-destructive mt-1 max-w-36 truncate" title={s.rejectionReason}>{s.rejectionReason}</div>}
                </TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => onOpenDetail(s.id)}>مشاهده</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && !loading && <EmptyState />}
      </TableWrap>
      <Pagination page={page} pageSize={15} total={total} onPage={setPage} />

      {/* فرم ثبت جلسه */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>ثبت جلسه مشاوره جدید</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Field label="مددجو" required>
                <BeneficiaryPicker value={b} onChange={setB} />
              </Field>
            </div>
            <Field label="مشاور" required>
              <Select value={form.consultantId} onValueChange={(v) => setForm({ ...form, consultantId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب مشاور" /></SelectTrigger>
                <SelectContent>
                  {consultants.filter((c) => c.isActive).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.fullName} {c.mainSpecialty ? `— ${c.mainSpecialty}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="نوع جلسه" required>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SESSION_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="تاریخ جلسه" required>
              <JalaliDatePicker value={date} onChange={setDate} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="ساعت شروع" required>
                <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
              </Field>
              <Field label="ساعت پایان" required>
                <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="موضوع جلسه" required>
                <Input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="مثلاً مشاوره فردی - مدیریت اضطراب" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="شناسه تماس مرتبط" hint="برای جلسه تلفنی؛ در صورت خالی بودن سامانه آخرین تماس پاسخ‌داده‌شده را پیشنهاد می‌دهد. جلسه حضوری می‌تواند بدون تماس ثبت شود.">
                <Input value={form.callId} onChange={(e) => setForm({ ...form, callId: e.target.value })} dir="ltr" className="text-left" placeholder="شناسه تماس در سامانه (اختیاری)" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="خلاصه حرفه‌ای جلسه">
                <Textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} rows={3} />
              </Field>
            </div>
            <Field label="نتیجه">
              <Textarea value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} rows={2} />
            </Field>
            <Field label="توصیه">
              <Textarea value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} rows={2} />
            </Field>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.needsFollowup} onChange={(e) => setForm({ ...form, needsFollowup: e.target.checked })} />
              این جلسه نیاز به پیگیری دارد (وظیفه پیگیری در بخش پیگیری ایجاد کنید)
            </label>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!b || !form.consultantId || !form.topic}>ثبت و ارجاع به بررسی</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
