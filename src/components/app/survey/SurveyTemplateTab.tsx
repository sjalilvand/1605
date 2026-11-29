"use client";

// مدیریت الگوی فرم — پورت template_admin.html و template_admin.js
// افزودن/ویرایش/ترتیب/فعال‌سازی سؤال‌ها و وضعیت‌های تماس + جای‌گذاری گروهی از Word
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, EmptyState, faNum } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";
import { SURVEY_FORMS, surveyFormBy } from "@/lib/survey";

type QuestionRow = { id: number; text: string; formKeys: string; displayOrder: number; isActive: boolean };
type ContactRow = { id: number; text: string; formKeys: string; displayOrder: number; isActive: boolean; requiresAnswers: boolean };

export function SurveyTemplateTab() {
  const [formKey, setFormKey] = React.useState("tel");
  const [questions, setQuestions] = React.useState<QuestionRow[]>([]);
  const [contacts, setContacts] = React.useState<ContactRow[]>([]);
  const [newQuestion, setNewQuestion] = React.useState("");
  const [newContact, setNewContact] = React.useState("");
  const [newContactRequires, setNewContactRequires] = React.useState(true);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkText, setBulkText] = React.useState("");
  const [edit, setEdit] = React.useState<{ type: "question" | "contact"; id: number; text: string } | null>(null);

  const load = React.useCallback(async () => {
    const d = await apiGet<{ questions: QuestionRow[]; contacts: ContactRow[] }>(`/api/survey/template?formKey=${formKey}`);
    setQuestions((d?.questions ?? []).filter((q) => q.formKeys.includes(formKey)));
    setContacts((d?.contacts ?? []).filter((c) => c.formKeys.includes(formKey)));
  }, [formKey]);

  React.useEffect(() => { load(); }, [load]);

  const addQuestion = async () => {
    if (!newQuestion.trim()) return;
    const res = await apiSend("/api/survey/template", "POST", { type: "question", formKey, text: newQuestion });
    if (res) { setNewQuestion(""); load(); }
  };

  const addContact = async () => {
    if (!newContact.trim()) return;
    const res = await apiSend("/api/survey/template", "POST", { type: "contact", formKey, text: newContact, requiresAnswers: newContactRequires });
    if (res) { setNewContact(""); load(); }
  };

  const bulkPaste = async () => {
    const res = await apiSend<{ added: number }>("/api/survey/template", "POST", { type: "bulk", formKey, texts: bulkText });
    if (res) {
      setBulkOpen(false);
      setBulkText("");
      load();
    }
  };

  const move = async (type: "question" | "contact", id: number, direction: "up" | "down") => {
    await apiSend("/api/survey/template", "PATCH", { type, id, move: direction });
    load();
  };

  const toggleActive = async (type: "question" | "contact", id: number, isActive: boolean) => {
    await apiSend("/api/survey/template", "PATCH", { type, id, isActive });
    load();
  };

  const saveEdit = async () => {
    if (!edit) return;
    await apiSend("/api/survey/template", "PATCH", { type: edit.type, id: edit.id, text: edit.text });
    setEdit(null);
    load();
  };

  const removeRow = async (type: "question" | "contact", id: number) => {
    if (!window.confirm("حذف این ردیف قطعی است. مطمئن هستید؟")) return;
    const res = await apiSend<{ ok?: boolean }>(`/api/survey/template?type=${type}&id=${id}`, "DELETE");
    if (res) load();
  };

  const form = surveyFormBy(formKey);

  return (
    <div className="space-y-4">
      <PageHeader
        title="مدیریت الگوی فرم"
        description="افزودن، ویرایش، ترتیب و فعال‌سازی سؤال‌ها و وضعیت‌های تماس هر فرم — بدون تغییر کد"
        actions={
          <>
            <Select value={formKey} onValueChange={setFormKey}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SURVEY_FORMS.map((f) => <SelectItem key={f.key} value={f.key}>{f.shortTitle}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setBulkOpen(true)}>جای‌گذاری گروهی از Word</Button>
          </>
        }
      />

      <div className="grid lg:grid-cols-2 gap-4">
        {/* سؤال‌ها */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="text-sm font-bold border-b pb-2">سؤال‌های جدول امتیازدهی — {form?.shortTitle} ({faNum(questions.length)})</div>
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {questions.map((q, i) => (
                <div key={q.id} className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm ${q.isActive ? "" : "opacity-50"}`}>
                  <span className="text-xs text-muted-foreground w-5">{i + 1}</span>
                  <span className="flex-1 leading-6">{q.text}</span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move("question", q.id, "up")} aria-label="بالا">↑</Button>
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move("question", q.id, "down")} aria-label="پایین">↓</Button>
                    <Switch checked={q.isActive} onCheckedChange={(v) => toggleActive("question", q.id, v)} aria-label="فعال" />
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => setEdit({ type: "question", id: q.id, text: q.text })} aria-label="ویرایش">✎</Button>
                    <Button variant="ghost" size="sm" className="h-7 px-1.5 text-destructive" onClick={() => removeRow("question", q.id)} aria-label="حذف">✕</Button>
                  </div>
                </div>
              ))}
              {questions.length === 0 && <EmptyState text="سؤالی برای این فرم ثبت نشده است." />}
            </div>
            <div className="flex gap-2">
              <Input value={newQuestion} onChange={(e) => setNewQuestion(e.target.value)} placeholder="متن سؤال جدید..." onKeyDown={(e) => e.key === "Enter" && addQuestion()} />
              <Button onClick={addQuestion} disabled={!newQuestion.trim()}>افزودن سؤال</Button>
            </div>
          </CardContent>
        </Card>

        {/* وضعیت‌های تماس */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="text-sm font-bold border-b pb-2">وضعیت‌های تماس — {form?.shortTitle} ({faNum(contacts.length)})</div>
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {contacts.map((c, i) => (
                <div key={c.id} className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm ${c.isActive ? "" : "opacity-50"}`}>
                  <span className="text-xs text-muted-foreground w-5">{i + 1}</span>
                  <span className="flex-1">{c.text}</span>
                  <span className="text-[10px] rounded border px-1.5 py-0.5 whitespace-nowrap">{c.requiresAnswers ? "امتیازدهی الزامی" : "بدون امتیازدهی"}</span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move("contact", c.id, "up")} aria-label="بالا">↑</Button>
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move("contact", c.id, "down")} aria-label="پایین">↓</Button>
                    <Switch checked={c.isActive} onCheckedChange={(v) => toggleActive("contact", c.id, v)} aria-label="فعال" />
                    <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => setEdit({ type: "contact", id: c.id, text: c.text })} aria-label="ویرایش">✎</Button>
                    <Button variant="ghost" size="sm" className="h-7 px-1.5 text-destructive" onClick={() => removeRow("contact", c.id)} aria-label="حذف">✕</Button>
                  </div>
                </div>
              ))}
              {contacts.length === 0 && <EmptyState text="وضعیتی ثبت نشده است." />}
            </div>
            <div className="flex gap-2">
              <Input value={newContact} onChange={(e) => setNewContact(e.target.value)} placeholder="متن وضعیت تماس جدید..." onKeyDown={(e) => e.key === "Enter" && addContact()} />
              <label className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                <Switch checked={newContactRequires} onCheckedChange={setNewContactRequires} />
                امتیازدهی الزامی
              </label>
              <Button onClick={addContact} disabled={!newContact.trim()}>افزودن</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* جای‌گذاری گروهی */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>جای‌گذاری گروهی سؤال‌ها — {form?.shortTitle}</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">سؤال‌های فرم اصلی را از Word کپی کنید و اینجا یک‌جا بچسبانید — هر سطر یک سؤال محسوب می‌شود. سؤال‌های تکراری خودکار نادیده گرفته می‌شوند.</p>
          <textarea
            className="w-full min-h-48 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"سؤال اول\nسؤال دوم\nسؤال سوم"}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkOpen(false)}>انصراف</Button>
            <Button onClick={bulkPaste} disabled={!bulkText.trim()}>جای‌گذاری</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ویرایش متن */}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>ویرایش متن ردیف الگو</DialogTitle></DialogHeader>
          <Input value={edit?.text ?? ""} onChange={(e) => setEdit(edit ? { ...edit, text: e.target.value } : edit)} maxLength={500} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEdit(null)}>انصراف</Button>
            <Button onClick={saveEdit}>ذخیره</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
