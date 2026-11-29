"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, TableWrap, EmptyState, JalaliCell, JalaliDatePicker, MiniStat, faNum } from "@/components/app/common";
import { useReference } from "@/components/app/reference";
import { apiGet, apiSend, exportExcel } from "@/lib/client";
import { SERVICE_TYPE_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatMoney } from "@/lib/jalali";

type Tariff = { id: string; serviceType: string; title: string; amount: number; validFrom: string; validTo: string | null; isActive: boolean };
type FinRecord = {
  id: string; amount: number; status: string; documentNo: string | null; paidAt: string | null; createdAt: string;
  session: { type: string; sessionDate: string; topic: string; consultant?: { fullName: string; personnelCode: string } | null; beneficiary: { code: string; firstName: string; lastName: string } };
  tariff?: { title: string } | null;
};

export function FinanceView() {
  const { consultants } = useReference();
  const [tariffs, setTariffs] = React.useState<Tariff[]>([]);
  const [records, setRecords] = React.useState<FinRecord[]>([]);
  const [summary, setSummary] = React.useState({ totalAmount: 0, paidAmount: 0, unpaidAmount: 0 });
  const [consultantFilter, setConsultantFilter] = React.useState("");
  const [tariffOpen, setTariffOpen] = React.useState(false);
  const [tariffForm, setTariffForm] = React.useState({ serviceType: "PHONE", title: "", amount: "", validFrom: null as Date | null, validTo: null as Date | null });
  const [payOpen, setPayOpen] = React.useState<FinRecord | null>(null);
  const [payForm, setPayForm] = React.useState({ status: "PAID", documentNo: "" });

  const load = React.useCallback(async () => {
    const [t, f] = await Promise.all([
      apiGet<Tariff[]>("/api/tariffs"),
      apiGet<{ items: FinRecord[]; totalAmount: number; paidAmount: number; unpaidAmount: number }>(`/api/financial-records?consultantId=${consultantFilter}`),
    ]);
    setTariffs(t ?? []);
    setRecords(f?.items ?? []);
    setSummary({ totalAmount: f?.totalAmount ?? 0, paidAmount: f?.paidAmount ?? 0, unpaidAmount: f?.unpaidAmount ?? 0 });
  }, [consultantFilter]);

  React.useEffect(() => { load(); }, [load]);

  const saveTariff = async () => {
    const res = await apiSend("/api/tariffs", "POST", {
      ...tariffForm,
      amount: parseInt(tariffForm.amount, 10) || 0,
      validFrom: tariffForm.validFrom?.toISOString(),
      validTo: tariffForm.validTo?.toISOString() ?? null,
    });
    if (res) {
      setTariffOpen(false);
      load();
    }
  };

  const savePay = async () => {
    if (!payOpen) return;
    const res = await apiSend(`/api/financial-records/${payOpen.id}`, "PATCH", payForm);
    if (res) {
      setPayOpen(null);
      load();
    }
  };

  return (
    <div>
      <PageHeader
        title="مدیریت مالی"
        description="تعرفه خدمات با تاریخ اعتبار و محاسبه هزینه فقط برای جلسات تأییدشده"
        actions={<Button onClick={() => setTariffOpen(true)}>تعریف تعرفه جدید</Button>}
      />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <MiniStat label="مجموع هزینه خدمات" value={faNum(summary.totalAmount)} hint="ریال" />
        <MiniStat label="پرداخت‌شده" value={faNum(summary.paidAmount)} hint="ریال" tone="good" />
        <MiniStat label="پرداخت‌نشده" value={faNum(summary.unpaidAmount)} hint="ریال" tone="warn" />
      </div>

      <div className="mb-3">
        <Select value={consultantFilter} onValueChange={setConsultantFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="فیلتر مشاور" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه مشاوران</SelectItem>
            {consultants.map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="records">
        <TabsList className="mb-3">
          <TabsTrigger value="records">سوابق مالی جلسات</TabsTrigger>
          <TabsTrigger value="tariffs">تعرفه‌ها</TabsTrigger>
        </TabsList>

        <TabsContent value="records">
          <div className="flex justify-end mb-2">
            <Button variant="outline" size="sm" onClick={() => exportExcel("financial-records", "مالی", ["مددجو", "مشاور", "نوع خدمت", "تعرفه", "مبلغ", "وضعیت", "سند"], records.map((r) => ({ a: r.session.beneficiary.firstName + " " + r.session.beneficiary.lastName, b: r.session.consultant?.fullName, c: SERVICE_TYPE_LABELS[r.session.type] ?? r.session.type, d: r.tariff?.title, e: r.amount, f: PAYMENT_STATUS_LABELS[r.status], g: r.documentNo })))}>خروجی اکسل</Button>
          </div>
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>مددجو</TableHead>
                  <TableHead>مشاور</TableHead>
                  <TableHead>نوع خدمت</TableHead>
                  <TableHead>تعرفه</TableHead>
                  <TableHead>مبلغ</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead>شماره سند</TableHead>
                  <TableHead>تاریخ پرداخت</TableHead>
                  <TableHead className="text-left">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm">{r.session.beneficiary.firstName} {r.session.beneficiary.lastName}</TableCell>
                    <TableCell className="text-xs">{r.session.consultant?.fullName ?? "—"}</TableCell>
                    <TableCell className="text-xs">{SERVICE_TYPE_LABELS[r.session.type] ?? r.session.type}</TableCell>
                    <TableCell className="text-xs">{r.tariff?.title ?? "—"}</TableCell>
                    <TableCell className="text-xs">{formatMoney(r.amount)}</TableCell>
                    <TableCell><StatusBadge kind="payment" value={r.status} /></TableCell>
                    <TableCell className="text-xs font-mono" dir="ltr">{r.documentNo ?? "—"}</TableCell>
                    <TableCell><JalaliCell value={r.paidAt} /></TableCell>
                    <TableCell className="text-left">
                      <Button variant="outline" size="sm" onClick={() => { setPayOpen(r); setPayForm({ status: r.status, documentNo: r.documentNo ?? "" }); }}>ثبت پرداخت</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {records.length === 0 && <EmptyState text="هنوز سابقه مالی ثبت نشده است؛ سوابق پس از تأیید جلسات طبق تعرفه ایجاد می‌شوند." />}
          </TableWrap>
        </TabsContent>

        <TabsContent value="tariffs">
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>عنوان</TableHead>
                  <TableHead>نوع خدمت</TableHead>
                  <TableHead>مبلغ</TableHead>
                  <TableHead>اعتبار از</TableHead>
                  <TableHead>اعتبار تا</TableHead>
                  <TableHead>فعال</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tariffs.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.title}</TableCell>
                    <TableCell className="text-xs">{SERVICE_TYPE_LABELS[t.serviceType] ?? t.serviceType}</TableCell>
                    <TableCell className="text-xs">{formatMoney(t.amount)}</TableCell>
                    <TableCell><JalaliCell value={t.validFrom} /></TableCell>
                    <TableCell><JalaliCell value={t.validTo} /></TableCell>
                    <TableCell>{t.isActive ? "فعال" : "غیرفعال"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {tariffs.length === 0 && <EmptyState />}
          </TableWrap>
        </TabsContent>
      </Tabs>

      <Dialog open={tariffOpen} onOpenChange={setTariffOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>تعریف تعرفه جدید</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="عنوان" required><Input value={tariffForm.title} onChange={(e) => setTariffForm({ ...tariffForm, title: e.target.value })} /></Field>
            <Field label="نوع خدمت" required>
              <Select value={tariffForm.serviceType} onValueChange={(v) => setTariffForm({ ...tariffForm, serviceType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SERVICE_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="مبلغ (ریال)" required><Input value={tariffForm.amount} onChange={(e) => setTariffForm({ ...tariffForm, amount: e.target.value })} dir="ltr" className="text-left" /></Field>
            <Field label="اعتبار از" required><JalaliDatePicker value={tariffForm.validFrom} onChange={(d) => setTariffForm({ ...tariffForm, validFrom: d })} /></Field>
            <Field label="اعتبار تا"><JalaliDatePicker value={tariffForm.validTo} onChange={(d) => setTariffForm({ ...tariffForm, validTo: d })} /></Field>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setTariffOpen(false)}>انصراف</Button>
            <Button onClick={saveTariff} disabled={!tariffForm.title || !tariffForm.amount || !tariffForm.validFrom}>ثبت تعرفه</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payOpen} onOpenChange={(o) => !o && setPayOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>ثبت وضعیت پرداخت</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="وضعیت">
              <Select value={payForm.status} onValueChange={(v) => setPayForm({ ...payForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="شماره سند"><Input value={payForm.documentNo} onChange={(e) => setPayForm({ ...payForm, documentNo: e.target.value })} dir="ltr" className="text-left" /></Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPayOpen(null)}>انصراف</Button>
              <Button onClick={savePay}>ذخیره</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
