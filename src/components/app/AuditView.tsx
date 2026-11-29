"use client";

import * as React from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, TableWrap, EmptyState, Pagination, JalaliCell } from "@/components/app/common";
import { apiGet } from "@/lib/client";

type Item = {
  id: string; action: string; entityType: string; entityId: string | null; details: string | null; username: string | null; createdAt: string;
};

const ACTION_LABELS: Record<string, string> = {
  CREATE: "ایجاد", UPDATE: "ویرایش", DELETE: "حذف", APPROVE: "تأیید", REJECT: "رد",
  LOGIN: "ورود", LOGOUT: "خروج", IMPORT: "ورود فایل", EXPORT: "دریافت خروجی",
};

export function AuditView() {
  const [items, setItems] = React.useState<Item[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    setLoading(true);
    apiGet<{ total: number; items: Item[] }>(`/api/audit-logs?page=${page}`).then((d) => {
      setItems(d?.items ?? []);
      setTotal(d?.total ?? 0);
      setLoading(false);
    });
  }, [page]);

  return (
    <div>
      <PageHeader
        title="لاگ رخدادها (ممیزی)"
        description="ثبت رویدادهای ورود، ایجاد، ویرایش، تأیید، رد و دریافت خروجی مطابق الزامات حاکمیت داده"
      />
      <TableWrap>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>زمان</TableHead>
              <TableHead>کاربر</TableHead>
              <TableHead>اقدام</TableHead>
              <TableHead>موجودیت</TableHead>
              <TableHead>جزئیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((l) => (
              <TableRow key={l.id}>
                <TableCell><JalaliCell value={l.createdAt} withTime /></TableCell>
                <TableCell className="text-xs">{l.username ?? "—"}</TableCell>
                <TableCell><span className="text-xs rounded-md border bg-muted px-2 py-0.5 whitespace-nowrap">{ACTION_LABELS[l.action] ?? l.action}</span></TableCell>
                <TableCell className="text-xs">{l.entityType}</TableCell>
                <TableCell className="text-xs max-w-80 truncate" dir="ltr">{l.details ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {items.length === 0 && !loading && <EmptyState />}
      </TableWrap>
      <Pagination page={page} pageSize={30} total={total} onPage={setPage} />
    </div>
  );
}
