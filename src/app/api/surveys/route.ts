import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// نظرسنجی از مددجو — هر پاسخ به جلسه مشخص متصل و جلوگیری از ثبت تکراری (بخش ۴.۱۰)
export async function GET(req: NextRequest) {
  const auth = await requireModule("surveys");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const consultantId = sp.get("consultantId") ?? "";
    const channel = sp.get("channel") ?? "";
    const where: Record<string, unknown> = {};
    if (channel) where.channel = channel;
    if (consultantId) where.session = { consultantId };
    const items = await db.surveyAnswer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
      include: {
        session: {
          select: {
            id: true, topic: true, type: true, sessionDate: true,
            consultant: { select: { id: true, fullName: true } },
            beneficiary: { select: { code: true, firstName: true, lastName: true, province: true } },
          },
        },
        expert: { select: { fullName: true } },
      },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("surveys");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const sessionId = String(body.sessionId ?? "");
    const score = parseInt(String(body.score ?? ""), 10);
    if (!sessionId) return fail("انتخاب جلسه الزامی است؛ هر پاسخ نظرسنجی باید به یک جلسه متصل باشد.");
    if (!score || score < 1 || score > 5) return fail("امتیاز رضایت باید بین ۱ تا ۵ باشد.");
    const dup = await db.surveyAnswer.findUnique({ where: { sessionId } });
    if (dup) return fail("برای این جلسه قبلاً نظرسنجی ثبت شده است و ثبت تکراری مجاز نیست.");
    const session = await db.consultationSession.findUnique({ where: { id: sessionId } });
    if (!session) return fail("جلسه مرجع یافت نشد.", 404);

    const created = await db.surveyAnswer.create({
      data: {
        sessionId,
        channel: body.channel ?? "PHONE",
        expertUserId: auth.id,
        score,
        answers: body.answers ? JSON.stringify(body.answers) : null,
        comment: body.comment ? String(body.comment) : null,
      },
      include: {
        session: { select: { topic: true, consultant: { select: { fullName: true } } } },
      },
    });
    await logAudit(auth, "CREATE", "SurveyAnswer", created.id, { sessionId, score });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
