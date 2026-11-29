"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, JalaliCell, EmptyState } from "@/components/app/common";
import { apiGet, apiSend } from "@/lib/client";
import { SESSION_TYPE_LABELS, APPROVAL_ACTION_LABELS, FOLLOWUP_STATUS_LABELS } from "@/lib/constants";
import { formatJalali, formatMoney } from "@/lib/jalali";
import { surveyFormShort } from "@/lib/survey";

type Detail = {
  id: string;
  type: string;
  status: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  topic: string;
  summary: string | null;
  outcome: string | null;
  recommendation: string | null;
  needsFollowup: boolean;
  rejectionReason: string | null;
  beneficiary: { code: string; firstName: string; lastName: string; phone: string; province: string | null };
  consultant: { fullName: string; personnelCode: string };
  call: { id: string; externalCallId: string | null; phone: string; startedAt: string } | null;
  createdByUser?: { fullName: string } | null;
  approvals: { id: string; action: string; comment: string | null; createdAt: string; user: { fullName: string; role: string } }[];
  followups: { id: string; status: string; dueDate: string; assignedTo?: { fullName: string } }[];
  survey?: { score: number; channel: string; comment: string | null } | null;
  surveyRecord?: { id: string; formKey: string; firstName: string; lastName: string; surveyDate: string; criticism: string; contactOption: { text: string } | null } | null;
  evaluation?: { totalScore: number; strengths: string | null; weaknesses: string | null } | null;
  financialRecords: { id: string; amount: number; status: string; documentNo: string | null; tariff?: { title: string } | null }[];
};

export function SessionDetailDialog({
  sessionId,
  open,
  onClose,
  onChanged,
  role,
  canManageSurvey,
  onAddSurvey,
}: {
  sessionId: string | null;
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
  role: string;
  canManageSurvey?: boolean;
  onAddSurvey?: (prefill: {
    sessionId: string; formKey: string; firstName: string; lastName: string;
    nationalCode?: string; phone: string; provinceName?: string;
    counselor: string; serviceType: string; serviceDate: string;
  }) => void;
}) {
  const [detail, setDetail] = React.useState<Detail | null>(null);
  const [comment, setComment] = React.useState("");
  const [rejectReason, setRejectReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!sessionId) return;
    setDetail(null);
    const d = await apiGet<Detail>(`/api/sessions/${sessionId}`);
    setDetail(d);
  }, [sessionId]);

  React.useEffect(() => {
    if (open) {
      load();
      setComment("");
      setRejectReason("");
    }
  }, [open, load]);

  const canApprove = detail?.status === "PENDING" && ["ADMIN", "CENTER_MANAGER", "SUPERVISOR", "REPORT_MANAGER"].includes(role);

  const approve = async () => {
    if (!sessionId) return;
    setBusy(true);
    const res = await apiSend(`/api/sessions/${sessionId}/approve`, "POST", { comment: comment || null });
    setBusy(false);
    if (res) {
      await load();
      onChanged?.();
    }
  };

  const reject = async () => {
    if (!sessionId) return;
    setBusy(true);
    const res = await apiSend(`/api/sessions/${sessionId}/reject`, "POST", { reason: rejectReason });
    setBusy(false);
    if (res) {
      await load();
      onChanged?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            جزئیات جلسه مشاوره
            {detail && <StatusBadge kind="session" value={detail.status} />}
            {detail && <Badge variant="outline">{SESSION_TYPE_LABELS[detail.type] ?? detail.type}</Badge>}
          </DialogTitle>
        </DialogHeader>
        {!detail ? (
          <EmptyState text="در حال بارگذاری..." />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
              <div className="rounded-md border p-2.5">
                <div className="text-xs text-muted-foreground">مددجو</div>
                <div className="font-medium">{detail.beneficiary.firstName} {detail.beneficiary.lastName}</div>
                <div className="text-xs font-mono" dir="ltr">{detail.beneficiary.phone} — {detail.beneficiary.code}</div>
              </div>
              <div className="rounded-md border p-2.5">
                <div className="text-xs text-muted-foreground">مشاور</div>
                <div className="font-medium">{detail.consultant.fullName}</div>
                <div className="text-xs font-mono" dir="ltr">{detail.consultant.personnelCode}</div>
              </div>
              <div className="rounded-md border p-2.5">
                <div className="text-xs text-muted-foreground">تاریخ و ساعت</div>
                <JalaliCell value={detail.sessionDate} />
                <div className="text-xs" dir="ltr">{detail.startTime} - {detail.endTime}</div>
              </div>
              <div className="rounded-md border p-2.5">
                <div className="text-xs text-muted-foreground">تماس مرتبط</div>
                {detail.call ? (
                  <>
                    <div className="text-xs font-mono" dir="ltr">{detail.call.externalCallId ?? detail.call.phone}</div>
                    <JalaliCell value={detail.call.startedAt} withTime />
                  </>
                ) : (
                  <div className="text-xs text-muted-foreground">بدون تماس تلفنی (حضوری)</div>
                )}
              </div>
            </div>

            <div className="rounded-md border p-3 text-sm space-y-2">
              <div><span className="text-muted-foreground">موضوع: </span><b>{detail.topic}</b></div>
              {detail.summary && <div><span className="text-muted-foreground">خلاصه حرفه‌ای: </span>{detail.summary}</div>}
              {detail.outcome && <div><span className="text-muted-foreground">نتیجه: </span>{detail.outcome}</div>}
              {detail.recommendation && <div><span className="text-muted-foreground">توصیه: </span>{detail.recommendation}</div>}
              <div><span className="text-muted-foreground">نیاز به پیگیری: </span>{detail.needsFollowup ? "بله" : "خیر"}</div>
              {detail.rejectionReason && (
                <div className="text-destructive"><span className="text-muted-foreground">دلیل رد: </span><b>{detail.rejectionReason}</b></div>
              )}
            </div>

            {/* سوابق مالی */}
            {detail.financialRecords.length > 0 && (
              <div className="rounded-md border p-3 text-sm space-y-1.5">
                <h4 className="font-bold text-xs">سوابق مالی (محاسبه بر اساس تعرفه مصوب)</h4>
                {detail.financialRecords.map((f) => (
                  <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>{f.tariff?.title ?? "تعرفه"} — {formatMoney(f.amount)}</span>
                    <span className="flex items-center gap-2">
                      <StatusBadge kind="payment" value={f.status} />
                      {f.documentNo && <span dir="ltr" className="font-mono">{f.documentNo}</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* تاریخچه گردش کار */}
            <div className="rounded-md border p-3">
              <h4 className="font-bold text-xs mb-2">تاریخچه گردش تأیید (ثبت‌شده با نام کاربر و زمان)</h4>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {detail.approvals.map((a) => (
                  <div key={a.id} className="flex items-start gap-2 text-xs border-b pb-2 last:border-0">
                    <Badge variant="outline" className="whitespace-nowrap">{APPROVAL_ACTION_LABELS[a.action] ?? a.action}</Badge>
                    <div className="flex-1">
                      <div><b>{a.user.fullName}</b> <span className="text-muted-foreground">({a.user.role})</span></div>
                      {a.comment && <div className="text-muted-foreground mt-0.5">{a.comment}</div>}
                    </div>
                    <JalaliCell value={a.createdAt} withTime />
                  </div>
                ))}
              </div>
            </div>

            {/* پیگیری‌های متصل */}
            {detail.followups.length > 0 && (
              <div className="rounded-md border p-3 text-xs space-y-1">
                <h4 className="font-bold">پیگیری‌های مرتبط</h4>
                {detail.followups.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2">
                    <span>مسئول: {f.assignedTo?.fullName ?? "—"}</span>
                    <span className="flex items-center gap-2">
                      {FOLLOWUP_STATUS_LABELS[f.status]}
                      <JalaliCell value={f.dueDate} />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* نظرسنجی و ارزیابی ثبت‌شده */}
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border p-3">
                <h4 className="font-bold mb-1">نظرسنجی خدمت (فرم رسمی)</h4>
                {detail?.surveyRecord ? (
                  <div>
                    <div>{surveyFormShort(detail.surveyRecord.formKey)} — {detail.surveyRecord.firstName} {detail.surveyRecord.lastName}</div>
                    <div className="text-muted-foreground mt-0.5 flex items-center gap-1 flex-wrap">
                      وضعیت تماس: {detail.surveyRecord.contactOption?.text ?? "—"} — <JalaliCell value={detail.surveyRecord.surveyDate} />
                    </div>
                    {canManageSurvey && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 h-7"
                        onClick={() => detail.surveyRecord && onAddSurvey?.({
                          sessionId: detail.id,
                          formKey: detail.surveyRecord.formKey,
                          firstName: detail.beneficiary.firstName,
                          lastName: detail.beneficiary.lastName,
                          phone: detail.beneficiary.phone,
                          provinceName: detail.beneficiary.province ?? undefined,
                          counselor: detail.consultant.fullName,
                          serviceType: SESSION_TYPE_LABELS[detail.type] ?? detail.type,
                          serviceDate: formatJalali(detail.sessionDate),
                        })}
                      >
                        مشاهده و ویرایش نظرسنجی
                      </Button>
                    )}
                  </div>
                ) : (
                  <div>
                    <span className="text-muted-foreground">فرم رسمی نظرسنجی برای این خدمت ثبت نشده است.</span>
                    {canManageSurvey && detail && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 h-7"
                        onClick={() => onAddSurvey?.({
                          sessionId: detail.id,
                          formKey: detail.type === "PHONE" ? "tel" : "individual",
                          firstName: detail.beneficiary.firstName,
                          lastName: detail.beneficiary.lastName,
                          phone: detail.beneficiary.phone,
                          provinceName: detail.beneficiary.province ?? undefined,
                          counselor: detail.consultant.fullName,
                          serviceType: SESSION_TYPE_LABELS[detail.type] ?? detail.type,
                          serviceDate: formatJalali(detail.sessionDate),
                        })}
                      >
                        ثبت نظرسنجی خدمت
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <div className="rounded-md border p-3">
                <h4 className="font-bold mb-1">ارزیابی تخصصی</h4>
                {detail?.evaluation ? (
                  <div>
                    امتیاز کل: <b>{detail.evaluation.totalScore.toFixed(2)}</b> از ۵
                    {detail.evaluation.strengths && <div className="text-muted-foreground mt-1">نقاط قوت: {detail.evaluation.strengths}</div>}
                  </div>
                ) : <span className="text-muted-foreground">ثبت نشده</span>}
              </div>
            </div>

            {/* اقدامات گردش کار */}
            {canApprove && (
              <div className="rounded-md border p-3 space-y-3">
                <h4 className="font-bold text-sm">بررسی و تصمیم</h4>
                <Textarea placeholder="یادداشت بررسی (اختیاری برای تأیید)" value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={approve} disabled={busy} className="bg-emerald-600 hover:bg-emerald-700">تأیید جلسه</Button>
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder="دلیل رد (الزامی)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={2} />
                </div>
                <Button variant="destructive" onClick={reject} disabled={busy || !rejectReason.trim()}>رد جلسه</Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
