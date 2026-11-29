"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, TableWrap, EmptyState, JalaliCell } from "@/components/app/common";
import { BeneficiaryPicker, type BeneficiaryRef } from "@/components/app/reference";
import { apiGet, apiSend } from "@/lib/client";
import { SMS_KIND_LABELS, SMS_STATUS_LABELS } from "@/lib/constants";

type Item = {
  id: string; phone: string; body: string; kind: string; status: string; scheduledAt: string | null; sentAt: string | null; error: string | null; createdAt: string;
  beneficiary?: { code: string; firstName: string; lastName: string } | null;
  session?: { topic: string } | null;
};
type Template = { id: string; name: string; body: string; isActive: boolean };

export function SmsView() {
  const [items, setItems] = React.useState<Item[]>([]);
  const [templates, setTemplates] = React.useState<Template[]>([]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [b, setB] = React.useState<BeneficiaryRef | null>(null);
  const [form, setForm] = React.useState({ phone: "", body: "", kind: "CUSTOM", templateId: "" });

  const load = React.useCallback(async () => {
    const data = await apiGet<{ items: Item[]; templates: Template[] }>("/api/sms");
    setItems(data?.items ?? []);
    setTemplates(data?.templates ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    setForm({ ...form, templateId: id, body: t?.body ?? form.body });
  };

  const submit = async () => {
    const res = await apiSend("/api/sms", "POST", {
      phone: form.phone || b?.phone,
      body: form.body,
      kind: form.kind,
      beneficiaryId: b?.id,
    });
    if (res) {
      setFormOpen(false);
      setB(null);
      setForm({ phone: "", body: "", kind: "CUSTOM", templateId: "" });
      load();
    }
  };

  return (
    <div>
      <PageHeader
        title="پیامک و یادآوری"
        description="ارسال یادآوری جلسه، دعوت به نظرسنجی و پیام سفارشی با کنترل تکرار"
        actions={<Button onClick={() => setFormOpen(true)}>ارسال پیامک</Button>}
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>شماره</TableHead>
              <TableHead>مددجو</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>متن</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>تاریخ ارسال</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((m) => (
              <TableRow key={m.id}>
                <TableCell dir="ltr" className="text-left font-mono text-xs">{m.phone}</TableCell>
                <TableCell className="text-xs">{m.beneficiary ? `${m.beneficiary.firstName} ${m.beneficiary.lastName}` : "—"}</TableCell>
                <TableCell className="text-xs">{SMS_KIND_LABELS[m.kind] ?? m.kind}</TableCell>
                <TableCell className="text-xs max-w-64 truncate">{m.body}</TableCell>
                <TableCell><StatusBadge kind="" value={m.status === "SENT" ? "APPROVED" : m.status === "FAILED" ? "REJECTED" : "PENDING"} /></TableCell>
                <TableCell><JalaliCell value={m.sentAt ?? m.scheduledAt ?? m.createdAt} withTime /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>ارسال پیامک</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="مددجو" hint="برای رعایت مجوز ارتباطی، ارسال به مددجوی ثبت‌شده محدود می‌شود.">
              <BeneficiaryPicker value={b} onChange={(v) => { setB(v); if (v) setForm((f) => ({ ...f, phone: v.phone })); }} />
            </Field>
            <Field label="شماره مقصد">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" className="text-left" disabled={!!b} />
            </Field>
            <Field label="نوع پیام">
              <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SMS_KIND_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            {templates.length > 0 && (
              <Field label="قالب آماده">
                <Select value={form.templateId} onValueChange={applyTemplate}>
                  <SelectTrigger><SelectValue placeholder="انتخاب قالب" /></SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field label="متن پیام" required>
              <Textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
              <Button onClick={submit} disabled={!form.body || (!form.phone && !b)}>ارسال</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
