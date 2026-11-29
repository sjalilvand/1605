"use client";

// نمای نظرسنجی — پورت کامل منوی «فرم‌های نظرسنجی» سامانه مبنا
// داشبورد + ثبت سه فرم + آرشیو + انتقادات + مدیریت الگو + سطح دسترسی فرم‌ها + کلیدهای وب‌سرویس
import * as React from "react";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/app/common";
import { cls } from "@/lib/client";
import type { SurveyContext } from "@/lib/survey";
import { SURVEY_FORMS, surveyFormBy } from "@/lib/survey";
import { SurveyDashboardTab } from "./SurveyDashboardTab";
import { SurveyRecordsTab } from "./SurveyRecordsTab";
import { SurveyRecordForm, type SurveyPrefill } from "./SurveyRecordForm";
import { SurveyTemplateTab } from "./SurveyTemplateTab";
import { SurveyFormAccessTab } from "./SurveyFormAccessTab";
import { SurveyApiKeysTab } from "./SurveyApiKeysTab";
import { SurveyCriticismsTab } from "./SurveyCriticismsTab";

type Tab =
  | "dashboard"
  | "form_tel"
  | "form_individual"
  | "form_group"
  | "records"
  | "criticisms"
  | "template"
  | "form_access"
  | "api_keys";

export function SurveysView({
  survey,
  prefill,
  onPrefillConsumed,
}: {
  survey: SurveyContext | null;
  prefill?: SurveyPrefill | null;
  onPrefillConsumed?: () => void;
}) {
  const isAdmin = survey?.level === "admin";
  const perms = survey?.perms ?? [];
  const canSeeForm = (key: string) => !!survey && survey.visibleForms.includes(key);

  const [tab, setTab] = React.useState<Tab>("dashboard");
  const [editId, setEditId] = React.useState<string | null>(null);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [formKey, setFormKey] = React.useState<string>("tel");

  // پیش‌پرکردن از جلسه خدمت — باز شدن مستقیم فرم
  React.useEffect(() => {
    if (prefill) {
      const key = prefill.formKey && surveyFormBy(prefill.formKey) ? prefill.formKey : "tel";
      setFormKey(key);
      setEditId(null);
      setTab(`form_${key}` as Tab);
      setRefreshKey((k) => k + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  // اگر پیش‌پرکردن مصرف شد، والد را خبر کن
  React.useEffect(() => {
    if (prefill && tab.startsWith("form_")) {
      const t = setTimeout(() => onPrefillConsumed?.(), 300);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, prefill]);

  if (!survey) return <EmptyState text="دسترسی به ماژول نظرسنجی برای نقش شما تعریف نشده است." />;

  const TABS: { key: Tab; label: string }[] = [
    { key: "dashboard", label: "داشبورد" },
    ...SURVEY_FORMS.filter((f) => canSeeForm(f.key)).map((f) => ({ key: `form_${f.key}` as Tab, label: `ثبت ${f.shortTitle}` })),
    ...(perms.includes("view") ? [{ key: "records" as Tab, label: "آرشیو" }] : []),
    ...(perms.includes("view") ? [{ key: "criticisms" as Tab, label: "انتقادات" }] : []),
    ...(isAdmin ? [{ key: "template" as Tab, label: "مدیریت الگو" }] : []),
    ...(isAdmin ? [{ key: "form_access" as Tab, label: "سطح دسترسی فرم‌ها" }] : []),
    ...(isAdmin ? [{ key: "api_keys" as Tab, label: "کلیدهای وب‌سرویس" }] : []),
  ];

  const openForm = (key: string, id?: string | null) => {
    setFormKey(key);
    setEditId(id ?? null);
    setTab(`form_${key}` as Tab);
  };

  const onFormSaved = () => {
    setEditId(null);
    setRefreshKey((k) => k + 1);
    setTab("records");
  };

  return (
    <div>
      <PageHeader
        title="نظرسنجی خدمات"
        description="ثبت، ویرایش، گزارش‌گیری و تحلیل فرم‌های رضایت‌سنجی مراجعین — تلفنی، فردی و گروهی"
        actions={
          tab.startsWith("form_") ? (
            <Button variant="outline" onClick={() => { setEditId(null); setTab("records"); }}>بازگشت به آرشیو</Button>
          ) : undefined
        }
      />

      {/* نوار تب‌ها */}
      <div className="flex flex-wrap gap-1.5 mb-4 rounded-lg border bg-white p-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); if (!t.key.startsWith("form_")) setEditId(null); }}
            className={cls(
              "rounded-md px-3 py-1.5 text-sm transition-colors whitespace-nowrap",
              tab === t.key ? "bg-emerald-600 text-white font-medium" : "hover:bg-accent"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* محتوا */}
      {tab === "dashboard" && <SurveyDashboardTab />}
      {tab === "records" && (
        <SurveyRecordsTab
          perms={perms}
          canSeeForm={canSeeForm}
          refreshKey={refreshKey}
          onEdit={(id, key) => openForm(key, id)}
        />
      )}
      {tab === "criticisms" && <SurveyCriticismsTab canSeeForm={canSeeForm} />}
      {tab === "template" && <SurveyTemplateTab />}
      {tab === "form_access" && <SurveyFormAccessTab />}
      {tab === "api_keys" && <SurveyApiKeysTab />}
      {tab.startsWith("form_") && (
        <SurveyRecordForm
          key={`${tab}-${editId ?? "new"}-${refreshKey}`}
          formKey={formKey}
          editId={editId}
          prefill={prefill}
          onSaved={onFormSaved}
          onCancel={() => { setEditId(null); setTab("records"); }}
        />
      )}
    </div>
  );
}
