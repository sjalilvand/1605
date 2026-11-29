"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, TableWrap, EmptyState } from "@/components/app/common";
import { BeneficiaryPicker, useReference, useUsers, type BeneficiaryRef } from "@/components/app/reference";
import { apiGet, apiSend } from "@/lib/client";
import { REFERRAL_STATUS_LABELS } from "@/lib/constants";
import { JalaliCell } from "@/components/app/common";

type Item = {
  id: string; reason: string; status: string; result: string | null; createdAt: string;
  beneficiary: { code: string; firstName: string; lastName: string };
  session?: { topic: string } | null;
  fromConsultant?: { fullName: string } | null;
  toConsultant?: { fullName: string } | null;
  toSpecialty?: { name: string } | null;
};

export function ReferralsView() {
  const { consultants, specialties } = useReference();
  const { users } = useUsers();
  const [items, setItems] = React.useState<Item[]>([]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [b, setB] = React.useState<BeneficiaryRef | null>(null);
  const [form, setForm] = React.useState({ fromConsultantId: "", toConsultantId: "", toSpecialtyId: "", reason: "" });
  const [resultOpen, setResultOpen] = React.useState<Item | null>(null);
  const [resultForm, setResultForm] = React.useState({ status: "ACCEPTED", result: "" });

  const load = React.useCallback(async () => {
    const data = await apiGet<Item[]>("/api/referrals");
    setItems(data ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const submit = async () => {
    const res = await apiSend("/api/referrals", "POST", { ...form, beneficiaryId: b?.id });
    if (res) {
      setFormOpen(false);
      setB(null);
      setForm({ fromConsultantId: "", toConsultantId: "", toSpecialtyId: "", reason: "" });
      load();
    }
  };

  const saveResult = async () => {
    if (!resultOpen) return;
    const res = await apiSend(`/api/referrals/${resultOpen.id}`, "PATCH", resultForm);
    if (res) {
      setResultOpen(null);
      load();
    }
  };

  return (
    <div>
      <PageHeader
        title="ارجاع مددجو"
        description="واگذاری پرونده به مشاور یا تخصص دیگر با ثبت دلیل و نتیجه"
        actions={<Button onClick={() => setFormOpen(true)}>ثبت ارجاع جدید</Button>}
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>مددجو</TableHead>
              <TableHead>از مشاور</TableHead>
              <TableHead>مقصد (مشاور / تخصص)</TableHead>
              <TableHead>دلیل</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>نتیجه</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-sm font-medium">{r.beneficiary.firstName} {r.beneficiary.lastName} <span className="text-xs text-muted-foreground font-mono" dir="ltr">({r.beneficiary.code})</span></TableCell>
                <TableCell className="text-xs">{r.fromConsultant?.fullName ?? "—"}</TableCell>
                <TableCell className="text-xs">{r.toConsultant?.fullName ?? r.toSpecialty?.name ?? "—"}</TableCell>
                <TableCell className="text-xs max-w-48 truncate">{r.reason}</TableCell>
                <TableCell><StatusBadge kind="referral" value={r.status} /></TableCell>
                <TableCell className="text-xs max-w-40 truncate">{r.result ?? "—"}</TableCell>
                <TableCell><JalaliCell value={r.createdAt} /></TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => { setResultOpen(r); setResultForm({ status: r.status === "NEW" ? "ACCEPTED" : r.status, result: r.result ?? "" }); }}>ثبت نتیجه</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>ثبت ارجاع جدید</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><Field label="مددجو" required><BeneficiaryPicker value={b} onChange={setB} /></Field></div>
            <Field label="مشاور مبدأ">
              <Select value={form.fromConsultantId} onValueChange={(v) => setForm({ ...form, fromConsultantId: v })}>
                <SelectTrigger><SelectValue placeholder="اختیاری" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {consultants.map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="مشاور مقصد">
              <Select value={form.toConsultantId} onValueChange={(v) => setForm({ ...form, toConsultantId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب مشاور" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {consultants.filter((c) => c.isActive).map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="یا تخصص مقصد" hint="در صورت ارجاع به تخصص مشخص">
              <Select value={form.toSpecialtyId} onValueChange={(v) => setForm({ ...form, toSpecialtyId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب تخصص" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {specialties.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="دلیل ارجاع" required>
                <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} rows={2} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!b || !form.reason || (!form.toConsultantId || form.toConsultantId === "none") && (!form.toSpecialtyId || form.toSpecialtyId === "none")}>ثبت ارجاع</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resultOpen} onOpenChange={(o) => !o && setResultOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>نتیجه ارجاع</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="وضعیت">
              <Select value={resultForm.status} onValueChange={(v) => setResultForm({ ...resultForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REFERRAL_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="نتیجه">
              <Textarea value={resultForm.result} onChange={(e) => setResultForm({ ...resultForm, result: e.target.value })} rows={3} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setResultOpen(null)}>انصراف</Button>
              <Button onClick={saveResult}>ذخیره</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
