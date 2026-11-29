// ردیف کاربر مجازی «مدیر» برای وب‌سرویس v1 — کلیدهای API محدودیت لایه/استان ندارند
import type { SurveyUserRow } from "@/lib/survey-server";

export const SURVEY_ADMIN_API_ROW: SurveyUserRow = {
  id: "api-key",
  role: "ADMIN",
  userLevel: "admin",
  surveyRole: "admin",
  surveyPerms: "",
  allowedForms: "",
  accessLayer: "province",
  department: "",
  position: "",
  provinceName: "",
};
