// داده اولیه سامانه مدیریت خدمات مشاوره — کاربران نمونه، مشاوران، شیفت‌ها، مددجویان، تماس‌ها و جلسات
import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

const db = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function daysAgo(n: number, h = 10, m = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, 0, 0);
  return d;
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

async function main() {
  console.log("پاک‌سازی داده قبلی...");
  await db.auditLog.deleteMany();
  await db.financialRecord.deleteMany();
  await db.evaluation.deleteMany();
  await db.surveyAnswer.deleteMany();
  await db.smsMessage.deleteMany();
  await db.smsTemplate.deleteMany();
  await db.followUp.deleteMany();
  await db.referral.deleteMany();
  await db.sessionApproval.deleteMany();
  await db.consultationSession.deleteMany();
  await db.consultantSchedule.deleteMany();
  await db.callRecord.deleteMany();
  await db.consultantSpecialty.deleteMany();
  await db.shift.deleteMany();
  await db.consultant.deleteMany();
  await db.specialty.deleteMany();
  await db.callSource.deleteMany();
  await db.beneficiaryContact.deleteMany();
  await db.beneficiary.deleteMany();
  await db.userSession.deleteMany();
  await db.user.deleteMany();
  await db.setting.deleteMany();
  await db.topicCategory.deleteMany();
  await db.tariff.deleteMany();

  console.log("ایجاد کاربران...");
  const users = await Promise.all(
    [
      { username: "admin", fullName: "مدیر سامانه", role: "ADMIN", phone: "09120000001" },
      { username: "manager", fullName: "سمیرا محمدی", role: "CENTER_MANAGER", phone: "09120000002" },
      { username: "reception", fullName: "رضا کریمی", role: "RECEPTION", phone: "09120000003" },
      { username: "shiftmgr", fullName: "نرگس حسینی", role: "SHIFT_MANAGER", phone: "09120000004" },
      { username: "supervisor", fullName: "دکتر فرهاد نوری", role: "SUPERVISOR", phone: "09120000005" },
      { username: "followup", fullName: "زهرا اکبری", role: "FOLLOWUP_EXPERT", phone: "09120000006" },
      { username: "survey", fullName: "مریم صادقی", role: "SURVEY_EXPERT", phone: "09120000007" },
      { username: "finance", fullName: "علی موسوی", role: "FINANCE", phone: "09120000008" },
      { username: "viewer", fullName: "حسن رحیمی", role: "REPORT_MANAGER", phone: "09120000009" },
      { username: "consultant", fullName: "دکتر لیلا امیری", role: "CONSULTANT", phone: "09120000010" },
    ].map((u) =>
      db.user.create({
        data: { username: u.username, passwordHash: hashPassword("admin123" === u.username ? "admin123" : u.username === "admin" ? "admin123" : "123456"), fullName: u.fullName, role: u.role, phone: u.phone },
      })
    )
  );
  const admin = users[0];

  console.log("ایجاد مبدأهای تماس، تخصص‌ها، شیفت‌ها...");
  const src165 = await db.callSource.create({ data: { name: "سامانه ۱۶۵", code: "165", systemType: "S165", direction: "INBOUND" } });
  const srcNavatel = await db.callSource.create({ data: { name: "نواتل", code: "NAVATEL", systemType: "NAVATEL", direction: "OUTBOUND" } });

  const specialtyNames = ["روان‌شناسی بالینی", "مشاوره خانواده", "مشاوره تحصیلی", "مددکاری اجتماعی", "مشاوره شغلی", "مشاوره اعتیاد"];
  const specialties = await Promise.all(specialtyNames.map((n) => db.specialty.create({ data: { name: n } })));

  const shiftMorning = await db.shift.create({ data: { name: "شیفت صبح", startTime: "08:00", endTime: "14:00", days: JSON.stringify([0, 1, 2, 3, 4]), capacity: 12 } });
  const shiftEvening = await db.shift.create({ data: { name: "شیفت عصر", startTime: "14:00", endTime: "20:00", days: JSON.stringify([0, 1, 2, 3, 6]), capacity: 8 } });

  console.log("ایجاد مشاوران...");
  const consultantData = [
    { fullName: "دکتر لیلا امیری", personnelCode: "C-1001", education: "دکتری روان‌شناسی بالینی", major: "روان‌شناسی بالینی", mainIdx: 0, userIdIdx: 9 },
    { fullName: "مهدی شریفی", personnelCode: "C-1002", education: "کارشناسی ارشد مشاوره خانواده", major: "مشاوره خانواده", mainIdx: 1, userIdIdx: -1 },
    { fullName: "سمانه قاسمی", personnelCode: "C-1003", education: "کارشناسی ارشد مشاوره تحصیلی", major: "مشاوره تحصیلی", mainIdx: 2, userIdIdx: -1 },
    { fullName: "دکتر بهروز پاکزاد", personnelCode: "C-1004", education: "کارشناسی ارشد مددکاری اجتماعی", major: "مددکاری اجتماعی", mainIdx: 3, userIdIdx: -1 },
    { fullName: "نگار سلطانی", personnelCode: "C-1005", education: "کارشناسی ارشد روان‌شناسی", major: "مشاوره شغلی", mainIdx: 4, userIdIdx: -1 },
    { fullName: "دکتر کاوه مرادی", personnelCode: "C-1006", education: "دکتری روان‌شناسی", major: "مشاوره اعتیاد", mainIdx: 5, userIdIdx: -1 },
  ];
  const consultants: Awaited<ReturnType<typeof db.consultant.create>>[] = [];
  for (let i = 0; i < consultantData.length; i++) {
    const c = consultantData[i];
    const created = await db.consultant.create({
      data: {
        fullName: c.fullName,
        personnelCode: c.personnelCode,
        education: c.education,
        major: c.major,
        employmentType: i % 3 === 2 ? "PART_TIME" : "FULL_TIME",
        location: i % 2 ? "مرکز استان" : "شعبه شهرستان",
        province: pick(["تهران", "اصفهان", "خراسان رضوی", "فارس", "البرز"], i),
        capacity: 5 + (i % 3),
        isActive: true,
        isOnline: i < 3,
        userId: c.userIdIdx >= 0 ? users[c.userIdIdx].id : null,
        specialties: {
          create: [
            { specialtyId: specialties[c.mainIdx].id, isMain: true },
            { specialtyId: specialties[(c.mainIdx + 1) % specialties.length].id, isMain: false },
          ],
        },
      },
    });
    consultants.push(created);
  }
  await db.consultantSpecialty.deleteMany({ where: { consultantId: consultants[0].id, isMain: false } });

  await db.consultantSchedule.createMany({
    data: [
      { consultantId: consultants[0].id, shiftId: shiftMorning.id },
      { consultantId: consultants[1].id, shiftId: shiftMorning.id },
      { consultantId: consultants[2].id, shiftId: shiftEvening.id },
      { consultantId: consultants[3].id, shiftId: shiftMorning.id, date: null },
      { consultantId: consultants[4].id, shiftId: shiftEvening.id, isFloating: true },
      { consultantId: consultants[5].id, shiftId: shiftMorning.id, isOff: true, note: "مرخصی استعلاجی", replacementConsultantId: consultants[1].id },
    ],
  });

  console.log("ایجاد مددجویان...");
  const provinces = ["تهران", "اصفهان", "خراسان رضوی", "فارس", "البرز", "خوزستان", "قم", "گیلان"];
  const firstNames = ["زهرا", "فاطمه", "محمد", "حسین", "مریم", "سارا", "علی", "نرگس", "امیر", "شیما", "پریسا", "رضا", "مینا", "حامد", "لیلا"];
  const lastNames = ["احمدی", "محمدی", "حسینی", "رحیمی", "موسوی", "کاظمی", "نجفی", "فرهادی", " یزدانی", "شریفی"];
  const beneficiaries: Awaited<ReturnType<typeof db.beneficiary.create>>[] = [];
  for (let i = 0; i < 15; i++) {
    const b = await db.beneficiary.create({
      data: {
        code: `B-1405-${String(i + 1).padStart(4, "0")}`,
        firstName: pick(firstNames, i),
        lastName: pick(lastNames, i + 3),
        nationalId: `00${String(1234567 + i * 7331).slice(0, 8)}${(i % 10)}`,
        province: pick(provinces, i),
        city: pick(["مرکز استان", "شهرستان یک", "شهرستان دو"], i),
        phone: `0912${String(1000000 + i * 111111).slice(0, 7)}`,
        altPhone: i % 3 === 0 ? `0935${String(2000000 + i * 222222).slice(0, 7)}` : null,
        status: i >= 13 ? "CLOSED" : "OPEN",
        notes: i % 4 === 0 ? "نیازمند پیگیری‌های دوره‌ای" : null,
        createdAt: daysAgo(40 - i * 2, 9 + (i % 6)),
      },
    });
    beneficiaries.push(b);
  }

  console.log("ایجاد تماس‌ها...");
  const callStatuses = ["ANSWERED", "ANSWERED", "ANSWERED", "NO_ANSWER", "ABANDONED", "BUSY", "FAILED"];
  const calls: Awaited<ReturnType<typeof db.callRecord.create>>[] = [];
  for (let i = 0; i < 80; i++) {
    const isInbound = i % 5 !== 3;
    const dayOffset = i % 28;
    const h = isInbound ? 8 + (i % 11) : 15 + (i % 5);
    const status = pick(callStatuses, i);
    const answered = status === "ANSWERED";
    const started = daysAgo(dayOffset, h, (i * 7) % 60);
    const dur = answered ? 180 + ((i * 137) % 1500) : 0;
    const created = await db.callRecord.create({
      data: {
        phone: pick(beneficiaries, i * 3 + 1).phone,
        direction: isInbound ? "INBOUND" : "OUTBOUND",
        status,
        sourceId: isInbound ? src165.id : srcNavatel.id,
        externalCallId: `C${1650000 + i * 37}`,
        consultantId: answered ? pick(consultants, i).id : null,
        beneficiaryId: pick(beneficiaries, i * 3 + 1).id,
        startedAt: started,
        endedAt: new Date(started.getTime() + dur * 1000),
        durationSec: dur,
        waitSec: isInbound ? 15 + ((i * 23) % 240) : null,
        result: answered ? pick(["مشاوره اولیه انجام شد", "درخواست جلسه حضوری", "ارجاع به تخصص خانواده", "نیاز به پیگیری", "صرفاً راهنمایی تلفنی"], i) : null,
        createdAt: started,
        createdByUserId: admin.id,
      },
    });
    calls.push(created);
  }

  console.log("ایجاد جلسات مشاوره و گردش تأیید...");
  const topics = [
    { t: "مشاوره فردی - مدیریت اضطراب", s: "بررسی عوامل استرس شغلی و آموزش تکنیک‌های آرام‌سازی", o: "بهبود نسبی گزارش شد", r: "تمرین تنفس دیافراگمی روزانه" },
    { t: "مشاوره خانواده - تعارض زوجین", s: "بررسی الگوهای ارتباطی زوج و تعریف قواعد گفتگو", o: "توافق بر جلسه مجدد", r: "جلسه مشترک هفته آینده" },
    { t: "مشاوره تحصیلی - برنامه‌ریزی امتحان", s: "تحلیل روش مطالعه و تنظیم جدول زمانی", o: "برنامه مطالعه تدوین شد", r: "پیگیری یک ماه بعد" },
    { t: "مددکاری - معرفی به سازمان حمایت", s: "بررسی وضعیت معیشتی خانوار و تکمیل مدارک", o: "پرونده در مرحله بررسی", r: "تماس با واحد مددکاری" },
    { t: "مشاوره شغلی - تصمیم‌گیری تغییر شغل", s: "سنجش علایق و مهارت‌های انتقال‌پذیر", o: "چشم‌انداز روشن‌تر شد", r: "به‌روزرسانی رزومه" },
  ];
  const sessionTypes = ["PHONE", "PHONE", "PHONE", "IN_PERSON", "IN_PERSON", "FOLLOWUP"];
  let approvedCount = 0;
  for (let i = 0; i < 36; i++) {
    const beneficiary = pick(beneficiaries, i * 2 + 1);
    const consultant = pick(consultants, i);
    const dayOffset = 24 - (i % 22);
    const sessionDate = daysAgo(dayOffset, 9 + (i % 8), (i * 13) % 60);
    const status = i < 22 ? "APPROVED" : i < 30 ? "PENDING" : "REJECTED";
    const topic = pick(topics, i);
    const isApproved = status === "APPROVED";
    const session = await db.consultationSession.create({
      data: {
        beneficiaryId: beneficiary.id,
        consultantId: consultant.id,
        callId: pick(calls.filter((c) => c.beneficiaryId === beneficiary.id), i)?.id ?? null,
        type: pick(sessionTypes, i),
        sessionDate,
        startTime: `${String(9 + (i % 8)).padStart(2, "0")}:${(i % 2) * 30 === 0 ? "00" : "30"}`,
        endTime: `${String(10 + (i % 8)).padStart(2, "0")}:00`,
        topic: topic.t,
        summary: topic.s,
        outcome: topic.o,
        recommendation: topic.r,
        needsFollowup: i % 3 === 0,
        status,
        rejectionReason: status === "REJECTED" ? pick(["عدم تطابق شناسه تماس با پرونده", "زمان جلسه با سامانه مبدأ مطابقت ندارد", "اطلاعات ناقص — نیازمند اصلاح"], i) : null,
        createdByUserId: pick(users, 2).id,
        createdAt: sessionDate,
        updatedAt: sessionDate,
      },
    });
    await db.sessionApproval.create({
      data: { sessionId: session.id, action: "SUBMIT", byUserId: pick(users, 2).id, comment: null, createdAt: sessionDate },
    });
    if (isApproved) {
      approvedCount++;
      await db.sessionApproval.create({
        data: {
          sessionId: session.id, action: "APPROVE", byUserId: users[4].id,
          comment: pick(["تطابق با سامانه مبدأ بررسی شد", "مستندات کامل است", "بدون مغایرت"], i),
          createdAt: new Date(sessionDate.getTime() + 3600 * 1000 * 5),
        },
      });
    }
    if (status === "REJECTED") {
      await db.sessionApproval.create({
        data: { sessionId: session.id, action: "REJECT", byUserId: users[4].id, comment: session.rejectionReason, createdAt: new Date(sessionDate.getTime() + 3600 * 1000 * 3) },
      });
    }
  }

  console.log("تعرفه‌ها و سوابق مالی جلسات تأییدشده...");
  const tariffPhone = await db.tariff.create({
    data: { serviceType: "PHONE", title: "تعرفه جلسه مشاوره تلفنی", amount: 450000, validFrom: daysAgo(60), isActive: true },
  });
  const tariffInPerson = await db.tariff.create({
    data: { serviceType: "IN_PERSON", title: "تعرفه جلسه مشاوره حضوری", amount: 900000, validFrom: daysAgo(60), isActive: true },
  });
  const tariffFollowup = await db.tariff.create({
    data: { serviceType: "FOLLOWUP", title: "تعرفه جلسه پیگیری", amount: 250000, validFrom: daysAgo(60), isActive: true },
  });

  const approvedSessions = await db.consultationSession.findMany({ where: { status: "APPROVED" } });
  for (const s of approvedSessions) {
    const tariff = s.type === "IN_PERSON" ? tariffInPerson : s.type === "FOLLOWUP" ? tariffFollowup : tariffPhone;
    const paid = s.sessionDate < daysAgo(15);
    await db.financialRecord.create({
      data: {
        sessionId: s.id,
        tariffId: tariff.id,
        amount: tariff.amount,
        status: paid ? "PAID" : "UNPAID",
        documentNo: paid ? `DOC-${1000 + approvedCount}` : null,
        paidAt: paid ? new Date(s.sessionDate.getTime() + 86400 * 1000 * 3) : null,
        createdAt: s.sessionDate,
      },
    });
  }

  console.log("وظایف پیگیری، ارجاع، نظرسنجی و ارزیابی...");
  const followupStatuses = ["PENDING", "SCHEDULED", "IN_PROGRESS", "CONTACTED", "NO_ANSWER", "COMPLETED"];
  for (let i = 0; i < 16; i++) {
    const b = pick(beneficiaries, i * 4);
    const overdue = i < 6;
    await db.followUp.create({
      data: {
        beneficiaryId: b.id,
        assignedToId: users[5].id,
        dueDate: overdue ? daysAgo(20 - i, 12) : new Date(Date.now() + 86400 * 1000 * (2 + i)),
        priority: pick(["HIGH", "MEDIUM", "LOW"], i),
        actionType: pick(["CALL", "CALL", "SMS", "SESSION"], i),
        status: overdue ? pick(["PENDING", "IN_PROGRESS", "SCHEDULED"], i) : pick(followupStatuses, i + 2),
        result: i % 3 === 0 ? "تماس اولیه برقرار شد و مددجو موافقت کرد." : null,
        notes: i % 4 === 0 ? "اولویت طبق درخواست مدیر مرکز" : null,
        createdAt: daysAgo(25 - i),
      },
    });
  }

  for (let i = 0; i < 5; i++) {
    const b = pick(beneficiaries, i * 3);
    await db.referral.create({
      data: {
        beneficiaryId: b.id,
        fromConsultantId: pick(consultants, i).id,
        toConsultantId: pick(consultants, i + 2).id,
        reason: pick(["نیاز به بررسی تخصصی خانواده", "موضوع خارج از حوزه تخصص مشاور فعلی", "درخواست مددجو برای مشاور خانم", "ادامه درمان در حوزه اعتیاد"], i),
        status: pick(["NEW", "ACCEPTED", "COMPLETED", "ACCEPTED", "NEW"], i),
        createdAt: daysAgo(18 - i * 2),
      },
    });
  }

  const surveyable = approvedSessions.slice(0, 12);
  for (let i = 0; i < surveyable.length; i++) {
    const s = surveyable[i];
    await db.surveyAnswer.create({
      data: {
        sessionId: s.id,
        channel: i % 3 === 0 ? "SMS" : "PHONE",
        expertUserId: users[6].id,
        score: [5, 4, 5, 3, 4, 5, 4, 2, 5, 4, 3, 5][i],
        comment: i % 3 === 0 ? "از برخورد مشاور راضی بودم." : i % 4 === 0 ? "زمان پاسخگویی کمی طولانی بود." : null,
        createdAt: new Date(s.sessionDate.getTime() + 86400 * 1000 * 2),
      },
    });
  }

  const evaluable = approvedSessions.slice(0, 8);
  for (let i = 0; i < evaluable.length; i++) {
    const s = evaluable[i];
    const scores = [
      [5, 4, 4, 5, 4, 4], [4, 4, 3, 5, 4, 3], [5, 5, 4, 5, 5, 4], [3, 4, 3, 4, 3, 3],
      [5, 4, 5, 5, 4, 5], [4, 3, 4, 4, 4, 4], [5, 5, 5, 5, 4, 4], [4, 4, 4, 5, 3, 4],
    ][i];
    await db.evaluation.create({
      data: {
        sessionId: s.id,
        evaluatorUserId: users[4].id,
        professionalism: scores[0], solutionFit: scores[1], issueAnalysis: scores[2],
        confidentiality: scores[3], documentation: scores[4], followupQuality: scores[5],
        totalScore: scores.reduce((a, b) => a + b, 0) / 6,
        strengths: i % 2 === 0 ? "گوش دادن فعال و همدلی مناسب" : "مستندسازی دقیق جلسه",
        weaknesses: i % 3 === 0 ? "زمان‌بندی جلسه کمی خارج از برنامه" : null,
        suggestions: i % 2 === 0 ? "توصیه به استفاده از چک‌لیست پایانی جلسه" : null,
        createdAt: new Date(s.sessionDate.getTime() + 86400 * 1000 * 4),
      },
    });
    await db.consultant.update({ where: { id: s.consultantId }, data: { rating: scores.reduce((a, b) => a + b, 0) / 6 } });
  }

  console.log("قالب پیامک، تنظیمات و موضوعات...");
  await db.smsTemplate.createMany({
    data: [
      { name: "یادآوری جلسه", body: "مددجوی گرامی، جلسه مشاوره شما در تاریخ {date} ساعت {time} برگزار می‌شود." },
      { name: "دعوت به نظرسنجی", body: "نظر شما درباره خدمت مشاوره دریافتی برای ما ارزشمند است: {link}" },
      { name: "پیگیری تماس", body: "برای تکمیل پرونده با شما تماس می‌گیریم. مرکز مشاوره" },
    ],
  });
  await db.smsMessage.createMany({
    data: [
      { phone: beneficiaries[0].phone, beneficiaryId: beneficiaries[0].id, body: "مددجوی گرامی، جلسه مشاوره شما فردا ساعت ۱۰ برگزار می‌شود.", kind: "REMINDER", status: "SENT", sentAt: daysAgo(3), createdByUserId: admin.id },
      { phone: beneficiaries[1].phone, beneficiaryId: beneficiaries[1].id, body: "نظر شما درباره خدمت مشاوره دریافتی برای ما ارزشمند است.", kind: "SURVEY_INVITE", status: "SENT", sentAt: daysAgo(2), createdByUserId: admin.id },
      { phone: beneficiaries[2].phone, beneficiaryId: beneficiaries[2].id, body: "برای تکمیل پرونده با شما تماس می‌گیریم.", kind: "CUSTOM", status: "PENDING", scheduledAt: new Date(Date.now() + 86400 * 1000), createdByUserId: admin.id },
    ],
  });

  await db.setting.createMany({
    data: [
      { key: "center_name", value: "مرکز مشاوره خدمات مددجویی" },
      { key: "work_start_time", value: "08:00" },
      { key: "work_end_time", value: "20:00" },
      { key: "work_days", value: "0,1,2,3,4" },
      { key: "session_approval_deadline_hours", value: "48" },
      { key: "followup_default_days", value: "3" },
      { key: "sms_sender_name", value: "مرکز مشاوره" },
    ],
  });

  await db.topicCategory.createMany({
    data: [
      { name: "اضطراب و استرس" }, { name: "مسائل خانواده" }, { name: "مسائل تحصیلی" },
      { name: "معیشت و حمایت" }, { name: "اشتغال و شغلی" }, { name: "اعتیاد" }, { name: "سایر" },
    ],
  });

  await db.auditLog.create({
    data: { userId: admin.id, username: "admin", action: "CREATE", entityType: "System", details: "داده اولیه نمونه ایجاد شد" },
  });

  console.log("Seed کامل شد.");
  console.log("کاربران: admin/admin123 | reception, shiftmgr, supervisor, followup, survey, finance, viewer, consultant / 123456");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
