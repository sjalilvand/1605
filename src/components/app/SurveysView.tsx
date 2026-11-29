"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, StatusBadge, TableWrap, EmptyState, JalaliCell } from "@/components/app/common";
import { useReference, type ConsultantRef } from "@/components/app/reference";
import { apiGet, apiSend, exportExcel } from "@/lib/client";
import { SESSION_TYPE_LABELS } from "@/lib/constants";

type SessionLite = { id: string; topic: string; type: string; sessionDate: string; status: string; beneficiary: { firstName: string; lastName: string; code: string }; consultant: { fullName: string } };
type Item = {
  id: string; score: number; channel: string; comment: string | null; createdAt: string;
  session: { topic: string; type: string; sessionDate: string; consultant: { fullName: string }; beneficiary: { firstName: string; lastName: string; province: string | null } };
  expert?: { fullName: string } | null;
};

export function SurveysView({ role }: { role: string }) {
  const { consultants } = useReference();
  const [items, setItems] = React.useState<Item[]>([]);
  const [consultantFilter, setConsultantFilter] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [sessions, setSessions] = React.useState<SessionLite[]>([]);
  const [form, setForm] = React.useState({ sessionId: "", channel: "PHONE", score: "5", comment: "" });
  const [commentOpen, setCommentOpen] = React.useState<Item | null>(null);
  const [consultantComment, setConsultantComment] = React.useState("");

  const load = React.useCallback(async () => {
    const data = await apiGet<Item[]>(`/api/surveys?consultantId=${consultantFilter}`);
    setItems(data ?? []);
  }, [consultantFilter]);

  React.useEffect(() => { load(); }, [load]);

  const openNew = async () => {
    const data = await apiGet<{ items: SessionLite[] }>("/api/sessions?status=APPROVED&pageSize=100");
    setSessions(data?.items ?? []);
    setForm({ sessionId: "", channel: "PHONE", score: "5", comment: "" });
    setFormOpen(true);
  };

  const submit = async () => {
    const res = await apiSend("/api/surveys", "POST", { ...form, score: parseInt(form.score, 10) });
    if (res) {
      setFormOpen(false);
      load();
    }
  };

  const avg = items.length ? items.reduce((s, i) => s + i.score, 0) / items.length : 0;

  return (
    <div>
      <PageHeader
        title="نظرسنجی مددجویان"
        description="سنجش رضایت متصل به جلسه مشخص با کنترل ثبت تکراری"
        actions={
          <>
            <Button variant="outline" onClick={() => exportExcel("surveys", "نظرسنجی", ["مددجو", "مشاور", "موضوع", "کانال", "امتیاز", "تاریخ"], items.map((i) => ({ a: i.session.beneficiary.firstName + " " + i.session.beneficiary.lastName, b: i.session.consultant?.fullName, c: i.session.topic, d: i.channel, e: i.score, f: i.createdAt })))}>خروجی اکسل</Button>
            <Button onClick={openNew}>ثبت نظرسنجی</Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-3 mb-3 text-sm">
        <span>میانگین امتیاز: <b>{avg ? avg.toFixed(2) : "—"}</b> از ۵ — تعداد: {items.length.toLocaleString("fa-IR")}</span>
        <Select value={consultantFilter} onValueChange={setConsultantFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="فیلتر مشاور" /></SelectTrigger>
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
              <TableHead>موضوع جلسه</TableHead>
              <TableHead>کانال</TableHead>
              <TableHead>امتیاز</TableHead>
              <TableHead>کارشناس</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-sm">{s.session.beneficiary.firstName} {s.session.beneficiary.lastName}</TableCell>
                <TableCell className="text-xs">{s.session.consultant?.fullName}</TableCell>
                <TableCell className="text-xs max-w-40 truncate">{s.session.topic}</TableCell>
                <TableCell className="text-xs">{s.channel === "PHONE" ? "تلفنی" : s.channel === "SMS" ? "پیامکی" : "سیستمی"}</TableCell>
                <TableCell>
                  <span className={"font-bold " + (s.score >= 4 ? "text-emerald-700" : s.score <= 2 ? "text-red-700" : "text-amber-700")}>
                    {s.score.toLocaleString("fa-IR")} / ۵
                  </span>
                </TableCell>
                <TableCell className="text-xs">{s.expert?.fullName ?? "—"}</TableCell>
                <TableCell><JalaliCell value={s.createdAt} /></TableCell>
                <TableCell className="text-left">
                  <Button variant="ghost" size="sm" onClick={() => { setCommentOpen(s); setConsultantComment(s.comment ?? ""); }}>توضیح مشاور</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>ثبت نظرسنجی</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="جلسه مرجع" required hint="هر پاسخ نظرسنجی باید به یک جلسه متصل شود و فقط یک‌بار قابل ثبت است.">
              <Select value={form.sessionId} onValueChange={(v) => setForm({ ...form, sessionId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب جلسه تأییدشده" /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {sessions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.beneficiary.firstName} {s.beneficiary.lastName} — {s.topic} ({SESSION_TYPE_LABELS[s.type]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="کانال اجرا">
                <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PHONE">تلفنی (کارشناس)</SelectItem>
                    <SelectItem value="SMS">پیامکی / لینک</SelectItem>
                    <SelectItem value="SYSTEM">سیستمی</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="امتیاز رضایت (۱ تا ۵)">
                <Select value={form.score} onValueChange={(v) => setForm({ ...form, score: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[5, 4, 3, 2, 1].map((n) => <SelectItem key={n} value={String(n)}>{n.toLocaleString("fa-IR")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="توضیح مددجو">
              <Textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} rows={3} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
              <Button onClick={submit} disabled={!form.sessionId}>ثبت پاسخ</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!commentOpen} onOpenChange={(o) => !o && setCommentOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>ثبت توضیح مشاور</DialogTitle></DialogHeader>
          <Textarea value={consultantComment} onChange={(e) => setConsultantComment(e.target.value)} rows={4} placeholder="توضیح مشاور درباره نتیجه نظرسنجی" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCommentOpen(null)}>انصراف</Button>
            <Button onClick={async () => {
              if (commentOpen) {
                await apiSend(`/api/surveys/${commentOpen.id}`, "PATCH", { comment: consultantComment });
                setCommentOpen(null);
                load();
              }
            }}>ذخیره</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
