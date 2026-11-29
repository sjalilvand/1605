"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { JalaliCell } from "@/components/app/common";

type Item = { id: string; username: string; fullName: string; role: string; phone: string | null; isActive: boolean; createdAt: string };

const EMPTY = { username: "", password: "", fullName: "", role: "RECEPTION", phone: "" };

export function UsersView() {
  const [items, setItems] = React.useState<Item[]>([]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY });

  const load = React.useCallback(async () => {
    const data = await apiGet<Item[]>("/api/users");
    setItems(data ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const submit = async () => {
    const res = editId
      ? await apiSend(`/api/users/${editId}`, "PATCH", { fullName: form.fullName, role: form.role, phone: form.phone, ...(form.password ? { password: form.password } : {}) })
      : await apiSend("/api/users", "POST", form);
    if (res) {
      setFormOpen(false);
      setEditId(null);
      load();
    }
  };

  return (
    <div>
      <PageHeader
        title="مدیریت کاربران و نقش‌ها"
        description="حساب‌ها، نقش‌های سازمانی و کنترل دسترسی بر مبنای RBAC"
        actions={<Button onClick={() => { setEditId(null); setForm({ ...EMPTY }); setFormOpen(true); }}>افزودن کاربر</Button>}
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام کاربری</TableHead>
              <TableHead>نام و نام خانوادگی</TableHead>
              <TableHead>نقش</TableHead>
              <TableHead>تماس</TableHead>
              <TableHead>فعال</TableHead>
              <TableHead>تاریخ ایجاد</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{u.username}</TableCell>
                <TableCell className="font-medium">{u.fullName}</TableCell>
                <TableCell><span className="text-xs rounded-md border bg-muted px-2 py-0.5">{ROLE_LABELS[u.role] ?? u.role}</span></TableCell>
                <TableCell className="text-xs font-mono" dir="ltr">{u.phone ?? "—"}</TableCell>
                <TableCell><Switch checked={u.isActive} onCheckedChange={async (v) => { await apiSend(`/api/users/${u.id}`, "PATCH", { isActive: v }); load(); }} /></TableCell>
                <TableCell><JalaliCell value={u.createdAt} /></TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => {
                    setEditId(u.id);
                    setForm({ username: u.username, password: "", fullName: u.fullName, role: u.role, phone: u.phone ?? "" });
                    setFormOpen(true);
                  }}>ویرایش</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && <EmptyState />}
      </TableWrap>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editId ? "ویرایش کاربر" : "افزودن کاربر"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="نام کاربری" required>
              <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} disabled={!!editId} dir="ltr" className="text-left" />
            </Field>
            <Field label={editId ? "رمز عبور جدید (اختیاری)" : "رمز عبور"} required={!editId}>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} dir="ltr" className="text-left" />
            </Field>
            <Field label="نام و نام خانوادگی" required>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Field>
            <Field label="نقش" required>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(ROLE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="شماره تماس">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" className="text-left" />
            </Field>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!form.fullName || (!editId && (!form.username || !form.password))}>{editId ? "ذخیره" : "ایجاد کاربر"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
