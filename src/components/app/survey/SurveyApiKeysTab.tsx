"use client";

// کلیدهای وب‌سرویس — پورت api_keys.html — کلید کامل فقط هنگام ساخت یک‌بار نمایش داده می‌شود
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, TableWrap, EmptyState, JalaliCell } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";

type KeyItem = { id: string; name: string; keyPrefix: string; isActive: boolean; createdAt: string; lastUsedAt: string | null };

export function SurveyApiKeysTab() {
  const [items, setItems] = React.useState<KeyItem[]>([]);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [newKey, setNewKey] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(async () => {
    const d = await apiGet<{ items: KeyItem[] }>("/api/survey/api-keys");
    setItems(d?.items ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const create = async () => {
    const res = await apiSend<{ key: string }>("/api/survey/api-keys", "POST", { name });
    if (res) {
      setNewKey(res.key);
      setName("");
      load();
    }
  };

  const toggle = async (id: string, isActive: boolean) => {
    await apiSend(`/api/survey/api-keys/${id}`, "PATCH", { isActive });
    load();
  };

  const remove = async (id: string) => {
    if (!window.confirm("حذف کلید باعث توقف سیستم‌های متصل می‌شود. مطمئن هستید؟")) return;
    await apiSend(`/api/survey/api-keys/${id}`, "DELETE");
    load();
  };

  const copy = async () => {
    if (!newKey) return;
    await navigator.clipboard.writeText(newKey).catch(() => undefined);
    setCopied(true);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="کلیدهای وب‌سرویس (API)"
        description="برای ثبت نظرسنجی از سیستم‌های دیگر با هدر X-API-Key — پوشه مستندات: /api/survey/v1/template"
        actions={<Button onClick={() => { setOpen(true); setNewKey(null); setCopied(false); }}>ساخت کلید جدید</Button>}
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام</TableHead>
              <TableHead>پیشوند کلید</TableHead>
              <TableHead>فعال</TableHead>
              <TableHead>ساخت</TableHead>
              <TableHead>آخرین استفاده</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((k) => (
              <TableRow key={k.id}>
                <TableCell className="font-medium">{k.name}</TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{k.keyPrefix}…</TableCell>
                <TableCell><Switch checked={k.isActive} onCheckedChange={(v) => toggle(k.id, v)} /></TableCell>
                <TableCell><JalaliCell value={k.createdAt} withTime /></TableCell>
                <TableCell>{k.lastUsedAt ? <JalaliCell value={k.lastUsedAt} withTime /> : <span className="text-xs text-muted-foreground">استفاده نشده</span>}</TableCell>
                <TableCell className="text-left"><Button variant="destructive" size="sm" onClick={() => remove(k.id)}>حذف</Button></TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow><TableCell colSpan={6}><EmptyState text="هیچ کلیدی ساخته نشده است." /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableWrap>

      <Dialog open={open} onOpenChange={(o) => { if (!o && newKey) { setOpen(false); setNewKey(null); } else setOpen(o); }}>
        <DialogContent>
          {newKey ? (
            <>
              <DialogHeader><DialogTitle>کلید ساخته شد — فقط همین یک‌بار نمایش داده می‌شود</DialogTitle></DialogHeader>
              <div className="rounded-md border bg-zinc-50 px-3 py-2 font-mono text-sm break-all" dir="ltr">{newKey}</div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={copy}>{copied ? "کپی شد" : "کپی"}</Button>
                <Button onClick={() => { setOpen(false); setNewKey(null); }}>بستن</Button>
              </div>
            </>
          ) : (
            <>
              <DialogHeader><DialogTitle>ساخت کلید وب‌سرویس</DialogTitle></DialogHeader>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام سیستم متصل (مثلاً نواتل)" maxLength={120} />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>انصراف</Button>
                <Button onClick={create} disabled={!name.trim()}>ساخت کلید</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
