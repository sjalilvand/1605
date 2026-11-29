"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState, faNum } from "@/components/app/common";
import { useReference } from "@/components/app/reference";
import { apiSend, apiGet } from "@/lib/client";
import { WEEKDAY_LABELS } from "@/lib/constants";

type Shift = { id: string; name: string; startTime: string; endTime: string; days: number[]; capacity: number; isActive: boolean; schedules: { id: string; consultant: { fullName: string }; isOff: boolean; isFloating: boolean }[] };
type Schedule = { id: string; consultantId: string; shiftId: string; date: string | null; isFloating: boolean; isOff: boolean; note: string | null; consultant: { fullName: string }; shift: { name: string }; replacement?: { fullName: string } | null };

export function ShiftsView() {
  const { consultants, shifts: _ignored, reload } = useReference();
  const [shifts, setShifts] = React.useState<Shift[]>([]);
  const [schedules, setSchedules] = React.useState<Schedule[]>([]);
  const [shiftForm, setShiftForm] = React.useState({ name: "", startTime: "08:00", endTime: "14:00", capacity: "10", days: [0, 1, 2, 3, 4] as number[] });
  const [editShift, setEditShift] = React.useState<Shift | null>(null);
  const [shiftDialogOpen, setShiftDialogOpen] = React.useState(false);
  const [schedOpen, setSchedOpen] = React.useState(false);
  const [schedForm, setSchedForm] = React.useState({ consultantId: "", shiftId: "", date: "", isFloating: false, isOff: false, note: "" });

  const load = React.useCallback(async () => {
    const [sh, sc] = await Promise.all([apiGet<Shift[]>("/api/shifts"), apiGet<Schedule[]>("/api/schedules")]);
    setShifts(sh ?? []);
    setSchedules(sc ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const saveShift = async () => {
    const res = editShift
      ? await apiSend(`/api/shifts/${editShift.id}`, "PATCH", { name: shiftForm.name, startTime: shiftForm.startTime, endTime: shiftForm.endTime, capacity: parseInt(shiftForm.capacity, 10), days: shiftForm.days })
      : await apiSend("/api/shifts", "POST", { name: shiftForm.name, startTime: shiftForm.startTime, endTime: shiftForm.endTime, capacity: parseInt(shiftForm.capacity, 10), days: shiftForm.days });
    if (res) {
      setEditShift(null);
      setShiftDialogOpen(false);
      setShiftForm({ name: "", startTime: "08:00", endTime: "14:00", capacity: "10", days: [0, 1, 2, 3, 4] });
      load();
      reload();
    }
  };

  const saveSchedule = async () => {
    const res = await apiSend("/api/schedules", "POST", {
      ...schedForm,
      date: schedForm.date || null,
    });
    if (res) {
      setSchedOpen(false);
      setSchedForm({ consultantId: "", shiftId: "", date: "", isFloating: false, isOff: false, note: "" });
      load();
    }
  };

  const removeSchedule = async (id: string) => {
    await apiSend(`/api/schedules/${id}`, "DELETE");
    load();
  };

  const toggleShift = async (s: Shift, active: boolean) => {
    await apiSend(`/api/shifts/${s.id}`, "PATCH", { isActive: active });
    load();
  };

  return (
    <div>
      <PageHeader
        title="مدیریت شیفت‌ها و برنامه کاری"
        description="ساعات کاری از این پنل تنظیم می‌شود و در کد نرم‌افزار ثابت نیست"
        actions={
          <>
            <Button variant="outline" onClick={() => { setSchedForm({ consultantId: "", shiftId: shifts[0]?.id ?? "", date: "", isFloating: false, isOff: false, note: "" }); setSchedOpen(true); }}>افزودن برنامه مشاور</Button>
            <Button onClick={() => { setEditShift(null); setShiftForm({ name: "", startTime: "08:00", endTime: "14:00", capacity: "10", days: [0, 1, 2, 3, 4] }); setShiftDialogOpen(true); }}>تعریف شیفت جدید</Button>
          </>
        }
      />

      <Tabs defaultValue="shifts">
        <TabsList>
          <TabsTrigger value="shifts">شیفت‌ها</TabsTrigger>
          <TabsTrigger value="schedules">برنامه کاری مشاوران</TabsTrigger>
        </TabsList>

        <TabsContent value="shifts">
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام شیفت</TableHead>
                  <TableHead>ساعات</TableHead>
                  <TableHead>روزهای کاری</TableHead>
                  <TableHead>ظرفیت پاسخگویی</TableHead>
                  <TableHead>مشاوران برنامه‌دار</TableHead>
                  <TableHead>فعال</TableHead>
                  <TableHead className="text-left">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shifts.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell dir="ltr" className="text-left text-xs font-mono">{s.startTime} - {s.endTime}</TableCell>
                    <TableCell className="text-xs">{s.days.map((d) => WEEKDAY_LABELS[d]).join("، ")}</TableCell>
                    <TableCell>{faNum(s.capacity)}</TableCell>
                    <TableCell className="text-xs">{s.schedules?.map((sc) => sc.consultant.fullName).join("، ") || "—"}</TableCell>
                    <TableCell><Switch checked={s.isActive} onCheckedChange={(v) => toggleShift(s, v)} /></TableCell>
                    <TableCell className="text-left">
                      <Button variant="ghost" size="sm" onClick={() => {
                        setEditShift(s);
                        setShiftForm({ name: s.name, startTime: s.startTime, endTime: s.endTime, capacity: String(s.capacity), days: s.days });
                        setShiftDialogOpen(true);
                      }}>ویرایش</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {shifts.length === 0 && <EmptyState text="هنوز شیفتی تعریف نشده است." />}
          </TableWrap>
        </TabsContent>

        <TabsContent value="schedules">
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>مشاور</TableHead>
                  <TableHead>شیفت</TableHead>
                  <TableHead>تاریخ مشخص</TableHead>
                  <TableHead>شناور</TableHead>
                  <TableHead>مرخصی/غیبت</TableHead>
                  <TableHead>یادداشت</TableHead>
                  <TableHead className="text-left">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.consultant.fullName}</TableCell>
                    <TableCell className="text-xs">{s.shift.name}</TableCell>
                    <TableCell className="text-xs font-mono" dir="ltr">{s.date ?? "هفتگی"}</TableCell>
                    <TableCell>{s.isFloating ? "بله" : "—"}</TableCell>
                    <TableCell>{s.isOff ? <span className="text-destructive">مرخصی</span> : "—"}</TableCell>
                    <TableCell className="text-xs">{s.note ?? "—"}</TableCell>
                    <TableCell className="text-left">
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeSchedule(s.id)}>حذف</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {schedules.length === 0 && <EmptyState text="برنامه کاری ثبت نشده است." />}
          </TableWrap>
        </TabsContent>
      </Tabs>

      {/* فرم شیفت */}
      <Dialog open={shiftDialogOpen} onOpenChange={(o) => { setShiftDialogOpen(o); if (!o) setEditShift(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editShift ? "ویرایش شیفت" : "تعریف شیفت جدید"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="نام شیفت" required>
              <Input value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} />
            </Field>
            <Field label="ظرفیت پاسخگویی">
              <Input value={shiftForm.capacity} onChange={(e) => setShiftForm({ ...shiftForm, capacity: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="ساعت شروع" required>
              <Input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} />
            </Field>
            <Field label="ساعت پایان" required>
              <Input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="روزهای کاری">
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_LABELS.map((d, i) => (
                    <label key={i} className="flex items-center gap-1 text-xs border rounded px-2 py-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shiftForm.days.includes(i)}
                        onChange={(e) =>
                          setShiftForm({
                            ...shiftForm,
                            days: e.target.checked ? [...shiftForm.days, i] : shiftForm.days.filter((x) => x !== i),
                          })
                        }
                      />
                      {d}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setShiftDialogOpen(false)}>انصراف</Button>
            <Button onClick={saveShift} disabled={!shiftForm.name}>ذخیره</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* فرم برنامه کاری */}
      <Dialog open={schedOpen} onOpenChange={setSchedOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>برنامه کاری مشاور</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="مشاور" required>
              <Select value={schedForm.consultantId} onValueChange={(v) => setSchedForm({ ...schedForm, consultantId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب مشاور" /></SelectTrigger>
                <SelectContent>
                  {consultants.filter((c) => c.isActive).map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="شیفت" required>
              <Select value={schedForm.shiftId} onValueChange={(v) => setSchedForm({ ...schedForm, shiftId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب شیفت" /></SelectTrigger>
                <SelectContent>
                  {shifts.filter((s) => s.isActive).map((s) => <SelectItem key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="تاریخ مشخص (اختیاری)" hint="خالی بگذارید تا به‌صورت برنامه هفتگی ثابت ثبت شود.">
              <Input type="date" value={schedForm.date} onChange={(e) => setSchedForm({ ...schedForm, date: e.target.value })} dir="ltr" />
            </Field>
            <div className="flex items-end gap-4 pb-1">
              <label className="flex items-center gap-2 text-sm"><Switch checked={schedForm.isFloating} onCheckedChange={(v) => setSchedForm({ ...schedForm, isFloating: v })} /> شیفت شناور</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={schedForm.isOff} onCheckedChange={(v) => setSchedForm({ ...schedForm, isOff: v })} /> مرخصی/غیبت</label>
            </div>
            <div className="sm:col-span-2">
              <Field label="یادداشت">
                <Input value={schedForm.note} onChange={(e) => setSchedForm({ ...schedForm, note: e.target.value })} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setSchedOpen(false)}>انصراف</Button>
            <Button onClick={saveSchedule} disabled={!schedForm.consultantId || !schedForm.shiftId}>ثبت برنامه</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
