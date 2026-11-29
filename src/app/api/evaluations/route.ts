import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// ارزیابی تخصصی مشاور توسط ناظر علمی — فرم مستقل با شاخص‌های سند (بخش ۴.۱۱)
const EVAL_FIELDS = ["professionalism", "solutionFit", "issueAnalysis", "confidentiality", "documentation", "followupQuality"] as const;

export async function GET(req: NextRequest) {
  const auth = await requireModule("evaluations");
  if (isNextResponse(auth)) return auth;
  try {
    const consultantId = req.nextUrl.searchParams.get("consultantId") ?? "";
    const where: Record<string, unknown> = {};
    if (consultantId) where.session = { consultantId };
    const items = await db.evaluation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
      include: {
        session: {
          select: {
            id: true, topic: true, type: true, sessionDate: true,
            consultant: { select: { id: true, fullName: true, personnelCode: true } },
            beneficiary: { select: { code: true, firstName: true, lastName: true } },
          },
        },
        evaluator: { select: { fullName: true } },
      },
    });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("evaluations");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const sessionId = String(body.sessionId ?? "");
    if (!sessionId) return fail("انتخاب جلسه الزامی است.");
    const dup = await db.evaluation.findUnique({ where: { sessionId } });
    if (dup) return fail("برای این جلسه قبلاً ارزیابی تخصصی ثبت شده است.");

    const scores: Record<string, number> = {};
    for (const f of EVAL_FIELDS) {
      const v = parseInt(String(body[f] ?? ""), 10);
      if (!v || v < 1 || v > 5) return fail("همه شاخص‌های ارزیابی باید بین ۱ تا ۵ امتیاز شوند.");
      scores[f] = v;
    }
    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0) / EVAL_FIELDS.length;

    const created = await db.evaluation.create({
      data: {
        sessionId,
        evaluatorUserId: auth.id,
        professionalism: scores.professionalism,
        solutionFit: scores.solutionFit,
        issueAnalysis: scores.issueAnalysis,
        confidentiality: scores.confidentiality,
        documentation: scores.documentation,
        followupQuality: scores.followupQuality,
        totalScore,
        strengths: body.strengths ? String(body.strengths) : null,
        weaknesses: body.weaknesses ? String(body.weaknesses) : null,
        suggestions: body.suggestions ? String(body.suggestions) : null,
      },
      include: {
        session: { select: { topic: true, consultant: { select: { fullName: true } } } },
        evaluator: { select: { fullName: true } },
      },
    });
    // به‌روزرسانی امتیاز میانگین مشاور
    const consultant = await db.consultationSession.findUnique({ where: { id: sessionId }, select: { consultantId: true } });
    if (consultant) {
      const avg = await db.evaluation.aggregate({ where: { session: { consultantId: consultant.consultantId } }, _avg: { totalScore: true } });
      await db.consultant.update({ where: { id: consultant.consultantId }, data: { rating: avg._avg.totalScore } });
    }
    await logAudit(auth, "CREATE", "Evaluation", created.id, { sessionId, totalScore });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
