"use client";

// ابزارهای سمت کلاینت: فراخوانی API، خروجی اکسل و اعلان‌ها
import * as XLSX from "xlsx";
import { toast } from "@/hooks/use-toast";

export type ApiError = { error?: string };

export async function apiGet<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "خطا", description: (data as ApiError)?.error ?? "خطا در دریافت داده", variant: "destructive" });
      if (res.status === 401) window.location.reload();
      return null;
    }
    return data as T;
  } catch {
    toast({ title: "خطای شبکه", description: "ارتباط با سرور برقرار نشد.", variant: "destructive" });
    return null;
  }
}

export async function apiSend<T>(url: string, method: "POST" | "PATCH" | "PUT" | "DELETE", body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({ title: "خطا", description: (data as ApiError)?.error ?? "عملیات ناموفق بود.", variant: "destructive" });
      return null;
    }
    return data as T;
  } catch {
    toast({ title: "خطای شبکه", description: "ارتباط با سرور برقرار نشد.", variant: "destructive" });
    return null;
  }
}

export async function apiUpload<T>(url: string, formData: FormData): Promise<T | null> {
  try {
    const res = await fetch(url, { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "خطا", description: (data as ApiError)?.error ?? "آپلود ناموفق بود.", variant: "destructive" });
      return null;
    }
    return data as T;
  } catch {
    toast({ title: "خطای شبکه", description: "ارتباط با سرور برقرار نشد.", variant: "destructive" });
    return null;
  }
}

// خروجی Excel با ثبت رویداد در لاگ ممیزی (بخش ۱۱ سند)
export async function exportExcel(
  filename: string,
  sheetName: string,
  columns: string[],
  rows: Record<string, unknown>[]
): Promise<void> {
  try {
    const data = rows.map((r) => {
      const obj: Record<string, unknown> = {};
      columns.forEach((c, i) => {
        const key = Object.keys(r)[i];
        obj[c] = r[key] ?? "";
      });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(data, { header: columns });
    ws["!cols"] = columns.map(() => ({ wch: 18 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 30));
    XLSX.writeFile(wb, `${filename}.xlsx`);
    await apiSend("/api/audit-logs", "POST", { entityType: "Report", details: { export: filename, rows: rows.length } });
    toast({ title: "خروجی اکسل", description: `${rows.length} رکورد در فایل «${filename}.xlsx» ذخیره شد.` });
  } catch {
    toast({ title: "خطا", description: "تولید فایل اکسل ناموفق بود.", variant: "destructive" });
  }
}

export function cls(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
