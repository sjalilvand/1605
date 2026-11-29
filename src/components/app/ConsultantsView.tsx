"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, SearchInput, TableWrap, EmptyState, faNum } from "@/components/app/common";
import { useReference, type ConsultantRef } from "@/components/app/reference";
import { apiGet, apiSend } from "@/lib/client";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/constants";

const EMPTY = { fullName: "", personnelCode: "", education: "", major: "", employmentType: "FULL_TIME", location: "", capacity: "5", notes: "", specialtyIds: [] as string[] };

export function ConsultantsView() {
  const { consultants, specialties, reload } = useReference();
  const [q, setQ] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY });

  const filtered = consultants.filter(
    (c) => !q || c.fullName.includes(q) || c.personnelCode.includes(q) || (c.mainSpecialty ?? "").includes(q)
  );

  const openNew = () => { setEditId(null); setForm({ ...EMPTY }); setFormOpen(true); };
  const openEdit = (c: ConsultantRef) => {
    setEditId(c.id);
    setForm({
      fullName: c.fullName, personnelCode: c.personnelCode, education: "", major: "",
      employmentType: "FULL_TIME", location: "", capacity: String(c.capacity), notes: "",
      specialtyIds: [],
    });
    // پر کردن جزئیات از رکورد کامل
    apiGet<Record<string, unknown>>(`/api/consultants/${c.id}`).then((d) => {
      if (d) {
        setForm({
          fullName: String(d.fullName ?? c.fullName),
          personnelCode: String(d.personnelCode ?? c.personnelCode),
          education: String(d.education ?? ""),
          major: String(d.major ?? ""),
          employmentType: String(d.employmentType ?? "FULL_TIME"),
          location: String(d.location ?? ""),
          capacity: String(d.capacity ?? 5),
          notes: String(d.notes ?? ""),
          specialtyIds: (d.specialties as { specialty: { id: string } }[] | undefined)?.map((s) => s.specialty.id) ?? [],
        });
      }
    });
    setFormOpen(true);
  };

  const submit = async () => {
    const payload = { ...form, capacity: parseInt(form.capacity, 10) || 5 };
    const res = editId
      ? await apiSend(`/api/consultants/${editId}`, "PATCH", payload)
      : await apiSend("/api/consultants", "POST", payload);
    if (res) {
      setFormOpen(false);
      reload();
    }
  };

  const toggleActive = async (c: ConsultantRef, active: boolean) => {
    await apiSend(`/api/consultants/${c.id}`, "PATCH", { isActive: active });
    reload();
  };

  const toggleOnline = async (c: ConsultantRef, online: boolean) => {
    await apiSend(`/api/consultants/${c.id}`, "PATCH", { isOnline: online });
    reload();
  };

  return (
    <div>
      <PageHeader
        title="مدیریت مشاوران"
        description="پروفایل، تخصص‌ها، ظرفیت پذیرش و وضعیت آنلاین/آماده‌به‌کار"
        actions={<Button onClick={openNew}>ثبت مشاور جدید</Button>}
      />
      <div className="mb-3"><SearchInput value={q} onChange={setQ} placeholder="جستجو با نام، کد پرسنلی یا تخصص..." /></div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام</TableHead>
              <TableHead>کد پرسنلی</TableHead>
              <TableHead>تخصص اصلی</TableHead>
              <TableHead>تخصص‌ها</TableHead>
              <TableHead>ظرفیت</TableHead>
              <TableHead>امتیاز ارزیابی</TableHead>
              <TableHead>آماده‌به‌کار</TableHead>
              <TableHead>فعال</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.fullName}</TableCell>
                <TableCell className="font-mono text-xs">{c.personnelCode}</TableCell>
                <TableCell className="text-xs">{c.mainSpecialty ?? "—"}</TableCell>
                <TableCell className="text-xs">{c.specialtyNames?.join("، ") || "—"}</TableCell>
                <TableCell className="text-xs">{faNum(c.capacity)} نفر</TableCell>
                <TableCell className="text-xs">{c.rating ? faNum(Math.round(c.rating * 10) / 10) : "—"}</TableCell>
                <TableCell><Switch checked={c.isOnline} onCheckedChange={(v) => toggleOnline(c, v)} /></TableCell>
                <TableCell className="flex items-center gap-2">
                  <Switch checked={c.isActive} onCheckedChange={(v) => toggleActive(c, v)} />
                  <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>ویرایش</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {filtered.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? "ویرایش مشاور" : "ثبت مشاور جدید"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="نام و نام خانوادگی" required>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Field>
            <Field label="کد پرسنلی" required>
              <Input value={form.personnelCode} onChange={(e) => setForm({ ...form, personnelCode: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="تحصیلات">
              <Input value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="کارشناسی ارشد روان‌شناسی" />
            </Field>
            <Field label="رشته">
              <Input value={form.major} onChange={(e) => setForm({ ...form, major: e.target.value })} />
            </Field>
            <Field label="نوع همکاری">
              <Select value={form.employmentType} onValueChange={(v) => setForm({ ...form, employmentType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="محل خدمت">
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </Field>
            <Field label="ظرفیت پذیرش (نفر)">
              <Input value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="حوزه‌های مجاز (تخصص‌ها)" hint="اولین تخصص انتخابی به‌عنوان تخصص اصلی ثبت می‌شود.">
              <div className="flex flex-wrap gap-2 border rounded-md p-2 max-h-28 overflow-y-auto">
                {specialties.map((s) => (
                  <label key={s.id} className="flex items-center gap-1 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.specialtyIds.includes(s.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          specialtyIds: e.target.checked ? [...form.specialtyIds, s.id] : form.specialtyIds.filter((x) => x !== s.id),
                        })
                      }
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </Field>
            <div className="sm:col-span-2">
              <Field label="یادداشت">
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!form.fullName || !form.personnelCode}>{editId ? "ذخیره" : "ثبت مشاور"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
