// ثابت‌ها و برچسب‌های فارسی سامانه مدیریت خدمات مشاوره

export const ROLES = {
  ADMIN: "ADMIN",
  CENTER_MANAGER: "CENTER_MANAGER",
  RECEPTION: "RECEPTION",
  CONSULTANT: "CONSULTANT",
  SHIFT_MANAGER: "SHIFT_MANAGER",
  SUPERVISOR: "SUPERVISOR",
  FOLLOWUP_EXPERT: "FOLLOWUP_EXPERT",
  SURVEY_EXPERT: "SURVEY_EXPERT",
  FINANCE: "FINANCE",
  REPORT_MANAGER: "REPORT_MANAGER",
} as const;

export type Role = keyof typeof ROLES;

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدیر سامانه",
  CENTER_MANAGER: "مدیر مرکز",
  RECEPTION: "مسئول پذیرش",
  CONSULTANT: "مشاور",
  SHIFT_MANAGER: "مسئول شیفت",
  SUPERVISOR: "ناظر تخصصی",
  FOLLOWUP_EXPERT: "کارشناس پیگیری",
  SURVEY_EXPERT: "کارشناس نظرسنجی",
  FINANCE: "مسئول مالی",
  REPORT_MANAGER: "مدیر گزارش‌ها",
};

export const CALL_STATUS_LABELS: Record<string, string> = {
  ANSWERED: "پاسخ‌داده‌شده",
  NO_ANSWER: "بی‌پاسخ",
  ABANDONED: "قطع‌شده",
  BUSY: "اشغال",
  FAILED: "ناموفق",
};

export const CALL_DIRECTION_LABELS: Record<string, string> = {
  INBOUND: "ورودی",
  OUTBOUND: "خروجی",
};

export const SESSION_TYPE_LABELS: Record<string, string> = {
  PHONE: "تلفنی",
  IN_PERSON: "حضوری",
  FOLLOWUP: "پیگیری",
  EXTRA: "تکمیلی",
  REFERRAL: "ارجاعی",
};

export const SESSION_STATUS_LABELS: Record<string, string> = {
  PENDING: "در انتظار تأیید",
  APPROVED: "تأییدشده",
  REJECTED: "ردشده",
};

export const BENEFICIARY_STATUS_LABELS: Record<string, string> = {
  OPEN: "باز",
  CLOSED: "بسته‌شده",
  SUSPENDED: "معلق",
};

export const FOLLOWUP_STATUS_LABELS: Record<string, string> = {
  PENDING: "در انتظار",
  SCHEDULED: "زمان‌بندی‌شده",
  IN_PROGRESS: "در حال پیگیری",
  CONTACTED: "تماس برقرار شد",
  NO_ANSWER: "پاسخگو نبود",
  NEEDS_SESSION: "نیازمند جلسه مجدد",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغوشده",
};

export const FOLLOWUP_ACTION_LABELS: Record<string, string> = {
  CALL: "تماس تلفنی",
  SMS: "ارسال پیامک",
  SESSION: "جلسه مجدد",
  OTHER: "سایر اقدام",
};

export const PRIORITY_LABELS: Record<string, string> = {
  LOW: "کم",
  MEDIUM: "متوسط",
  HIGH: "زیاد",
};

export const REFERRAL_STATUS_LABELS: Record<string, string> = {
  NEW: "جدید",
  ACCEPTED: "پذیرفته‌شده",
  COMPLETED: "تکمیل‌شده",
  REJECTED: "ردشده",
};

export const SURVEY_CHANNEL_LABELS: Record<string, string> = {
  PHONE: "تلفنی",
  SMS: "پیامکی",
  SYSTEM: "سیستمی",
};

export const SMS_KIND_LABELS: Record<string, string> = {
  REMINDER: "یادآوری جلسه",
  SURVEY_INVITE: "دعوت به نظرسنجی",
  CUSTOM: "سفارشی",
};

export const SMS_STATUS_LABELS: Record<string, string> = {
  PENDING: "در صف ارسال",
  SENT: "ارسال‌شده",
  FAILED: "ناموفق",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: "پرداخت‌نشده",
  PAID: "پرداخت‌شده",
  CANCELLED: "ابطال‌شده",
};

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: "تمام‌وقت",
  PART_TIME: "نیمه‌وقت",
  CONTRACT: "قراردادی",
};

export const APPROVAL_ACTION_LABELS: Record<string, string> = {
  SUBMIT: "ثبت اولیه",
  APPROVE: "تأیید",
  REJECT: "رد",
  RESUBMIT: "ثبت مجدد",
};

export const SERVICE_TYPE_LABELS: Record<string, string> = {
  PHONE: "مشاوره تلفنی",
  IN_PERSON: "مشاوره حضوری",
  FOLLOWUP: "پیگیری",
  EXTRA: "خدمت تکمیلی",
};

export const SYSTEM_TYPE_LABELS: Record<string, string> = {
  S165: "سامانه ۱۶۵",
  NAVATEL: "نواتل",
  OTHER: "سایر",
};

export const WEEKDAY_LABELS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

// نقش‌های مجاز برای هر ماژول — اصل RBAC سند (بخش ۱۰)
export const MODULE_PERMISSIONS: Record<string, string[]> = {
  dashboard: Object.keys(ROLES),
  beneficiaries: ["ADMIN", "CENTER_MANAGER", "RECEPTION", "CONSULTANT", "SHIFT_MANAGER", "FOLLOWUP_EXPERT", "SUPERVISOR", "SURVEY_EXPERT", "REPORT_MANAGER"],
  calls: ["ADMIN", "CENTER_MANAGER", "RECEPTION", "CONSULTANT", "SHIFT_MANAGER", "REPORT_MANAGER"],
  consultants: ["ADMIN", "CENTER_MANAGER", "SHIFT_MANAGER", "REPORT_MANAGER"],
  shifts: ["ADMIN", "CENTER_MANAGER", "SHIFT_MANAGER"],
  sessions: ["ADMIN", "CENTER_MANAGER", "RECEPTION", "CONSULTANT", "SUPERVISOR", "REPORT_MANAGER"],
  approvals: ["ADMIN", "CENTER_MANAGER", "SUPERVISOR", "REPORT_MANAGER"],
  followups: ["ADMIN", "CENTER_MANAGER", "FOLLOWUP_EXPERT", "RECEPTION", "CONSULTANT", "REPORT_MANAGER"],
  referrals: ["ADMIN", "CENTER_MANAGER", "CONSULTANT", "RECEPTION", "FOLLOWUP_EXPERT"],
  surveys: ["ADMIN", "CENTER_MANAGER", "SURVEY_EXPERT", "REPORT_MANAGER"],
  evaluations: ["ADMIN", "CENTER_MANAGER", "SUPERVISOR", "REPORT_MANAGER"],
  finance: ["ADMIN", "CENTER_MANAGER", "FINANCE", "REPORT_MANAGER"],
  sms: ["ADMIN", "CENTER_MANAGER", "SURVEY_EXPERT", "FOLLOWUP_EXPERT", "RECEPTION"],
  reports: Object.keys(ROLES),
  users: ["ADMIN"],
  settings: ["ADMIN", "SHIFT_MANAGER"],
  audit: ["ADMIN"],
};

export function canAccess(role: string, module: string): boolean {
  const allowed = MODULE_PERMISSIONS[module];
  if (!allowed) return false;
  return allowed.includes(role);
}
