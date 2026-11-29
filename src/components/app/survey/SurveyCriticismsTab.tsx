"use client";

// انتقادات و پیشنهادات — پورت criticisms.html — فهرست نظرسنجی‌هایی که بخش انتقاد دارند
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, TableWrap, EmptyState, Pagination } from "@/components/app/common";
import { apiGet } from "@/lib/client";
import { SURVEY_FORMS, surveyFormShort } from "@/lib/survey";
import { formatJalali } from "@/lib/jalali";

type RecordItem = {
  id: string;
  formKey: string;
  firstName: string;
  lastName: string;
  phone: string;
  criticism: string;
  surveyDate: string;
  province: { name: string };
  county: { name: string };
  contactOption: { text: string } | null;
};

export function SurveyCriticismsTab({ canSeeForm }: { canSeeForm: (key: string) => boolean }) {
  const [items, setItems] = React.useState<RecordItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [form, setForm] = React.useState("all");
  const [detail, setDetail] = React.useState<RecordItem | null>(null);
  const pageSize = 20;

  const load = React.useCallback(async () => {
    const sp = new URLSearchParams({ hasCriticism: "1", page: String(page), pageSize: String(pageSize) });
    if (form !== "all") sp.set("form", form);
    const d = await apiGet<{ items: RecordItem[]; total: number }>(`/api/survey/records?${sp.toString()}`);
    setItems(d?.items ?? []);
    setTotal(d?.total ?? 0);
  }, [page, form]);

  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { setPage(1); }, [form]);

  const visibleForms = SURVEY_FORMS.filter((f) => canSeeForm(f.key));

  return (
    <div className="space-y-4">
      <PageHeader
        title="انتقادات و پیشنهادات"
        description={`نظرات ثبت‌شده در بخش انتقادات همه فرم‌ها — مجموع ${total.toLocaleString("fa-IR")} مورد`}
        actions={
          <Select value={form} onValueChange={setForm}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه فرم‌ها</SelectItem>
              {visibleForms.map((f) => <SelectItem key={f.key} value={f.key}>{f.shortTitle}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>فرم</TableHead>
              <TableHead>مراجع</TableHead>
              <TableHead>تماس</TableHead>
              <TableHead>استان</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead>متن انتقاد/پیشنهاد</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((r) => (
              <TableRow key={r.id}>
                <TableCell><span className="text-xs rounded-md border bg-muted px-2 py-0.5 whitespace-nowrap">{surveyFormShort(r.formKey)}</span></TableCell>
                <TableCell className="font-medium whitespace-nowrap">{r.firstName} {r.lastName}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{r.contactOption?.text ?? "—"}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{r.province.name}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{formatJalali(r.surveyDate)}</TableCell>
                <TableCell className="text-xs max-w-[280px]"><span className="line-clamp-2">{r.criticism}</span></TableCell>
                <TableCell className="text-left"><Button variant="outline" size="sm" onClick={() => setDetail(r)}>مشاهده</Button></TableCell>
              </TableRow>
            ))}
            {items.length === 0 && (
              <TableRow><TableCell colSpan={7}><EmptyState text="انتقاد یا پیشنهادی ثبت نشده است." /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableWrap>
      <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>متن انتقاد/پیشنهاد</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="text-xs text-muted-foreground">
                {detail.firstName} {detail.lastName} — {surveyFormShort(detail.formKey)} — {formatJalali(detail.surveyDate)}
              </div>
              <div className="rounded-md border p-3 whitespace-pre-wrap leading-7">{detail.criticism}</div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
