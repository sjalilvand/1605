// ورود گروهی کاربران از فایل اکسل — پورت users_import.py
// ستون‌های مورد انتظار: نام کاربری، نام و نام خانوادگی، کد ملی، استان، شماره تماس، سمت/گروه، اداره، نقش نظرسنجی
import { NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";
import { hashPassword, logAudit } from "@/lib/auth";
import { ALL_SURVEY_PERMS, SURVEY_ROLE_DEFS } from "@/lib/survey";

const VALID_ROLE_KEYS = new Set(SURVEY_ROLE_DEFS.map((r) => r.key));

function pick(row: Record<string, unknown>, keys: string[]): string {
  for (const k of Object.keys(row)) {
    const norm = k.replace(/\s+/g, "").trim();
    if (keys.includes(norm)) {
      const v = row[k];
      if (v === undefined || v === null) return "";
      return String(v).trim();
    }
  }
  return "";
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("users");
  if (isNextResponse(auth)) return auth;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("فایل اکسل را انتخاب کنید.");
    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return fail("فایل اکسل خالی است.");
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    if (!rows.length) return fail("هیچ ردیفی در فایل یافت نشد.");

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];
    for (const [i, row] of rows.entries()) {
      const username = pick(row, ["نامکاربری", "username", "Username", "نام کاربری"]).toLowerCase();
      const fullName = pick(row, ["نامونامخانوادگی", "نامو نامخانوادگی", "fullName", "Fullname", "نام", "نامواریز"]);
      const province = pick(row, ["استان", "province", "Province"]);
      const phone = pick(row, ["شمارهتماس", "تلفن", "phone", "Phone", "موبایل"]);
      const position = pick(row, ["سمت", "گروهسازمانی", "position", "Position"]);
      const department = pick(row, ["اداره", "دپارتمان", "department", "Department"]);
      const roleRaw = pick(row, ["نقشنظرسنجی", "نقش", "role", "Role"]).toLowerCase();
      const roleKey = VALID_ROLE_KEYS.has(roleRaw) ? roleRaw : "viewer";
      if (!username || !fullName) {
        skipped++;
        errors.push(`ردیف ${i + 2}: نام کاربری یا نام خالی است.`);
        continue;
      }
      const dup = await db.user.findUnique({ where: { username } });
      if (dup) {
        skipped++;
        errors.push(`ردیف ${i + 2}: نام کاربری «${username}» تکراری است.`);
        continue;
      }
      await db.user.create({
        data: {
          username,
          passwordHash: hashPassword(`sv_${Math.random().toString(36).slice(2, 10)}A1`),
          fullName,
          role: "REPORT_MANAGER",
          phone: phone || null,
          surveyRole: roleKey,
          mustChangePassword: true,
          ...(province ? { provinceName: province } : {}),
          ...(position ? { position } : {}),
          ...(department ? { accessLayer: "department", department } : {}),
        },
      });
      created++;
    }
    await logAudit(auth, "IMPORT", "User", null, { created, skipped });
    return ok({ created, skipped, errors: errors.slice(0, 20) }, 201);
  } catch (e) {
    return handle(e);
  }
}
