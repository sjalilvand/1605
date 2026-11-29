"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/common";
import { ROLE_LABELS } from "@/lib/constants";
import { apiSend, cls } from "@/lib/client";
import { LoginView, type SessionUser } from "@/components/app/LoginView";
import { DashboardView } from "@/components/app/DashboardView";
import { BeneficiariesView } from "@/components/app/BeneficiariesView";
import { CallsView } from "@/components/app/CallsView";
import { ConsultantsView } from "@/components/app/ConsultantsView";
import { ShiftsView } from "@/components/app/ShiftsView";
import { SessionsView } from "@/components/app/SessionsView";
import { SessionDetailDialog } from "@/components/app/SessionDetailDialog";
import { FollowupsView } from "@/components/app/FollowupsView";
import { ReferralsView } from "@/components/app/ReferralsView";
import { SurveysView } from "@/components/app/survey/SurveysView";
import type { SurveyPrefill } from "@/components/app/survey/SurveyRecordForm";
import { EvaluationsView } from "@/components/app/EvaluationsView";
import { FinanceView } from "@/components/app/FinanceView";
import { SmsView } from "@/components/app/SmsView";
import { ReportsView } from "@/components/app/ReportsView";
import { UsersView } from "@/components/app/UsersView";
import { SettingsView } from "@/components/app/SettingsView";
import { AuditView } from "@/components/app/AuditView";
import type { SurveyContext } from "@/lib/survey";
import { MODULE_PERMISSIONS } from "@/lib/constants";
import { SURVEY_MODULE_DEFAULTS } from "@/lib/survey";
import {
  LayoutDashboard, Users, PhoneCall, Stethoscope, CalendarClock, MessagesSquare,
  Repeat2, PhoneForwarded, Star, Award, Banknote, MessageSquareText,
  BarChart3, UserCog, Settings2, ScrollText, LogOut, Menu, KeyRound,
} from "lucide-react";

const NAV = [
  { key: "dashboard", label: "داشبورد", icon: LayoutDashboard },
  { key: "beneficiaries", label: "مددجویان", icon: Users },
  { key: "calls", label: "تماس‌ها", icon: PhoneCall },
  { key: "consultants", label: "مشاوران", icon: Stethoscope },
  { key: "shifts", label: "شیفت‌ها", icon: CalendarClock },
  { key: "sessions", label: "جلسات مشاوره", icon: MessagesSquare },
  { key: "followups", label: "پیگیری", icon: Repeat2 },
  { key: "referrals", label: "ارجاع", icon: PhoneForwarded },
  { key: "surveys", label: "نظرسنجی", icon: Star },
  { key: "evaluations", label: "ارزیابی تخصصی", icon: Award },
  { key: "finance", label: "مالی", icon: Banknote },
  { key: "sms", label: "پیامک", icon: MessageSquareText },
  { key: "reports", label: "گزارش‌ها", icon: BarChart3 },
  { key: "users", label: "کاربران", icon: UserCog },
  { key: "settings", label: "تنظیمات", icon: Settings2 },
  { key: "audit", label: "لاگ رخدادها", icon: ScrollText },
];

type Matrix = Record<string, Record<string, boolean>>;

export default function Page() {
  const [user, setUser] = React.useState<(SessionUser & { survey?: SurveyContext }) | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [view, setView] = React.useState("dashboard");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [detailSessionId, setDetailSessionId] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [matrix, setMatrix] = React.useState<Matrix | null>(null);
  const [surveyPrefill, setSurveyPrefill] = React.useState<SurveyPrefill | null>(null);

  // دیالوگ تغییر رمز (اجباری یا اختیاری)
  const [pwOpen, setPwOpen] = React.useState(false);
  const [pwCurrent, setPwCurrent] = React.useState("");
  const [pwNext, setPwNext] = React.useState("");
  const [pwBusy, setPwBusy] = React.useState(false);

  React.useEffect(() => {
    // بررسی اولیه نشست با fetch خام تا از حلقه reload جلوگیری شود
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((u) => {
        setUser(u);
        setAuthLoading(false);
        if (u) {
          // ماتریس دسترسی از دیتابیس — جایگزین مقادیر ثابت
          fetch("/api/permissions", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((m) => setMatrix(m?.matrix ?? null))
            .catch(() => setMatrix(null));
          if (u.survey?.mustChangePassword) setPwOpen(true);
        }
      })
      .catch(() => setAuthLoading(false));
  }, []);

  const logout = async () => {
    await apiSend("/api/auth/logout", "POST");
    setUser(null);
  };

  // کنترل دسترسی پویا — ماتریس دیتابیس، fallback مقادیر پیش‌فرض
  const canAccess = (role: string, module: string): boolean => {
    if (role === "ADMIN") return true;
    if (matrix && matrix[role]) return !!matrix[role][module];
    const defaults = { ...MODULE_PERMISSIONS, ...SURVEY_MODULE_DEFAULTS };
    return (defaults[module] ?? []).includes(role);
  };

  const allowedNav = user ? NAV.filter((n) => canAccess(user.role, n.key)) : [];
  const bump = () => setReloadKey((k) => k + 1);

  const changePassword = async () => {
    setPwBusy(true);
    const res = await apiSend("/api/auth/change-password", "POST", { currentPassword: pwCurrent, newPassword: pwNext });
    setPwBusy(false);
    if (res) {
      setPwOpen(false);
      setPwCurrent("");
      setPwNext("");
      setUser((u) => (u ? { ...u, survey: u.survey ? { ...u.survey, mustChangePassword: false } : undefined } : u));
    }
  };

  // اتصال نظرسنجی از جزئیات جلسه
  const addSurveyFromSession = (prefill: SurveyPrefill) => {
    setDetailSessionId(null);
    setSurveyPrefill(prefill);
    setView("surveys");
    setReloadKey((k) => k + 1);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">در حال بارگذاری سامانه...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLogin={(u) => {
          setUser(u);
          setView("dashboard");
          // دریافت سیاق کامل کاربر (نظرسنجی) و ماتریس دسترسی پس از ورود
          fetch("/api/auth/me", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((full) => {
              if (full) {
                setUser(full);
                if (full.survey?.mustChangePassword) setPwOpen(true);
              }
            })
            .catch(() => undefined);
          fetch("/api/permissions", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((m) => setMatrix(m?.matrix ?? null))
            .catch(() => setMatrix(null));
        }}
      />
    );
  }

  const currentNav = allowedNav.find((n) => n.key === view) ?? allowedNav[0];
  const activeKey = currentNav?.key ?? "dashboard";

  const renderView = () => {
    switch (activeKey) {
      case "dashboard": return <DashboardView role={user.role} />;
      case "beneficiaries": return <BeneficiariesView key={reloadKey} onViewSession={setDetailSessionId} />;
      case "calls": return <CallsView />;
      case "consultants": return <ConsultantsView />;
      case "shifts": return <ShiftsView />;
      case "sessions": return <SessionsView key={reloadKey} role={user.role} onOpenDetail={setDetailSessionId} />;
      case "followups": return <FollowupsView role={user.role} />;
      case "referrals": return <ReferralsView />;
      case "surveys": return (
        <SurveysView
          key={reloadKey}
          survey={user.survey ?? null}
          prefill={surveyPrefill}
          onPrefillConsumed={() => setSurveyPrefill(null)}
        />
      );
      case "evaluations": return <EvaluationsView />;
      case "finance": return <FinanceView />;
      case "sms": return <SmsView />;
      case "reports": return <ReportsView />;
      case "users": return <UsersView />;
      case "settings": return <SettingsView />;
      case "audit": return <AuditView />;
      default: return <DashboardView role={user.role} />;
    }
  };

  const navList = (
    <nav className="flex flex-col gap-0.5">
      {allowedNav.map((n) => {
        const Icon = n.icon;
        return (
          <button
            key={n.key}
            onClick={() => { setView(n.key); setMobileOpen(false); }}
            className={cls(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors text-right",
              activeKey === n.key ? "bg-emerald-600 text-white font-medium" : "hover:bg-accent text-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {n.label}
          </button>
        );
      })}
    </nav>
  );

  const mustChange = !!user.survey?.mustChangePassword;

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-3 sm:px-5 h-14">
          <div className="flex items-center gap-3 min-w-0">
            {/* ناوبری موبایل */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="lg:hidden" aria-label="باز کردن منو">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 overflow-y-auto p-3">
                <div className="font-bold text-sm mb-3 px-2">منوی سامانه</div>
                {navList}
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white hidden sm:flex items-center justify-center text-sm font-bold">مش</div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-4 truncate">سامانه یکپارچه مدیریت خدمات مشاوره</div>
                <div className="text-xs text-muted-foreground">
                  {ROLE_LABELS[user.role] ?? user.role}
                  {user.survey?.mustChangePassword ? " — تغییر رمز اجباری" : ""}
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-sm hidden sm:block">{user.fullName}</div>
            <Button variant="outline" size="sm" onClick={() => setPwOpen(true)}>
              <KeyRound className="h-4 w-4 ml-1" />
              تغییر رمز
            </Button>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="h-4 w-4 ml-1" />
              خروج
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden lg:block w-56 shrink-0 border-l bg-white p-3 sticky top-14 self-start h-[calc(100vh-3.5rem)] overflow-y-auto">
          {navList}
        </aside>
        <main className="flex-1 min-w-0 p-3 sm:p-5">
          {renderView()}
        </main>
      </div>

      <footer className="mt-auto border-t bg-white py-3 text-center text-xs text-muted-foreground">
        سامانه یکپارچه مدیریت خدمات مشاوره — نسخه ۱.۱ | تماس‌ها، جلسات، نظرسنجی چندفرمی، پیگیری و گزارش‌ها
      </footer>

      <SessionDetailDialog
        sessionId={detailSessionId}
        open={!!detailSessionId}
        onClose={() => setDetailSessionId(null)}
        onChanged={bump}
        role={user.role}
        canManageSurvey={!!user.survey && (user.survey.level === "admin" || user.survey.perms.includes("edit"))}
        onAddSurvey={addSurveyFromSession}
      />

      {/* دیالوگ تغییر رمز — با قید اجباری تا بسته نشود */}
      <Dialog open={pwOpen} onOpenChange={(o) => { if (!o && !mustChange) setPwOpen(false); }}>
        <DialogContent className={mustChange ? "[&>button]:hidden" : ""}>
          <DialogHeader>
            <DialogTitle>{mustChange ? "تغییر رمز اجباری در اولین ورود" : "تغییر رمز عبور"}</DialogTitle>
          </DialogHeader>
          {mustChange && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              برای ادامهٔ کار باید رمز عبور خود را تغییر دهید.
            </p>
          )}
          <Field label="رمز عبور فعلی" required>
            <Input type="password" value={pwCurrent} onChange={(e) => setPwCurrent(e.target.value)} dir="ltr" className="text-left" autoComplete="current-password" />
          </Field>
          <Field label="رمز عبور جدید" required hint="حداقل ۶ نویسه">
            <Input type="password" value={pwNext} onChange={(e) => setPwNext(e.target.value)} dir="ltr" className="text-left" autoComplete="new-password" />
          </Field>
          <div className="flex justify-end gap-2">
            {!mustChange && <Button variant="outline" onClick={() => setPwOpen(false)}>انصراف</Button>}
            <Button onClick={changePassword} disabled={pwBusy || !pwCurrent || pwNext.length < 6}>
              {pwBusy ? "در حال ذخیره..." : "تغییر رمز"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
