"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/common";
import { apiSend } from "@/lib/client";
import { toast } from "@/hooks/use-toast";

export type SessionUser = { id: string; username: string; fullName: string; role: string };

export function LoginView({ onLogin }: { onLogin: (u: SessionUser) => void }) {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const user = await apiSend<SessionUser>("/api/auth/login", "POST", { username, password });
    setBusy(false);
    if (user) {
      toast({ title: "خوش آمدید", description: `${user.fullName} عزیز، ورود موفق بود.` });
      onLogin(user);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-bl from-slate-100 via-white to-emerald-50 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-2xl font-bold">مش</div>
          <h1 className="text-2xl font-bold">سامانه یکپارچه مدیریت خدمات مشاوره</h1>
          <p className="text-sm text-muted-foreground">مدیریت تماس‌ها، مشاوران، شیفت‌ها، جلسات، پیگیری و ارزیابی</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">ورود به سامانه</CardTitle>
            <CardDescription>با نام کاربری سازمانی خود وارد شوید.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <Field label="نام کاربری" required>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="مثلاً admin" autoComplete="username" dir="ltr" className="text-left" />
              </Field>
              <Field label="رمز عبور" required>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" dir="ltr" className="text-left" />
              </Field>
              <Button type="submit" className="w-full" disabled={busy || !username || !password}>
                {busy ? "در حال ورود..." : "ورود"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <div className="text-center text-xs text-muted-foreground space-y-1">
          <p>حساب مدیر سامانه نمونه: <span dir="ltr" className="font-mono">admin / admin123</span></p>
          <p>سایر نقش‌ها: reception، consultant، supervisor، followup، survey، finance، shiftmgr، viewer — رمز همه: <span dir="ltr" className="font-mono">123456</span></p>
        </div>
      </div>
    </div>
  );
}
