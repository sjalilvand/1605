"use client";

// سطح دسترسی فرم‌ها — پورت form_access.html — کدام فرم برای کدام لایه سازمانی دیده شود
import * as React from "react";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, TableWrap, EmptyState } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";
import { LAYER_LABELS, SURVEY_FORMS } from "@/lib/survey";

type Rule = { formKey: string; title: string; shortTitle: string; visibleToProvince: boolean; visibleToDepartment: boolean };

export function SurveyFormAccessTab() {
  const [rules, setRules] = React.useState<Rule[]>([]);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    const d = await apiGet<{ rules: Rule[] }>("/api/survey/form-access");
    setRules(d?.rules ?? []);
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const update = (formKey: string, field: "visibleToProvince" | "visibleToDepartment", value: boolean) => {
    setRules((s) => s.map((r) => (r.formKey === formKey ? { ...r, [field]: value } : r)));
  };

  const save = async () => {
    setSaving(true);
    await apiSend("/api/survey/form-access", "PUT", {
      rules: rules.map((r) => ({ formKey: r.formKey, visibleToProvince: r.visibleToProvince, visibleToDepartment: r.visibleToDepartment })),
    });
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="سطح دسترسی فرم‌ها"
        description="تعیین کنید هر نوع فرم نظرسنجی برای کدام لایهٔ سازمانی (سطح استان یا ادارهٔ استان) قابل مشاهده باشد"
        actions={<button className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-medium text-white disabled:opacity-50" onClick={save} disabled={saving || !rules.length}>{saving ? "در حال ذخیره..." : "ذخیره قواعد"}</button>}
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>فرم نظرسنجی</TableHead>
              {["province", "department"].map((layer) => (
                <TableHead key={layer} className="text-center">{LAYER_LABELS[layer]}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((r) => (
              <TableRow key={r.formKey}>
                <TableCell>
                  <div className="font-medium text-sm">{r.shortTitle}</div>
                  <div className="text-xs text-muted-foreground">{r.title}</div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex justify-center"><Switch checked={r.visibleToProvince} onCheckedChange={(v) => update(r.formKey, "visibleToProvince", v)} aria-label={LAYER_LABELS.province} /></div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex justify-center"><Switch checked={r.visibleToDepartment} onCheckedChange={(v) => update(r.formKey, "visibleToDepartment", v)} aria-label={LAYER_LABELS.department} /></div>
                </TableCell>
              </TableRow>
            ))}
            {rules.length === 0 && (
              <TableRow><TableCell colSpan={3}><EmptyState text="فرمی ثبت نشده است." /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableWrap>
      <p className="text-xs text-muted-foreground">
        کاربرانِ دارای لایه «{LAYER_LABELS.department}» فقط فرم‌هایی را می‌بینند که برای این لایه فعال شده باشد؛ مدیر سامانه همیشه همه فرم‌ها را می‌بیند. پیش‌فرض: هر دو لایه.
      </p>
      {SURVEY_FORMS.length === 0 && <EmptyState />}
    </div>
  );
}
