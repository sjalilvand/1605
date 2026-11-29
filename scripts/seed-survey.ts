// Seed مستقل ماژول نظرسنجی — idempotent و بدون حذف داده‌های موجود
// اجرا: npx tsx scripts/seed-survey.ts
// این اسکریپت فقط داده‌های مرجع را ایجاد/همگام می‌کند:
//   ۱) استان‌ها و شهرستان‌های ایران (ادغامی)
//   ۲) نقش‌های سیستمی نظرسنجی
//   ۳) الگوی پیش‌فرض فرم‌ها (سؤال‌ها و وضعیت‌های تماس)
//   ۴) قواعد پیش‌فرض لایه سازمانی
//   ۵) ماتریس پیش‌فرض دسترسی نقش × ماژول
//   ۶) نگاشت یک‌باره نقش نظرسنجی کاربران موجود

import { PrismaClient } from "@prisma/client";
import { SURVEY_LOCATIONS } from "../src/lib/survey-locations";
import { SURVEY_TEMPLATES, SURVEY_FORMS, SURVEY_ROLE_DEFS, SURVEY_ROLE_MAP, SURVEY_MODULE_DEFAULTS } from "../src/lib/survey";
import { ROLES, MODULE_PERMISSIONS } from "../src/lib/constants";

const db = new PrismaClient();

async function main() {
  console.log("۱) استان‌ها و شهرستان‌ها...");
  for (const [pname, counties] of Object.entries(SURVEY_LOCATIONS)) {
    const prov = await db.surveyProvince.upsert({
      where: { name: pname },
      update: {},
      create: { name: pname },
    });
    for (const cname of counties) {
      await db.surveyCounty.upsert({
        where: { provinceId_name: { provinceId: prov.id, name: cname } },
        update: {},
        create: { provinceId: prov.id, name: cname },
      });
    }
  }
  console.log(`   ${Object.keys(SURVEY_LOCATIONS).length} استان و ${Object.values(SURVEY_LOCATIONS).reduce((a, b) => a + b.length, 0)} شهرستان همگام شد.`);

  console.log("۲) نقش‌های سیستمی نظرسنجی...");
  for (const r of SURVEY_ROLE_DEFS) {
    await db.surveyRoleDef.upsert({
      where: { key: r.key },
      update: { name: r.name, description: r.description, level: r.level, isSystem: true, displayOrder: r.displayOrder },
      create: { key: r.key, name: r.name, description: r.description, level: r.level, permissions: r.permissions, isSystem: true, displayOrder: r.displayOrder },
    });
  }
  console.log(`   ${SURVEY_ROLE_DEFS.length} نقش سیستمی آماده است.`);

  console.log("۳) الگوی پیش‌فرض فرم‌ها...");
  for (const form of SURVEY_FORMS) {
    const tpl = SURVEY_TEMPLATES[form.key];
    for (let i = 0; i < tpl.questions.length; i++) {
      const text = tpl.questions[i];
      const exists = await db.surveyQuestion.findFirst({ where: { text, formKeys: { contains: form.key } } });
      if (!exists) {
        await db.surveyQuestion.create({ data: { text, formKeys: form.key, displayOrder: i } });
      }
    }
    for (let i = 0; i < tpl.contacts.length; i++) {
      const c = tpl.contacts[i];
      const exists = await db.surveyContactOption.findFirst({ where: { text: c.text, formKeys: { contains: form.key } } });
      if (!exists) {
        await db.surveyContactOption.create({ data: { text: c.text, formKeys: form.key, displayOrder: i, requiresAnswers: c.requiresAnswers } });
      }
    }
    await db.surveyFormAccess.upsert({
      where: { formKey: form.key },
      update: {},
      create: { formKey: form.key, visibleToProvince: true, visibleToDepartment: true },
    });
    console.log(`   فرم «${form.shortTitle}»: ${tpl.questions.length} سؤال، ${tpl.contacts.length} وضعیت تماس`);
  }

  console.log("۴) ماتریس پیش‌فرض دسترسی نقش × ماژول...");
  const moduleDefaults: Record<string, string[]> = { ...MODULE_PERMISSIONS, ...SURVEY_MODULE_DEFAULTS };
  const roleKeys = Object.keys(ROLES);
  const moduleKeys = Object.keys(moduleDefaults);
  let count = 0;
  for (const role of roleKeys) {
    for (const mod of moduleKeys) {
      const allowed = (moduleDefaults[mod] ?? []).includes(role);
      await db.modulePermission.upsert({
        where: { roleKey_moduleKey: { roleKey: role, moduleKey: mod } },
        update: {},
        create: { roleKey: role, moduleKey: mod, allowed },
      });
      count++;
    }
  }
  console.log(`   ${count} سلول ماتریس (${roleKeys.length} نقش × ${moduleKeys.length} ماژول) آماده شد.`);

  console.log("۵) نگاشت نقش نظرسنجی کاربران موجود (فقط یک‌بار)...");
  const flag = await db.setting.findUnique({ where: { key: "survey_roles_mapped" } });
  if (!flag) {
    const users = await db.user.findMany({ select: { id: true, role: true } });
    for (const u of users) {
      const mapped = SURVEY_ROLE_MAP[u.role] ?? "viewer";
      await db.user.update({ where: { id: u.id }, data: { surveyRole: mapped } });
    }
    await db.setting.create({ data: { key: "survey_roles_mapped", value: new Date().toISOString() } });
    console.log(`   ${users.length} کاربر نگاشت شد (ADMIN→admin، SURVEY_EXPERT→operator، RECEPTION→data_entry، SUPERVISOR→supervisor، REPORT_MANAGER→reporter، CENTER_MANAGER→operator، بقیه→viewer).`);
  } else {
    console.log("   قبلاً نگاشت شده — رد شد (تنظیمات دستی مدیر حفظ می‌شود).");
  }

  console.log("Seed نظرسنجی کامل شد.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
