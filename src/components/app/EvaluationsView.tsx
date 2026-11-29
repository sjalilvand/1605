"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState, JalaliCell, faNum } from "@/components/app/common";
import { useReference } from "@/components/app/reference";
import { apiGet, apiSend, exportExcel } from "@/lib/client";

type SessionLite = { id: string; topic: string; sessionDate: string; beneficiary: { firstName: string; lastName: string; code: string }; consultant: { fullName: string } };
type Item = {
  id: string; professionalism: number; solutionFit: number; issueAnalysis: number; confidentiality: number;
  documentation: number; followupQuality: number; totalScore: number; strengths: string | null;
  weaknesses: string | null; suggestions: string | null; consultantComment: string | null; createdAt: string;
  session: { topic: string; consultant: { fullName: string; personnelCode: string }; beneficiary: { firstName: string; lastName: string } };
  evaluator?: { fullName: string } | null;
};

const CRITERIA: { key: string; label: string }[] = [
  { key: "professionalism", label: "رعایت اصول حرفه‌ای" },
  { key: "solutionFit", label: "تناسب راهکار با مسئله" },
  { key: "issueAnalysis", label: "کیفیت بررسی مسئله" },
  { key: "confidentiality", label: "رعایت محرمانگی" },
  { key: "documentation", label: "کیفیت مستندسازی" },
  { key: "followupQuality", label: "کیفیت پیگیری" },
];

export function EvaluationsView() {
  const { consultants } = useReference();
  const [items, setItems] = React.useState<Item[]>([]);
  const [consultantFilter, setConsultantFilter] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [sessions, setSessions] = React.useState<SessionLite[]>([]);
  const [form, setForm] = React.useState<Record<string, string>>({ sessionId: "", professionalism: "4", solutionFit: "4", issueAnalysis: "4", confidentiality: "4", documentation: "4", followupQuality: "4", strengths: "", weaknesses: "", suggestions: "" });
  const [detail, setDetail] = React.useState<Item | null>(null);
  const [comment, setComment] = React.useState("");

  const load = React.useCallback(async () => {
    const data = await apiGet<Item[]>(`/api/evaluations?consultantId=${consultantFilter}`);
    setItems(data ?? []);
  }, [consultantFilter]);

  React.useEffect(() => { load(); }, [load]);

  const openNew = async () => {
    const data = await apiGet<{ items: SessionLite[] }>("/api/sessions?status=APPROVED&pageSize=100");
    setSessions(data?.items ?? []);
    setForm({ sessionId: "", professionalism: "4", solutionFit: "4", issueAnalysis: "4", confidentiality: "4", documentation: "4", followupQuality: "4", strengths: "", weaknesses: "", suggestions: "" });
    setFormOpen(true);
  };

  const submit = async () => {
    const res = await apiSend("/api/evaluations", "POST", {
      sessionId: form.sessionId,
      professionalism: parseInt(form.professionalism, 10),
      solutionFit: parseInt(form.solutionFit, 10),
      issueAnalysis: parseInt(form.issueAnalysis, 10),
      confidentiality: parseInt(form.confidentiality, 10),
      documentation: parseInt(form.documentation, 10),
      followupQuality: parseInt(form.followupQuality, 10),
      strengths: form.strengths || null,
      weaknesses: form.weaknesses || null,
      suggestions: form.suggestions || null,
    });
    if (res) {
      setFormOpen(false);
      load();
    }
  };

  const avg = items.length ? items.reduce((s, i) => s + i.totalScore, 0) / items.length : 0;

  return (
    <div>
      <PageHeader
        title="ارزیابی تخصصی مشاوران"
        description="بررسی کیفیت جلسات توسط ناظر علمی بر اساس شاخص‌های حرفه‌ای"
        actions={
          <>
            <Button variant="outline" onClick={() => exportExcel("evaluations", "ارزیابی", ["مشاور", "موضوع", "امتیاز کل", "اصول حرفه‌ای", "تناسب راهکار", "بررسی مسئله", "محرمانگی", "مستندسازی", "پیگیری"], items.map((i) => ({ a: i.session.consultant?.fullName, b: i.session.topic, c: i.totalScore.toFixed(2), d: i.professionalism, e: i.solutionFit, f: i.issueAnalysis, g: i.confidentiality, h: i.documentation, i2: i.followupQuality })))}>خروجی اکسل</Button>
            <Button onClick={openNew}>ثبت ارزیابی</Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-3 mb-3 text-sm">
        <span>میانگین کل: <b>{avg ? avg.toFixed(2) : "—"}</b> از ۵ — تعداد: {faNum(items.length)}</span>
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
              <TableHead>مشاور</TableHead>
              <TableHead>موضوع جلسه</TableHead>
              <TableHead>امتیاز کل</TableHead>
              <TableHead>اصول حرفه‌ای</TableHead>
              <TableHead>تناسب راهکار</TableHead>
              <TableHead>محرمانگی</TableHead>
              <TableHead>ارزیاب</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="text-sm">{e.session.consultant?.fullName}</TableCell>
                <TableCell className="text-xs max-w-40 truncate">{e.session.topic}</TableCell>
                <TableCell className="font-bold">{e.totalScore.toFixed(2)}</TableCell>
                <TableCell className="text-xs">{faNum(e.professionalism)}</TableCell>
                <TableCell className="text-xs">{faNum(e.solutionFit)}</TableCell>
                <TableCell className="text-xs">{faNum(e.confidentiality)}</TableCell>
                <TableCell className="text-xs">{e.evaluator?.fullName ?? "—"}</TableCell>
                <TableCell><JalaliCell value={e.createdAt} /></TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => { setDetail(e); setComment(e.consultantComment ?? ""); }}>جزئیات</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>فرم ارزیابی تخصصی</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="جلسه مورد ارزیابی" required>
              <Select value={form.sessionId} onValueChange={(v) => setForm({ ...form, sessionId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب جلسه تأییدشده" /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {sessions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.consultant.fullName} — {s.topic}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              {CRITERIA.map((c) => (
                <Field key={c.key} label={c.label}>
                  <Select value={form[c.key]} onValueChange={(v) => setForm({ ...form, [c.key]: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[5, 4, 3, 2, 1].map((n) => <SelectItem key={n} value={String(n)}>{n.toLocaleString("fa-IR")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
              ))}
            </div>
            <Field label="نقاط قوت"><Textarea value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} rows={2} /></Field>
            <Field label="نقاط ضعف"><Textarea value={form.weaknesses} onChange={(e) => setForm({ ...form, weaknesses: e.target.value })} rows={2} /></Field>
            <Field label="پیشنهاد اصلاحی"><Textarea value={form.suggestions} onChange={(e) => setForm({ ...form, suggestions: e.target.value })} rows={2} /></Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
              <Button onClick={submit} disabled={!form.sessionId}>ثبت ارزیابی</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>جزئیات ارزیابی</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 text-xs">
                {CRITERIA.map((c) => (
                  <div key={c.key} className="rounded-md border p-2">
                    <div className="text-muted-foreground">{c.label}</div>
                    <b>{faNum((detail as unknown as Record<string, number>)[c.key] ?? 0)}</b>
                  </div>
                ))}
              </div>
              {detail.strengths && <div><span className="text-muted-foreground">نقاط قوت: </span>{detail.strengths}</div>}
              {detail.weaknesses && <div><span className="text-muted-foreground">نقاط ضعف: </span>{detail.weaknesses}</div>}
              {detail.suggestions && <div><span className="text-muted-foreground">پیشنهاد اصلاحی: </span>{detail.suggestions}</div>}
              <Field label="توضیح مشاور">
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
              </Field>
              <div className="flex justify-end">
                <Button onClick={async () => {
                  await apiSend(`/api/evaluations/${detail.id}`, "PATCH", { consultantComment: comment });
                  setDetail(null);
                  load();
                }}>ذخیره توضیح</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
