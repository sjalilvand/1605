"use client";

// آرشیو رکوردهای نظرسنجی — پورت records.html و records.js
// جست‌وجو (نام/کد ملی/تلفن)، فیلتر فرم/استان/شهرستان/وضعیت تماس/بازه تاریخ شمسی، صفحه‌بندی
// ویرایش، چاپ/PDF، حذف (مطابق دسترسی‌ها) و خروجی اکسل با ستون‌های پویا
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Field, TableWrap, EmptyState, SearchInput, Pagination, JalaliDatePicker, faNum } from "@/components/app/common";
import { apiGet, apiSend, exportExcel } from "@/lib/client";
import { NO_ANSWER_LABEL, RATING_LABELS, SURVEY_FORMS, surveyFormBy, surveyFormShort } from "@/lib/survey";
import { formatJalali } from "@/lib/jalali";

type RecordItem = {
  id: string;
  formKey: string;
  firstName: string;
  lastName: string;
  nationalCode: string;
  phone: string;
  surveyDate: string;
  counselor: string;
  serviceType: string;
  serviceDate: string;
  criticism: string;
  supervisorName: string;
  supervisorSignature?: string;
  strengths: string;
  strengthsExtra: string;
  improvement: string;
  improvementExtra: string;
  province: { name: string };
  county: { name: string };
  contactOption: { text: string } | null;
  createdByUser: { fullName: string } | null;
  answers: { questionId: number; questionText: string; valueLabel: string; valueScore: number }[];
  session: { id: string; type: string; beneficiary: { firstName: string; lastName: string; code: string }; consultant: { fullName: string } } | null;
};

type ProvinceRow = { id: number; name: string; counties: { id: number; name: string }[] };
type ContactRow = { id: number; text: string };

export function SurveyRecordsTab({
  perms,
  canSeeForm,
  onEdit,
  refreshKey,
}: {
  perms: string[];
  canSeeForm: (key: string) => boolean;
  onEdit: (recordId: string, formKey: string) => void;
  refreshKey?: number;
}) {
  const [items, setItems] = React.useState<RecordItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [form, setForm] = React.useState("all");
  const [provinceId, setProvinceId] = React.useState("all");
  const [countyId, setCountyId] = React.useState("all");
  const [contactId, setContactId] = React.useState("all");
  const [from, setFrom] = React.useState<Date | null>(null);
  const [to, setTo] = React.useState<Date | null>(null);
  const [mine, setMine] = React.useState(false);
  const [provinces, setProvinces] = React.useState<ProvinceRow[]>([]);
  const [contacts, setContacts] = React.useState<ContactRow[]>([]);
  const [detail, setDetail] = React.useState<RecordItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const pageSize = 20;

  const visibleForms = SURVEY_FORMS.filter((f) => canSeeForm(f.key));
  const hasExport = perms.includes("export");
  const hasDelete = perms.includes("delete");
  const hasEdit = perms.includes("edit");
  const hasPrint = perms.includes("print");

  const queryString = React.useMemo(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (form !== "all") sp.set("form", form);
    if (provinceId !== "all") sp.set("provinceId", provinceId);
    if (countyId !== "all") sp.set("countyId", countyId);
    if (contactId !== "all") sp.set("contactOptionId", contactId);
    if (from) sp.set("from", toJalaliStr(from));
    if (to) sp.set("to", toJalaliStr(to));
    if (mine) sp.set("mine", "1");
    return sp.toString();
  }, [q, form, provinceId, countyId, contactId, from, to, mine]);

  const load = React.useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams(queryString);
    sp.set("page", String(page));
    sp.set("pageSize", String(pageSize));
    const d = await apiGet<{ items: RecordItem[]; total: number }>(`/api/survey/records?${sp.toString()}`);
    setItems(d?.items ?? []);
    setTotal(d?.total ?? 0);
    setLoading(false);
  }, [queryString, page]);

  React.useEffect(() => { load(); }, [load, refreshKey]);
  React.useEffect(() => { setPage(1); }, [queryString]);

  React.useEffect(() => {
    (async () => {
      const loc = await apiGet<{ provinces: ProvinceRow[] }>("/api/survey/locations");
      setProvinces(loc?.provinces ?? []);
      const tpl = await apiGet<{ contacts: ContactRow[] }>("/api/survey/template?activeOnly=1");
      setContacts(tpl?.contacts ?? []);
    })();
  }, []);

  const remove = async (id: string) => {
    if (!window.confirm("حذف این رکورد نظرسنجی قطعی است. مطمئن هستید؟")) return;
    const res = await apiSend(`/api/survey/records/${id}`, "DELETE");
    if (res) load();
  };

  const doExport = async () => {
    // ستون‌های پویا: همه فیلدهای فرم + سؤال‌های فعال فرم انتخابی
    const sp = new URLSearchParams(queryString);
    sp.set("pageSize", "200");
    sp.set("page", "1");
    const rows: RecordItem[] = [];
    let fetched = 0;
    // همه صفحات
    for (;;) {
      const d = await apiGet<{ items: RecordItem[]; total: number }>(`/api/survey/records?${sp.toString()}`);
      if (!d) return;
      rows.push(...d.items);
      fetched = d.total;
      if (rows.length >= d.total || d.items.length === 0) break;
      sp.set("page", String(Math.floor(rows.length / 200) + 1));
    }
    const activeForm = form !== "all" ? surveyFormBy(form) : null;
    const questionColumns = activeForm
      ? (await apiGet<{ questions: { id: number; text: string }[] }>(`/api/survey/template?activeOnly=1&formKey=${form}`))?.questions ?? []
      : [];
    const columns = ["ردیف", "نام", "نام خانوادگی", "کد ملی", "شماره تماس", "استان", "شهرستان", "تاریخ نظرسنجی", "وضعیت تماس", "مشاور", "نوع خدمت", "تاریخ دریافت خدمت", "نقاط قوت", "پیشنهاد بهبود", "کارشناس نظارت", "انتقادات و پیشنهادات", "متصل به جلسه", "ثبت‌کننده", ...questionColumns.map((x) => x.text)];
    const data = rows.map((r, i) => {
      const obj: Record<string, unknown> = {
        "ردیف": i + 1,
        "نام": r.firstName,
        "نام خانوادگی": r.lastName,
        "کد ملی": r.nationalCode,
        "شماره تماس": r.phone,
        "استان": r.province.name,
        "شهرستان": r.county.name,
        "تاریخ نظرسنجی": formatJalali(r.surveyDate),
        "وضعیت تماس": r.contactOption?.text ?? "",
        "مشاور": r.counselor,
        "نوع خدمت": r.serviceType,
        "تاریخ دریافت خدمت": r.serviceDate,
        "نقاط قوت": [r.strengths, r.strengthsExtra].filter(Boolean).join(" "),
        "پیشنهاد بهبود": [r.improvement, r.improvementExtra].filter(Boolean).join(" "),
        "کارشناس نظارت": r.supervisorName,
        "انتقادات و پیشنهادات": r.criticism,
        "متصل به جلسه": r.session ? `${r.session.beneficiary.firstName} ${r.session.beneficiary.lastName} (${r.session.beneficiary.code})` : "",
        "ثبت‌کننده": r.createdByUser?.fullName ?? "",
      };
      if (activeForm) {
        for (const qc of questionColumns) {
          const a = r.answers.find((x) => x.questionId === qc.id);
          obj[qc.text] = a ? `${a.valueLabel} (${a.valueScore})` : NO_ANSWER_LABEL;
        }
      } else {
        obj["فرم"] = surveyFormShort(r.formKey);
        for (const label of RATING_LABELS) obj[label] = "";
        for (const a of r.answers) {
          obj[`سؤال: ${a.questionText.slice(0, 40)}`] = a.valueLabel;
        }
      }
      return obj;
    });
    // بازترتیب کلیدها مطابق ستون‌ها + ستون‌های سؤال همه‌فرم
    const finalColumns = activeForm ? columns : [...columns, ...data.length ? Object.keys(data[0]).filter((k) => k.startsWith("سؤال:") || k === "فرم") : []];
    await exportExcel(`surveys-${new Date().toISOString().slice(0, 10)}`, "نظرسنجی", finalColumns, data.map((d0) => {
      const ordered: Record<string, unknown> = {};
      for (const c of finalColumns) ordered[c] = d0[c] ?? "";
      return ordered;
    }));
  };

  const openPrint = (id: string) => {
    window.open(`/print/survey/${id}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="آرشیو نظرسنجی‌ها"
        description={`جست‌وجو، فیلتر و خروجی رکوردها — مجموع ${faNum(total)} رکورد در دسترس شما`}
        actions={hasExport && <Button variant="outline" onClick={doExport}>خروجی اکسل</Button>}
      />

      {/* فیلترها */}
      <div className="rounded-lg border bg-white p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="جست‌وجو: نام، کد ملی یا تلفن..." />
        <Select value={form} onValueChange={(v) => { setForm(v); setContactId("all"); }}>
          <SelectTrigger><SelectValue placeholder="نوع فرم" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه فرم‌ها</SelectItem>
            {visibleForms.map((f) => <SelectItem key={f.key} value={f.key}>{f.shortTitle}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={provinceId} onValueChange={(v) => { setProvinceId(v); setCountyId("all"); }}>
          <SelectTrigger><SelectValue placeholder="استان" /></SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="all">همه استان‌ها</SelectItem>
            {provinces.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={countyId} onValueChange={setCountyId} disabled={provinceId === "all"}>
          <SelectTrigger><SelectValue placeholder="شهرستان" /></SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="all">همه شهرستان‌ها</SelectItem>
            {(provinces.find((p) => String(p.id) === provinceId)?.counties ?? []).map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={contactId} onValueChange={setContactId}>
          <SelectTrigger><SelectValue placeholder="وضعیت تماس" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه وضعیت‌ها</SelectItem>
            {contacts.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.text}</SelectItem>)}
          </SelectContent>
        </Select>
        <JalaliDatePicker value={from} onChange={setFrom} placeholder="از تاریخ" />
        <JalaliDatePicker value={to} onChange={setTo} placeholder="تا تاریخ" />
        {perms.includes("own_data") && (
          <div className="flex items-center gap-2">
            <Switch checked={mine} onCheckedChange={setMine} id="mine-toggle" />
            <label htmlFor="mine-toggle" className="text-sm">فقط رکوردهای من</label>
          </div>
        )}
      </div>

      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>فرم</TableHead>
              <TableHead>مراجع</TableHead>
              <TableHead>کد ملی</TableHead>
              <TableHead>تماس</TableHead>
              <TableHead>استان / شهرستان</TableHead>
              <TableHead>مشاور</TableHead>
              <TableHead>تاریخ نظرسنجی</TableHead>
              <TableHead>خدمت متصل</TableHead>
              <TableHead className="text-left">عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((r) => (
              <TableRow key={r.id}>
                <TableCell><span className="text-xs rounded-md border bg-muted px-2 py-0.5 whitespace-nowrap">{surveyFormShort(r.formKey)}</span></TableCell>
                <TableCell className="font-medium whitespace-nowrap">{r.firstName} {r.lastName}</TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{r.nationalCode}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{r.contactOption?.text ?? "—"}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{r.province.name} / {r.county.name}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{r.counselor || "—"}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{formatJalali(r.surveyDate)}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {r.session ? `${r.session.beneficiary.firstName} ${r.session.beneficiary.lastName}` : "—"}
                </TableCell>
                <TableCell className="text-left">
                  <div className="flex gap-1 justify-start flex-wrap">
                    <Button variant="outline" size="sm" onClick={() => setDetail(r)}>جزئیات</Button>
                    {hasEdit && <Button variant="outline" size="sm" onClick={() => onEdit(r.id, r.formKey)}>ویرایش</Button>}
                    {hasPrint && <Button variant="outline" size="sm" onClick={() => openPrint(r.id)}>چاپ</Button>}
                    {hasDelete && <Button variant="destructive" size="sm" onClick={() => remove(r.id)}>حذف</Button>}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!loading && items.length === 0 && (
              <TableRow><TableCell colSpan={9}><EmptyState text="رکوردی مطابق فیلترها یافت نشد." /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableWrap>
      <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />

      {/* دیالوگ جزئیات */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>جزئیات نظرسنجی — {detail ? surveyFormShort(detail.formKey) : ""}</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <InfoBox label="مراجع" value={`${detail.firstName} ${detail.lastName}`} />
                <InfoBox label="کد ملی" value={detail.nationalCode} ltr />
                <InfoBox label="تماس" value={detail.contactOption?.text ?? "—"} />
                <InfoBox label="استان / شهرستان" value={`${detail.province.name} / ${detail.county.name}`} />
                <InfoBox label="مشاور" value={detail.counselor || "—"} />
                <InfoBox label="تاریخ نظرسنجی" value={formatJalali(detail.surveyDate)} />
                <InfoBox label="نوع خدمت" value={detail.serviceType || "—"} />
                <InfoBox label="تاریخ دریافت خدمت" value={detail.serviceDate || "—"} />
                <InfoBox label="ثبت‌کننده" value={detail.createdByUser?.fullName ?? "—"} />
              </div>
              {detail.session && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  متصل به خدمت: {detail.session.beneficiary.firstName} {detail.session.beneficiary.lastName} ({detail.session.beneficiary.code}) — مشاور {detail.session.consultant.fullName}
                </div>
              )}
              <div className="rounded-md border p-3">
                <div className="text-xs font-bold mb-2">پاسخ‌های جدول امتیازدهی</div>
                <div className="space-y-1.5">
                  {detail.answers.map((a, i) => (
                    <div key={a.questionId} className="flex items-start justify-between gap-2 text-xs border-b pb-1.5 last:border-0">
                      <span className="flex gap-1.5"><span className="text-muted-foreground">{i + 1}.</span><span>{a.questionText || "سؤال"}</span></span>
                      <span className="font-medium whitespace-nowrap">{a.valueLabel} ({a.valueScore.toLocaleString("fa-IR")})</span>
                    </div>
                  ))}
                </div>
              </div>
              {(detail.strengths || detail.improvement || detail.supervisorName) && (
                <div className="rounded-md border p-3 text-xs space-y-1">
                  {detail.strengths && <div><span className="text-muted-foreground">نقاط قوت: </span>{detail.strengths}{detail.strengthsExtra ? ` — ${detail.strengthsExtra}` : ""}</div>}
                  {detail.improvement && <div><span className="text-muted-foreground">پیشنهاد بهبود: </span>{detail.improvement}{detail.improvementExtra ? ` — ${detail.improvementExtra}` : ""}</div>}
                  {detail.supervisorName && <div><span className="text-muted-foreground">کارشناس نظارت: </span>{detail.supervisorName}{detail.supervisorName ? "" : ""}</div>}
                </div>
              )}
              {detail.criticism && (
                <div className="rounded-md border p-3 text-xs">
                  <div className="font-bold mb-1">انتقادات و پیشنهادات</div>
                  <div className="whitespace-pre-wrap">{detail.criticism}</div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoBox({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-md border p-2.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-sm font-medium ${ltr ? "font-mono" : ""}`} dir={ltr ? "ltr" : undefined}>{value}</div>
    </div>
  );
}

function toJalaliStr(d: Date): string {
  const fmt = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit" });
  const parts = fmt.formatToParts(d);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  return `${get("year")}/${String(get("month")).padStart(2, "0")}/${String(get("day")).padStart(2, "0")}`;
}
