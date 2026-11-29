"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PageHeader, Field, StatusBadge, Pagination, TableWrap, EmptyState, JalaliCell, JalaliDatePicker, faNum } from "@/components/app/common";
import { BeneficiaryPicker, useReference, useUsers, type BeneficiaryRef } from "@/components/app/reference";
import { apiGet, apiSend } from "@/lib/client";
import { FOLLOWUP_STATUS_LABELS, FOLLOWUP_ACTION_LABELS, PRIORITY_LABELS } from "@/lib/constants";
import { TriangleAlert } from "lucide-react";

type Item = {
  id: string; dueDate: string; priority: string; actionType: string; status: string; result: string | null; notes: string | null;
  beneficiary: { id: string; code: string; firstName: string; lastName: string; phone: string };
  assignedTo: { id: string; fullName: string };
  session?: { id: string; topic: string; type: string } | null;
};

export function FollowupsView({ role }: { role: string }) {
  const { users } = useUsers();
  const [items, setItems] = React.useState<Item[]>([]);
  const [total, setTotal] = React.useState(0);
  const [overdueCount, setOverdueCount] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState("");
  const [priority, setPriority] = React.useState("");
  const [assignedToId, setAssignedToId] = React.useState("");
  const [overdueOnly, setOverdueOnly] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [formOpen, setFormOpen] = React.useState(false);
  const [b, setB] = React.useState<BeneficiaryRef | null>(null);
  const [form, setForm] = React.useState({ assignedToId: "", priority: "MEDIUM", actionType: "CALL", notes: "" });
  const [due, setDue] = React.useState<Date | null>(null);
  const [resultOpen, setResultOpen] = React.useState<Item | null>(null);
  const [resultForm, setResultForm] = React.useState({ status: "CONTACTED", result: "" });

  const load = React.useCallback(async () => {
    setLoading(true);
    const data = await apiGet<{ total: number; overdueCount: number; items: Item[] }>(
      `/api/followups?status=${status}&priority=${priority}&assignedToId=${assignedToId}&overdue=${overdueOnly ? "1" : ""}&page=${page}&pageSize=15`
    );
    setItems(data?.items ?? []);
    setTotal(data?.total ?? 0);
    setOverdueCount(data?.overdueCount ?? 0);
    setLoading(false);
  }, [status, priority, assignedToId, overdueOnly, page]);

  React.useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!b || !due) return;
    const res = await apiSend("/api/followups", "POST", { ...form, beneficiaryId: b.id, dueDate: due.toISOString() });
    if (res) {
      setFormOpen(false);
      setB(null);
      setDue(null);
      load();
    }
  };

  const saveResult = async () => {
    if (!resultOpen) return;
    const res = await apiSend(`/api/followups/${resultOpen.id}`, "PATCH", resultForm);
    if (res) {
      setResultOpen(null);
      load();
    }
  };

  const canCreate = ["ADMIN", "CENTER_MANAGER", "FOLLOWUP_EXPERT", "RECEPTION", "CONSULTANT"].includes(role);

  return (
    <div>
      <PageHeader
        title="مدیریت پیگیری"
        description="وظایف پیگیری با مسئول، موعد، اولویت و هشدار خودکار موارد معوق"
        actions={canCreate && <Button onClick={() => setFormOpen(true)}>ایجاد وظیفه پیگیری</Button>}
      />

      {overdueCount > 0 && (
        <Alert className="mb-3 border-red-300 bg-red-50">
          <TriangleAlert className="h-4 w-4 text-red-600" />
          <AlertTitle className="text-red-800">هشدار موارد معوق</AlertTitle>
          <AlertDescription className="text-red-800">{faNum(overdueCount)} وظیفه پیگیری از موعد گذشته و هنوز تکمیل نشده است.</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2 mb-3">
        <Select value={status} onValueChange={(v) => { setStatus(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="وضعیت" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه وضعیت‌ها</SelectItem>
            {Object.entries(FOLLOWUP_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priority} onValueChange={(v) => { setPriority(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-36"><SelectValue placeholder="اولویت" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={assignedToId} onValueChange={(v) => { setAssignedToId(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="مسئول پیگیری" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.fullName}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => { setOverdueOnly(e.target.checked); setPage(1); }} />
          فقط موارد معوق
        </label>
      </div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>مددجو</TableHead>
              <TableHead>مسئول</TableHead>
              <TableHead>موعد</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>اولویت</TableHead>
              <TableHead>نوع اقدام</TableHead>
              <TableHead>نتیجه</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((f) => {
              const isOverdue = new Date(f.dueDate) < new Date() && !["COMPLETED", "CANCELLED"].includes(f.status);
              return (
                <TableRow key={f.id} className={isOverdue ? "bg-red-50/50" : ""}>
                  <TableCell>
                    <div className="text-sm font-medium">{f.beneficiary.firstName} {f.beneficiary.lastName}</div>
                    <div className="text-xs text-muted-foreground font-mono" dir="ltr">{f.beneficiary.phone}</div>
                  </TableCell>
                  <TableCell className="text-xs">{f.assignedTo.fullName}</TableCell>
                  <TableCell>
                    <JalaliCell value={f.dueDate} />
                    {isOverdue && <div className="text-xs text-destructive font-bold">معوق</div>}
                  </TableCell>
                  <TableCell><StatusBadge kind="followup" value={f.status} /></TableCell>
                  <TableCell><StatusBadge kind="priority" value={f.priority} /></TableCell>
                  <TableCell className="text-xs">{FOLLOWUP_ACTION_LABELS[f.actionType] ?? f.actionType}</TableCell>
                  <TableCell className="text-xs max-w-40 truncate">{f.result ?? "—"}</TableCell>
                  <TableCell className="text-left">
                    <Button variant="outline" size="sm" onClick={() => { setResultOpen(f); setResultForm({ status: f.status === "PENDING" ? "CONTACTED" : f.status, result: f.result ?? "" }); }}>ثبت نتیجه</Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {items.length === 0 && !loading && <EmptyState />}
      </TableWrap>
      <Pagination page={page} pageSize={15} total={total} onPage={setPage} />

      {/* فرم ایجاد وظیفه */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>ایجاد وظیفه پیگیری</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Field label="مددجو" required><BeneficiaryPicker value={b} onChange={setB} /></Field>
            </div>
            <Field label="مسئول پیگیری" required hint="کاربر مسئول در فهرست کاربران سامانه">
              <Select value={form.assignedToId} onValueChange={(v) => setForm({ ...form, assignedToId: v })}>
                <SelectTrigger><SelectValue placeholder="انتخاب مسئول" /></SelectTrigger>
                <SelectContent>
                  {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.fullName} — {u.role}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="موعد انجام" required>
              <JalaliDatePicker value={due} onChange={setDue} />
            </Field>
            <Field label="اولویت">
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="نوع اقدام">
              <Select value={form.actionType} onValueChange={(v) => setForm({ ...form, actionType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(FOLLOWUP_ACTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="یادداشت"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>انصراف</Button>
            <Button onClick={submit} disabled={!b || !form.assignedToId || !due}>ایجاد وظیفه</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ثبت نتیجه */}
      <Dialog open={!!resultOpen} onOpenChange={(o) => !o && setResultOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>ثبت نتیجه پیگیری</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Field label="وضعیت جدید">
              <Select value={resultForm.status} onValueChange={(v) => setResultForm({ ...resultForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(FOLLOWUP_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="نتیجه و شرح اقدام">
              <Textarea value={resultForm.result} onChange={(e) => setResultForm({ ...resultForm, result: e.target.value })} rows={3} placeholder="مثلاً تماس برقرار شد، مددجو برای جلسه مجدد موافقت کرد." />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setResultOpen(null)}>انصراف</Button>
              <Button onClick={saveResult}>ذخیره نتیجه</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
