// ثابت‌های سامانه نظرسنجی — پورت کامل forms_registry.py و constants.py سامانه مبنا
// مشترک بین کلاینت و سرور

// ── فرم‌های نظرسنجی (عین SURVEY_FORMS سامانه مبنا) ──
export type SurveyFormDef = {
  key: string;
  title: string;
  shortTitle: string;
  subjectLabel: string;
  phoneLabel: string;
  serviceDateLabel: string;
  section4Title: string;
  hasStrengths: boolean;
  overallQuestion: string;
};

export const SURVEY_FORMS: SurveyFormDef[] = [
  {
    key: "tel",
    title: "فرم رضایت‌سنجی مراجعین مشاوره تلفنی",
    shortTitle: "مشاورهٔ تلفنی",
    subjectLabel: "مشخصات مصاحبه‌شونده",
    phoneLabel: "شماره تماس",
    serviceDateLabel: "تاریخ دریافت خدمت (شمسی)",
    section4Title: "نقاط قوت، پیشنهاد بهبود و نظارت حرفه‌ای",
    hasStrengths: true,
    overallQuestion: "رضایت کلی از جلسه مشاوره",
  },
  {
    key: "individual",
    title: "فرم ثبت نظرسنجی مراجعین خدمات مشاوره فردی",
    shortTitle: "مشاورهٔ فردی",
    subjectLabel: "مشخصات مراجع",
    phoneLabel: "شماره تماس مراجع",
    serviceDateLabel: "تاریخ دریافت خدمت",
    section4Title: "نظارت حرفه‌ای",
    hasStrengths: false,
    overallQuestion: "به طور کلی رضایت شما از کیفیت کلی جلسه مشاوره چقدر بود؟",
  },
  {
    key: "group",
    title: "فرم ثبت نظرسنجی خدمات مشاوره گروهی",
    shortTitle: "مشاورهٔ گروهی",
    subjectLabel: "مشخصات مراجع",
    phoneLabel: "شماره تماس مراجع",
    serviceDateLabel: "تاریخ دریافت خدمت",
    section4Title: "نظارت حرفه‌ای",
    hasStrengths: false,
    overallQuestion: "از نحوه مدیریت جلسه و تسلط مشاور بر موضوع چقدر رضایت داشتید؟",
  },
];

export const DEFAULT_FORM_KEY = "tel";

export function surveyFormBy(key: string | null | undefined): SurveyFormDef | null {
  if (!key) return null;
  return SURVEY_FORMS.find((f) => f.key === key) ?? null;
}

export function surveyFormTitle(key: string | null | undefined): string {
  return surveyFormBy(key)?.title ?? (key || "");
}

export function surveyFormShort(key: string | null | undefined): string {
  return surveyFormBy(key)?.shortTitle ?? (key || "");
}

// ── طیف امتیازدهی (عین RATING_OPTIONS) ──
export const RATING_OPTIONS: { score: number; label: string }[] = [
  { score: 5, label: "خیلی زیاد" },
  { score: 4, label: "زیاد" },
  { score: 3, label: "متوسط" },
  { score: 2, label: "کم" },
  { score: 1, label: "خیلی کم" },
];

export const RATING_LABELS = RATING_OPTIONS.map((o) => o.label);
export const NO_ANSWER_LABEL = "بدون پاسخ";
// گزینه‌های راضی برای «درصد رضایت» — دو گزینه بالای مقیاس
export const SATISFIED_LABELS = ["خیلی زیاد", "زیاد"];

// ── سطوح دسترسی ماژول نظرسنجی (عین PERMISSIONS) ──
export const SURVEY_PERMS: { key: string; label: string }[] = [
  { key: "view", label: "مشاهده داشبورد و آرشیو" },
  { key: "edit", label: "ثبت و ویرایش فرم" },
  { key: "print", label: "چاپ و PDF" },
  { key: "export", label: "خروجی اکسل" },
  { key: "delete", label: "حذف رکورد" },
  { key: "own_data", label: "فقط داده‌های خودش را ببیند" },
];

export const SURVEY_PERM_LABELS: Record<string, string> = Object.fromEntries(
  SURVEY_PERMS.map((p) => [p.key, p.label])
);

export const ALL_SURVEY_PERMS = SURVEY_PERMS.map((p) => p.key);

// ── نقش‌های سیستمی نظرسنجی (عین ۶ نقش) + دسترسی پیش‌فرض ──
export const SURVEY_ROLE_DEFS = [
  { key: "admin", name: "مدیر", description: "همهٔ دسترسی‌ها + مدیریت کاربران و الگو", level: "admin", permissions: "view,edit,print,export,delete", isSystem: true, displayOrder: 1 },
  { key: "operator", name: "کارشناس نظرسنجی", description: "ثبت و ویرایش فرم، چاپ و خروجی اکسل", level: "user", permissions: "view,edit,print,export", isSystem: true, displayOrder: 2 },
  { key: "data_entry", name: "ورود داده", description: "ثبت و ویرایش فرم و چاپ", level: "user", permissions: "view,edit,print", isSystem: true, displayOrder: 3 },
  { key: "supervisor", name: "ناظر حرفه‌ای", description: "ثبت و ویرایش فرم و چاپ (نظارت حرفه‌ای)", level: "user", permissions: "view,edit,print", isSystem: true, displayOrder: 4 },
  { key: "reporter", name: "گزارش‌گیر", description: "مشاهده، چاپ و خروجی اکسل (ثبت ندارد)", level: "user", permissions: "view,print,export", isSystem: true, displayOrder: 5 },
  { key: "viewer", name: "مشاهده‌گر", description: "فقط مشاهدهٔ داشبورد و آرشیو", level: "user", permissions: "view", isSystem: true, displayOrder: 6 },
];

// نگاشت نقش‌های اصلی سامانه به نقش نظرسنجی (یک‌بار در seed اعمال می‌شود)
export const SURVEY_ROLE_MAP: Record<string, string> = {
  ADMIN: "admin",
  SURVEY_EXPERT: "operator",
  RECEPTION: "data_entry",
  SUPERVISOR: "supervisor",
  REPORT_MANAGER: "reporter",
  CENTER_MANAGER: "operator",
  FOLLOWUP_EXPERT: "viewer",
  FINANCE: "viewer",
  CONSULTANT: "viewer",
  SHIFT_MANAGER: "viewer",
};

export const SURVEY_LEVEL_LABELS: Record<string, string> = {
  admin: "مدیر سامانه",
  user: "کاربر سامانه",
};

export const LAYER_LABELS: Record<string, string> = {
  province: "سطح استان",
  department: "ادارهٔ استان",
};

// ── ماژول‌های نظرسنجی برای ماتریس گرافیکی دسترسی ──
export const SURVEY_MODULE_LABELS: Record<string, string> = {
  survey: "نظرسنجی (منوی اصلی)",
  survey_form_tel: "فرم مشاوره تلفنی",
  survey_form_individual: "فرم مشاوره فردی",
  survey_form_group: "فرم مشاوره گروهی",
  survey_records: "آرشیو نظرسنجی",
  survey_criticisms: "انتقادات و پیشنهادات",
  survey_template: "مدیریت الگوی فرم",
  survey_form_access: "سطح دسترسی فرم‌ها",
  survey_apikeys: "کلیدهای وب‌سرویس",
};

// دسترسی پیش‌فرض نقش‌های اصلی سامانه به ماژول‌های نظرسنجی
export const SURVEY_MODULE_DEFAULTS: Record<string, string[]> = {
  survey: ["ADMIN", "CENTER_MANAGER", "SURVEY_EXPERT", "REPORT_MANAGER"],
  survey_form_tel: ["ADMIN", "SURVEY_EXPERT", "RECEPTION"],
  survey_form_individual: ["ADMIN", "SURVEY_EXPERT", "RECEPTION"],
  survey_form_group: ["ADMIN", "SURVEY_EXPERT", "RECEPTION"],
  survey_records: ["ADMIN", "CENTER_MANAGER", "SURVEY_EXPERT", "REPORT_MANAGER", "SUPERVISOR", "RECEPTION"],
  survey_criticisms: ["ADMIN", "CENTER_MANAGER", "SURVEY_EXPERT", "REPORT_MANAGER"],
  survey_template: ["ADMIN"],
  survey_form_access: ["ADMIN"],
  survey_apikeys: ["ADMIN"],
};

// ── متن‌های پیش‌فرض الگو (عین defaults.py) ──
export const SURVEY_TEMPLATES: Record<string, { questions: string[]; contacts: { text: string; requiresAnswers: boolean }[] }> = {
  tel: {
    questions: [
      "سهولت دسترسی به سامانه",
      "میزان رضایت از مدت زمان مشاوره",
      "نحوه پاسخگویی",
      "احساس شنیده شدن و درک شدن",
      "تناسب راهنمایی‌ها با مسئله",
      "رعایت احترام و محرمانگی",
      "رضایت کلی از جلسه مشاوره",
      "تمایل به استفاده مجدد",
    ],
    contacts: [
      { text: "پاسخ داد", requiresAnswers: true },
      { text: "پاسخ نداد", requiresAnswers: false },
      { text: "شماره اشتباه/در دسترس نیست", requiresAnswers: false },
      { text: "تمایل به پاسخگویی نداشت", requiresAnswers: false },
    ],
  },
  individual: {
    questions: [
      "میزان رضایت شما از نحوه نظم و فرایند پذیرش چقدر بود؟",
      "میزان رضایت شما از نحوه برخورد و رفتار مشاور چقدر بود؟",
      "مشاور تا چه اندازه به صحبت‌ها و نیازهای اصلی شما توجه کافی داشت؟",
      "به طور کلی رضایت شما از کیفیت کلی جلسه مشاوره چقدر بود؟",
      "جلسه مشاوره تا چه اندازه برای شما مفید بود؟ تغییر یا اثربخشی مثبتی در مسئله خود احساس می‌کنید؟",
      "آیا تمایل دارید در صورت نیاز مجدداً از خدمات شرکت استفاده کنید؟",
      "از نظر نظافت، نظم و مناسب بودن محیط برای برگزاری جلسه مشاوره فردی چقدر رضایت داشتید؟",
      "جلسه تا چه اندازه به‌موقع آغاز شد و مشاور فرصت کافی برای بیان علت مراجعه و انتظاراتتان فراهم کرد؟",
      "جلسه تا چه اندازه به‌موقع و با جمع‌بندی مناسب مطالب و ارائه راهنمایی‌های لازم به پایان رسید؟",
    ],
    contacts: [
      { text: "پاسخ داد", requiresAnswers: true },
      { text: "پاسخ نداد", requiresAnswers: false },
      { text: "تماس مجدد", requiresAnswers: false },
      { text: "شماره اشتباه/در دسترس نیست", requiresAnswers: false },
      { text: "تمایل به پاسخگویی نداشت", requiresAnswers: false },
    ],
  },
  group: {
    questions: [
      "آیا موضوع مطرح‌شده در جلسه مشاوره گروهی با نیازها و دغدغه‌های شما مرتبط بود؟",
      "آیا مطالب ارائه‌شده در جلسه برای شما قابل فهم و کاربردی بود؟",
      "از نحوه مدیریت جلسه و تسلط مشاور بر موضوع چقدر رضایت داشتید؟",
      "آیا فرصت کافی برای بیان نظرات، تجربیات و پرسش‌های خود در جلسه داشتید؟",
      "آیا شرکت در این جلسه باعث شد دیدگاه یا شناخت شما نسبت به موضوع موردبحث تغییر کند؟",
      "آیا مطالب و راهکارهای ارائه‌شده در جلسه را در زندگی روزمره خود قابل استفاده می‌دانید؟",
    ],
    contacts: [
      { text: "پاسخ داد", requiresAnswers: true },
      { text: "پاسخ نداد", requiresAnswers: false },
      { text: "تماس مجدد", requiresAnswers: false },
      { text: "شماره اشتباه/در دسترس نیست", requiresAnswers: false },
      { text: "تمایل به پاسخگویی نداشت", requiresAnswers: false },
    ],
  },
};

// ── سیاق کاربر در ماژول نظرسنجی (خروجی /api/auth/me) ──
export type SurveyContext = {
  level: "admin" | "user";
  role: string; // کلید نقش نظرسنجی
  roleName: string;
  perms: string[];
  allowedForms: string[]; // خالی یعنی همه
  visibleForms: string[]; // پس از اعمال قواعد لایه
  layer: "province" | "department";
  department: string;
  provinceName: string;
  mustChangePassword: boolean;
};

export function hasSurveyPerm(ctx: SurveyContext | null, perm: string): boolean {
  if (!ctx) return false;
  return ctx.perms.includes(perm);
}

export function canSeeForm(ctx: SurveyContext | null, formKey: string): boolean {
  if (!ctx) return false;
  return ctx.visibleForms.includes(formKey);
}
