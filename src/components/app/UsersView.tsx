"use client";

// مدیریت کاربران و نقش‌ها — ارتقا یافته با:
//  ۱) ماتریس گرافیکی دسترسی نقش × ماژول (ذخیره در دیتابیس)
//  ۲) نقش‌های نظرسنجی (سیستمی + سفارشی) با ۶ دسترسی قابل تنظیم
//  ۳) فیلدهای نظرسنجی هر کاربر: سطح، نقش، دسترسی‌ها، فرم‌های مجاز، لایه سازمانی
//  ۴) ورود گروهی کاربران از فایل اکسل
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState, JalaliCell, faNum } from "@/components/app/common";
import { apiGet, apiSend, apiUpload, cls } from "@/lib/client";
import { ROLE_LABELS } from "@/lib/constants";
import { ALL_SURVEY_PERMS, SURVEY_FORMS, SURVEY_LEVEL_LABELS, SURVEY_PERMS, SURVEY_PERM_LABELS } from "@/lib/survey";
import type { SurveyPrefill } from "./survey/SurveyRecordForm";

type Item = {
  id: string; username: string; fullName: string; role: string; phone: string | null; isActive: boolean; createdAt: string;
  userLevel: string; surveyRole: string; surveyPerms: string; allowedForms: string;
  accessLayer: string; department: string; position: string; provinceName: string; mustChangePassword: boolean;
};
type RoleDef = { id: number; key: string; name: string; description: string; level: string; permissions: string; isSystem: boolean; displayOrder: number };
type MatrixData = {
  matrix: Record<string, Record<string, boolean>>;
  modules: { key: string; label: string; group: string }[];
  roles: { key: string; label: string }[];
};

const EMPTY = {
  username: "", password: "", fullName: "", role: "RECEPTION", phone: "",
  userLevel: "user", surveyRole: "viewer", surveyPerms: [] as string[], allowedForms: [] as string[],
  accessLayer: "province", department: "", position: "", provinceName: "",
};

export function UsersView() {
  const [items, setItems] = React.useState<Item[]>([]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY });
  const [roles, setRoles] = React.useState<RoleDef[]>([]);

  // ماتریس دسترسی
  const [matrixOpen, setMatrixOpen] = React.useState(false);
  const [matrix, setMatrix] = React.useState<MatrixData | null>(null);
  const [matrixSaving, setMatrixSaving] = React.useState(false);

  // نقش‌های نظرسنجی
  const [rolesOpen, setRolesOpen] = React.useState(false);
  const [newRole, setNewRole] = React.useState({ name: "", description: "", level: "user", permissions: ["view"] });
  const [editRole, setEditRole] = React.useState<RoleDef | null>(null);

  // ورود گروهی
  const [importOpen, setImportOpen] = React.useState(false);
  const [importFile, setImportFile] = React.useState<File | null>(null);
  const [importResult, setImportResult] = React.useState<{ created: number; skipped: number; errors: string[] } | null>(null);

  const load = React.useCallback(async () => {
    const data = await apiGet<Item[]>("/api/users");
    setItems(data ?? []);
    const r = await apiGet<{ roles: RoleDef[] }>("/api/survey/roles");
    setRoles(r?.roles ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const openEdit = (u: Item) => {
    setEditId(u.id);
    setForm({
      username: u.username, password: "", fullName: u.fullName, role: u.role, phone: u.phone ?? "",
      userLevel: u.userLevel || "user", surveyRole: u.surveyRole || "viewer",
      surveyPerms: u.surveyPerms ? u.surveyPerms.split(",").filter(Boolean) : [],
      allowedForms: u.allowedForms ? u.allowedForms.split(",").filter(Boolean) : [],
      accessLayer: u.accessLayer || "province", department: u.department ?? "", position: u.position ?? "", provinceName: u.provinceName ?? "",
    });
    setFormOpen(true);
  };

  const submit = async () => {
    const payload = {
      fullName: form.fullName, role: form.role, phone: form.phone,
      userLevel: form.userLevel, surveyRole: form.surveyRole,
      surveyPerms: form.surveyPerms, allowedForms: form.allowedForms,
      accessLayer: form.accessLayer, department: form.department, position: form.position, provinceName: form.provinceName,
      ...(form.password ? { password: form.password } : {}),
    };
    const res = editId
      ? await apiSend(`/api/users/${editId}`, "PATCH", payload)
      : await apiSend("/api/users", "POST", { ...payload, username: form.username });
    if (res) {
      setFormOpen(false);
      setEditId(null);
      load();
    }
  };

  const togglePerm = (key: string) => {
    setForm((s) => ({
      ...s,
      surveyPerms: s.surveyPerms.includes(key) ? s.surveyPerms.filter((p) => p !== key) : [...s.surveyPerms, key],
    }));
  };

  const toggleForm = (key: string) => {
    setForm((s) => ({
      ...s,
      allowedForms: s.allowedForms.includes(key) ? s.allowedForms.filter((p) => p !== key) : [...s.allowedForms, key],
    }));
  };

  // ── ماتریس ──
  const openMatrix = async () => {
    const d = await apiGet<MatrixData>("/api/permissions");
    setMatrix(d);
    setMatrixOpen(true);
  };

  const saveMatrix = async () => {
    if (!matrix) return;
    setMatrixSaving(true);
    const updates: { roleKey: string; moduleKey: string; allowed: boolean }[] = [];
    for (const [roleKey, row] of Object.entries(matrix.matrix)) {
      for (const [moduleKey, allowed] of Object.entries(row)) updates.push({ roleKey, moduleKey, allowed });
    }
    await apiSend("/api/permissions", "PUT", { updates });
    setMatrixSaving(false);
    setMatrixOpen(false);
    window.location.reload(); // ناوبری بر اساس ماتریس جدید بازسازی شود
  };

  const toggleCell = (roleKey: string, moduleKey: string, value: boolean) => {
    setMatrix((m) => (m ? { ...m, matrix: { ...m.matrix, [roleKey]: { ...m.matrix[roleKey], [moduleKey]: value } } } : m));
  };

  // ── نقش‌ها ──
  const saveRole = async () => {
    const payload = { name: newRole.name, description: newRole.description, level: newRole.level, permissions: newRole.permissions };
    const res = await apiSend("/api/survey/roles", "POST", payload);
    if (res) {
      setNewRole({ name: "", description: "", level: "user", permissions: ["view"] });
      load();
    }
  };

  const updateRole = async () => {
    if (!editRole) return;
    const res = await apiSend("/api/survey/roles", "PATCH", {
      id: editRole.id, name: editRole.name, description: editRole.description,
      level: editRole.level, permissions: editRole.permissions.split(",").filter(Boolean),
    });
    if (res) { setEditRole(null); load(); }
  };

  const deleteRole = async (r: RoleDef) => {
    if (!window.confirm(`حذف نقش «${r.name}»؟`)) return;
    await apiSend(`/api/survey/roles?id=${r.id}`, "DELETE");
    load();
  };

  // ── ورود گروهی ──
  const doImport = async () => {
    if (!importFile) return;
    const fd = new FormData();
    fd.append("file", importFile);
    const res = await apiUpload<{ created: number; skipped: number; errors: string[] }>("/api/users/import", fd);
    if (res) {
      setImportResult(res);
      load();
    }
  };

  const roleLabel = (key: string) => roles.find((r) => r.key === key)?.name ?? key;

  return (
    <div>
      <PageHeader
        title="مدیریت کاربران و نقش‌ها"
        description="حساب‌ها، نقش‌های سازمانی، ماتریس گرافیکی دسترسی ماژول‌ها و نقش‌های نظرسنجی"
        actions={
          <>
            <Button variant="outline" onClick={openMatrix}>ماتریس دسترسی ماژول‌ها</Button>
            <Button variant="outline" onClick={() => setRolesOpen(true)}>نقش‌های نظرسنجی</Button>
            <Button variant="outline" onClick={() => { setImportOpen(true); setImportResult(null); setImportFile(null); }}>ورود گروهی از اکسل</Button>
            <Button onClick={() => { setEditId(null); setForm({ ...EMPTY }); setFormOpen(true); }}>افزودن کاربر</Button>
          </>
        }
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام کاربری</TableHead>
              <TableHead>نام و نام خانوادگی</TableHead>
              <TableHead>نقش سامانه</TableHead>
              <TableHead>سطح نظرسنجی</TableHead>
              <TableHead>نقش نظرسنجی</TableHead>
              <TableHead>لایه سازمانی</TableHead>
              <TableHead>فعال</TableHead>
              <TableHead>تغییر رمز اجباری</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{u.username}</TableCell>
                <TableCell className="font-medium">{u.fullName}</TableCell>
                <TableCell><span className="text-xs rounded-md border bg-muted px-2 py-0.5 whitespace-nowrap">{ROLE_LABELS[u.role] ?? u.role}</span></TableCell>
                <TableCell><span className={cls("text-xs rounded-md border px-2 py-0.5 whitespace-nowrap", u.userLevel === "admin" || u.role === "ADMIN" ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-muted")}>{u.role === "ADMIN" ? SURVEY_LEVEL_LABELS.admin : SURVEY_LEVEL_LABELS[u.userLevel] ?? "کاربر سامانه"}</span></TableCell>
                <TableCell><span className="text-xs whitespace-nowrap">{roleLabel(u.surveyRole)}</span></TableCell>
                <TableCell className="text-xs whitespace-nowrap">{u.accessLayer === "department" ? `ادارهٔ استان${u.department ? ` — ${u.department}` : ""}` : "سطح استان"}{u.provinceName ? ` — ${u.provinceName}` : ""}</TableCell>
                <TableCell><Switch checked={u.isActive} onCheckedChange={async (v) => { await apiSend(`/api/users/${u.id}`, "PATCH", { isActive: v }); load(); }} /></TableCell>
                <TableCell>{u.mustChangePassword ? <span className="text-xs text-amber-700 font-medium">بله</span> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-left">
                  <Button variant="outline" size="sm" onClick={() => openEdit(u)}>ویرایش</Button>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow><TableCell colSpan={9}><EmptyState /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableWrap>

      {/* فرم کاربر */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? "ویرایش کاربر" : "افزودن کاربر"}</DialogTitle></DialogHeader>
          <div className="space-y-5">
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
              <Field label="نقش سامانه" required>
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

            <div className="rounded-lg border p-3 space-y-4">
              <div className="text-sm font-bold border-b pb-2">سطح دسترسی نظرسنجی</div>
              <div className="grid sm:grid-cols-3 gap-4">
                <Field label="سطح کاربری" hint="مدیر سامانه به همه بخش‌های نظرسنجی دسترسی دارد">
                  <Select value={form.userLevel} onValueChange={(v) => setForm({ ...form, userLevel: v })} disabled={form.role === "ADMIN"}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">کاربر سامانه</SelectItem>
                      <SelectItem value="admin">مدیر سامانه</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="نقش نظرسنجی">
                  <Select value={form.surveyRole} onValueChange={(v) => setForm({ ...form, surveyRole: v, surveyPerms: [] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => <SelectItem key={r.key} value={r.key}>{r.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="لایه سازمانی">
                  <Select value={form.accessLayer} onValueChange={(v) => setForm({ ...form, accessLayer: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="province">سطح استان</SelectItem>
                      <SelectItem value="department">ادارهٔ استان</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <Field label="استان محدودیت" hint="خالی = همه استان‌ها">
                  <Input value={form.provinceName} onChange={(e) => setForm({ ...form, provinceName: e.target.value })} placeholder="مثلاً تهران" />
                </Field>
                <Field label="اداره (فقط لایه اداره)">
                  <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} disabled={form.accessLayer !== "department"} />
                </Field>
                <Field label="سمت سازمانی">
                  <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
                </Field>
              </div>
              <Field label="دسترسی‌های نظرسنجی" hint="خالی = پیش‌فرض نقش نظرسنجی اعمال می‌شود">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SURVEY_PERMS.map((p) => (
                    <label key={p.key} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={form.surveyPerms.includes(p.key)} onCheckedChange={() => togglePerm(p.key)} />
                      {p.label}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="فرم‌های مجاز" hint="خالی = همه فرم‌های فعال (با اعمال قواعد لایه)">
                <div className="flex flex-wrap gap-3">
                  {SURVEY_FORMS.map((f) => (
                    <label key={f.key} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={form.allowedForms.includes(f.key)} onCheckedChange={() => toggleForm(f.key)} />
                      {f.shortTitle}
                    </label>
                  ))}
                </div>
              </Field>
              <div className="text-xs text-muted-foreground">
                دسترسی‌های نهایی این کاربر: <b>{form.surveyPerms.length ? form.surveyPerms.map((p) => SURVEY_PERM_LABELS[p]).join("، ") : `پیش‌فرض نقش «${roleLabel(form.surveyRole)}»`}</b>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!form.fullName || (!editId && (!form.username || !form.password))}>{editId ? "ذخیره" : "ایجاد کاربر"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ماتریس دسترسی */}
      <Dialog open={matrixOpen} onOpenChange={setMatrixOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-hidden flex flex-col">
          <DialogHeader><DialogTitle>ماتریس گرافیکی دسترسی — نقش × ماژول</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">هر سلول را روشن/خاموش کنید؛ تغییرات در دیتابیس ذخیره می‌شود و بلافاصله منوی همه کاربران آن نقش را تنظیم می‌کند. نقش «ADMIN» همیشه به همه بخش‌ها دسترسی دارد.</p>
          <div className="overflow-auto max-h-[60vh]">
            {matrix ? (
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr>
                    <th className="border p-2 text-right min-w-36">ماژول</th>
                    {matrix.roles.map((r) => (
                      <th key={r.key} className="border p-2 text-center whitespace-nowrap">{ROLE_LABELS[r.key] ?? r.key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.modules.map((m) => (
                    <tr key={m.key} className={m.group === "survey" ? "bg-emerald-50/40" : ""}>
                      <td className="border p-2">
                        {m.label}
                        {m.group === "survey" && <span className="text-[10px] text-emerald-700 mr-1">(نظرسنجی)</span>}
                      </td>
                      {matrix.roles.map((r) => (
                        <td key={r.key} className="border p-1 text-center">
                          <div className="flex justify-center">
                            <Switch
                              checked={matrix.matrix[r.key]?.[m.key] ?? false}
                              onCheckedChange={(v) => toggleCell(r.key, m.key, v)}
                              disabled={r.key === "ADMIN"}
                              aria-label={`${r.key}-${m.key}`}
                            />
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <EmptyState text="در حال بارگذاری ماتریس..." />}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMatrixOpen(false)}>انصراف</Button>
            <Button onClick={saveMatrix} disabled={matrixSaving || !matrix} className="bg-emerald-600 hover:bg-emerald-700">
              {matrixSaving ? "در حال ذخیره..." : "ذخیره ماتریس"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* نقش‌های نظرسنجی */}
      <Dialog open={rolesOpen} onOpenChange={setRolesOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>نقش‌های نظرسنجی — سیستمی و سفارشی</DialogTitle></DialogHeader>
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نقش</TableHead>
                  <TableHead>سطح</TableHead>
                  <TableHead>دسترسی‌های پیش‌فرض</TableHead>
                  <TableHead>نوع</TableHead>
                  <TableHead className="text-left">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium text-sm">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.description}</div>
                    </TableCell>
                    <TableCell className="text-xs">{r.level === "admin" ? "مدیر" : "کاربر"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {r.permissions.split(",").filter(Boolean).map((p) => (
                          <span key={p} className="text-[10px] rounded border bg-muted px-1.5 py-0.5">{SURVEY_PERM_LABELS[p] ?? p}</span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{r.isSystem ? <span className="text-emerald-700">سیستمی</span> : "سفارشی"}</TableCell>
                    <TableCell className="text-left">
                      <div className="flex gap-1 justify-end">
                        <Button variant="outline" size="sm" onClick={() => setEditRole({ ...r })}>ویرایش</Button>
                        {!r.isSystem && <Button variant="destructive" size="sm" onClick={() => deleteRole(r)}>حذف</Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>

          <div className="rounded-lg border p-3 space-y-3">
            <div className="text-sm font-bold">افزودن نقش سفارشی</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="نام نقش" required><Input value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} maxLength={80} /></Field>
              <Field label="توضیح"><Input value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} maxLength={200} /></Field>
              <Field label="سطح">
                <Select value={newRole.level} onValueChange={(v) => setNewRole({ ...newRole, level: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">کاربر سامانه</SelectItem>
                    <SelectItem value="admin">مدیر سامانه</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="دسترسی‌های پیش‌فرض نقش">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SURVEY_PERMS.map((p) => (
                  <label key={p.key} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={newRole.permissions.includes(p.key)}
                      onCheckedChange={(v) => setNewRole((s) => ({
                        ...s,
                        permissions: (v as boolean) ? [...s.permissions, p.key] : s.permissions.filter((x) => x !== p.key),
                      }))}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </Field>
            <div className="flex justify-end">
              <Button onClick={saveRole} disabled={!newRole.name.trim()}>افزودن نقش</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ویرایش نقش */}
      <Dialog open={!!editRole} onOpenChange={(o) => !o && setEditRole(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>ویرایش نقش — {editRole?.name}</DialogTitle></DialogHeader>
          {editRole && (
            <div className="space-y-3">
              <Field label="نام نقش"><Input value={editRole.name} onChange={(e) => setEditRole({ ...editRole, name: e.target.value })} maxLength={80} /></Field>
              <Field label="توضیح"><Input value={editRole.description} onChange={(e) => setEditRole({ ...editRole, description: e.target.value })} maxLength={200} /></Field>
              <Field label="سطح">
                <Select value={editRole.level} onValueChange={(v) => setEditRole({ ...editRole, level: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">کاربر سامانه</SelectItem>
                    <SelectItem value="admin">مدیر سامانه</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="دسترسی‌های پیش‌فرض">
                <div className="grid grid-cols-2 gap-2">
                  {SURVEY_PERMS.map((p) => {
                    const permsList = editRole.permissions.split(",").filter(Boolean);
                    return (
                      <label key={p.key} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={permsList.includes(p.key)}
                          onCheckedChange={(v) => {
                            const next = (v as boolean) ? [...permsList, p.key] : permsList.filter((x) => x !== p.key);
                            setEditRole({ ...editRole, permissions: ALL_SURVEY_PERMS.filter((k) => next.includes(k)).join(",") });
                          }}
                        />
                        {p.label}
                      </label>
                    );
                  })}
                </div>
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditRole(null)}>انصراف</Button>
                <Button onClick={updateRole}>ذخیره</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ورود گروهی از اکسل */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>ورود گروهی کاربران از فایل اکسل</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground leading-6">
            ستون‌های قابل قبول (سربرگ فارسی یا انگلیسی): نام کاربری، نام و نام خانوادگی، استان، شماره تماس، سمت، اداره، نقش نظرسنجی
            (admin / operator / data_entry / supervisor / reporter / viewer). رمز اولیه تصادفی ساخته می‌شود و «تغییر رمز اجباری» فعال می‌گردد.
          </p>
          <Input type="file" accept=".xlsx,.xls" onChange={(e) => setImportFile(e.target.files?.[0] ?? null)} />
          {importResult && (
            <div className="rounded-md border p-3 text-xs space-y-1">
              <div>ایجادشده: <b>{faNum(importResult.created)}</b> — ردشده: <b>{faNum(importResult.skipped)}</b></div>
              {importResult.errors.map((e, i) => <div key={i} className="text-destructive">{e}</div>)}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>بستن</Button>
            <Button onClick={doImport} disabled={!importFile}>بارگذاری و ایجاد</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
