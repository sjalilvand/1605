"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";

type SettingsMap = Record<string, string>;
type CallSource = { id: string; name: string; code: string; systemType: string; direction: string; isActive: boolean };
type Specialty = { id: string; name: string; isActive: boolean };
type Topic = { id: string; name: string; isActive: boolean };
type Template = { id: string; name: string; body: string; isActive: boolean };

const SYSTEM_LABELS: Record<string, string> = { S165: "سامانه ۱۶۵", NAVATEL: "نواتل", OTHER: "سایر" };

export function SettingsView() {
  const [settings, setSettings] = React.useState<SettingsMap>({});
  const [sources, setSources] = React.useState<CallSource[]>([]);
  const [specialties, setSpecialties] = React.useState<Specialty[]>([]);
  const [topics, setTopics] = React.useState<Topic[]>([]);
  const [templates, setTemplates] = React.useState<Template[]>([]);
  const [newSource, setNewSource] = React.useState({ name: "", code: "", systemType: "OTHER", direction: "INBOUND" });
  const [newSpecialty, setNewSpecialty] = React.useState("");
  const [newTopic, setNewTopic] = React.useState("");
  const [newTemplate, setNewTemplate] = React.useState({ name: "", body: "" });

  const load = React.useCallback(async () => {
    const [s, src, sp, tp, tpl] = await Promise.all([
      apiGet<SettingsMap>("/api/settings"),
      apiGet<CallSource[]>("/api/call-sources"),
      apiGet<Specialty[]>("/api/specialties"),
      apiGet<Topic[]>("/api/topics"),
      apiGet<{ items: unknown[]; templates: Template[] }>("/api/sms"),
    ]);
    setSettings(s ?? {});
    setSources(src ?? []);
    setSpecialties(sp ?? []);
    setTopics(tp ?? []);
    setTemplates(tpl?.templates ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const saveSettings = async () => {
    const res = await apiSend<SettingsMap>("/api/settings", "PUT", settings);
    if (res) setSettings(res);
  };

  return (
    <div>
      <PageHeader
        title="تنظیمات سامانه"
        description="ساعات کاری، سامانه‌های مبدأ، تخصص‌ها، موضوعات و قالب پیامک"
        actions={<Button onClick={saveSettings}>ذخیره تنظیمات</Button>}
      />
      <Tabs defaultValue="general">
        <TabsList className="mb-3 flex-wrap">
          <TabsTrigger value="general">عمومی</TabsTrigger>
          <TabsTrigger value="sources">مبدأهای تماس</TabsTrigger>
          <TabsTrigger value="specialties">تخصص‌ها</TabsTrigger>
          <TabsTrigger value="topics">دسته موضوعات</TabsTrigger>
          <TabsTrigger value="templates">قالب پیامک</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <div className="grid sm:grid-cols-2 gap-4 max-w-3xl">
            <Field label="نام مرکز"><Input value={settings.center_name ?? ""} onChange={(e) => setSettings({ ...settings, center_name: e.target.value })} /></Field>
            <Field label="ساعت شروع کار"><Input type="time" value={settings.work_start_time ?? ""} onChange={(e) => setSettings({ ...settings, work_start_time: e.target.value })} /></Field>
            <Field label="ساعت پایان کار"><Input type="time" value={settings.work_end_time ?? ""} onChange={(e) => setSettings({ ...settings, work_end_time: e.target.value })} /></Field>
            <Field label="روزهای کاری (شنبه=0 ... جمعه=6)" hint="با کاما جدا کنید، مثلاً 0,1,2,3,4">
              <Input value={settings.work_days ?? ""} onChange={(e) => setSettings({ ...settings, work_days: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="مهلت بررسی جلسه (ساعت)"><Input value={settings.session_approval_deadline_hours ?? ""} onChange={(e) => setSettings({ ...settings, session_approval_deadline_hours: e.target.value })} dir="ltr" className="text-left" /></Field>
            <Field label="بازه پیش‌فرض پیگیری (روز)"><Input value={settings.followup_default_days ?? ""} onChange={(e) => setSettings({ ...settings, followup_default_days: e.target.value })} dir="ltr" className="text-left" /></Field>
            <Field label="نام ارسال‌کننده پیامک"><Input value={settings.sms_sender_name ?? ""} onChange={(e) => setSettings({ ...settings, sms_sender_name: e.target.value })} /></Field>
          </div>
          <div className="mt-4"><Button onClick={saveSettings}>ذخیره تنظیمات</Button></div>
        </TabsContent>

        <TabsContent value="sources">
          <div className="flex flex-wrap gap-2 mb-3 items-end">
            <Input placeholder="نام سامانه" value={newSource.name} onChange={(e) => setNewSource({ ...newSource, name: e.target.value })} className="w-40" />
            <Input placeholder="کد" value={newSource.code} onChange={(e) => setNewSource({ ...newSource, code: e.target.value })} className="w-24" dir="ltr" />
            <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={newSource.systemType} onChange={(e) => setNewSource({ ...newSource, systemType: e.target.value })}>
              {Object.entries(SYSTEM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className="h-9 rounded-md border bg-transparent px-2 text-sm" value={newSource.direction} onChange={(e) => setNewSource({ ...newSource, direction: e.target.value })}>
              <option value="INBOUND">ورودی</option>
              <option value="OUTBOUND">خروجی</option>
              <option value="BOTH">دوجهته</option>
            </select>
            <Button onClick={async () => {
              const r = await apiSend("/api/call-sources", "POST", newSource);
              if (r) { setNewSource({ name: "", code: "", systemType: "OTHER", direction: "INBOUND" }); load(); }
            }} disabled={!newSource.name || !newSource.code}>افزودن</Button>
          </div>
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام</TableHead>
                  <TableHead>کد</TableHead>
                  <TableHead>نوع</TableHead>
                  <TableHead>جهت</TableHead>
                  <TableHead>فعال</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sources.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="font-mono text-xs" dir="ltr">{s.code}</TableCell>
                    <TableCell className="text-xs">{SYSTEM_LABELS[s.systemType] ?? s.systemType}</TableCell>
                    <TableCell className="text-xs">{s.direction === "INBOUND" ? "ورودی" : s.direction === "OUTBOUND" ? "خروجی" : "دوجهته"}</TableCell>
                    <TableCell><Switch checked={s.isActive} onCheckedChange={async (v) => { await apiSend(`/api/call-sources/${s.id}`, "PATCH", { isActive: v }); load(); }} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        </TabsContent>

        <TabsContent value="specialties">
          <div className="flex gap-2 mb-3">
            <Input placeholder="نام تخصص جدید" value={newSpecialty} onChange={(e) => setNewSpecialty(e.target.value)} className="w-64" />
            <Button onClick={async () => {
              const r = await apiSend("/api/specialties", "POST", { name: newSpecialty });
              if (r) { setNewSpecialty(""); load(); }
            }} disabled={!newSpecialty}>افزودن</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {specialties.map((s) => (
              <span key={s.id} className="rounded-md border bg-muted px-3 py-1.5 text-sm">{s.name}</span>
            ))}
            {specialties.length === 0 && <EmptyState />}
          </div>
        </TabsContent>

        <TabsContent value="topics">
          <div className="flex gap-2 mb-3">
            <Input placeholder="دسته موضوعی جدید" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} className="w-64" />
            <Button onClick={async () => {
              const r = await apiSend("/api/topics", "POST", { name: newTopic });
              if (r) { setNewTopic(""); load(); }
            }} disabled={!newTopic}>افزودن</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <span key={t.id} className="rounded-md border bg-muted px-3 py-1.5 text-sm">{t.name}</span>
            ))}
            {topics.length === 0 && <EmptyState />}
          </div>
        </TabsContent>

        <TabsContent value="templates">
          <div className="grid gap-2 mb-3 max-w-xl">
            <Input placeholder="نام قالب" value={newTemplate.name} onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })} />
            <Input placeholder="متن قالب" value={newTemplate.body} onChange={(e) => setNewTemplate({ ...newTemplate, body: e.target.value })} />
            <Button className="w-fit" onClick={async () => {
              const r = await apiSend("/api/sms-templates", "POST", newTemplate);
              if (r) { setNewTemplate({ name: "", body: "" }); load(); }
            }} disabled={!newTemplate.name || !newTemplate.body}>افزودن قالب</Button>
          </div>
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام</TableHead>
                  <TableHead>متن</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium whitespace-nowrap">{t.name}</TableCell>
                    <TableCell className="text-xs">{t.body}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {templates.length === 0 && <EmptyState />}
          </TableWrap>
        </TabsContent>
      </Tabs>
    </div>
  );
}
