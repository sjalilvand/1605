import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule, toInt } from "@/lib/api";

// وظایف پیگیری با مسئول، موعد، اولویت و هشدار موارد معوق — بخش ۴.۸ و ۵.۳ سند
export async function GET(req: NextRequest) {
  const auth = await requireModule("followups");
  if (isNextResponse(auth)) return auth;
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") ?? "";
    const assignedToId = sp.get("assignedToId") ?? "";
    const priority = sp.get("priority") ?? "";
    const overdue = sp.get("overdue") === "1";
    const beneficiaryId = sp.get("beneficiaryId") ?? "";
    const page = toInt(sp.get("page"), 1);
    const pageSize = toInt(sp.get("pageSize"), 20);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (assignedToId) where.assignedToId = assignedToId;
    if (beneficiaryId) where.beneficiaryId = beneficiaryId;
    if (overdue) {
      where.dueDate = { lt: new Date() };
      where.status = { notIn: ["COMPLETED", "CANCELLED"] };
    }

    const [total, items] = await Promise.all([
      db.followUp.count({ where }),
      db.followUp.findMany({
        where,
        orderBy: { dueDate: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          beneficiary: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
          assignedTo: { select: { id: true, fullName: true } },
          session: { select: { id: true, topic: true, type: true } },
        },
      }),
    ]);

    const overdueCount = await db.followUp.count({
      where: { dueDate: { lt: new Date() }, status: { notIn: ["COMPLETED", "CANCELLED"] } },
    });
    return ok({ total, page, pageSize, overdueCount, items });
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("followups");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const beneficiaryId = String(body.beneficiaryId ?? "");
    const assignedToId = String(body.assignedToId ?? "");
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;
    if (!beneficiaryId || !assignedToId || !dueDate || isNaN(dueDate.getTime())) {
      return fail("مددجو، مسئول پیگیری و موعد انجام الزامی است.");
    }
    const created = await db.followUp.create({
      data: {
        beneficiaryId,
        sessionId: body.sessionId || null,
        assignedToId,
        dueDate,
        priority: body.priority ?? "MEDIUM",
        actionType: body.actionType ?? "CALL",
        status: body.status ?? "PENDING",
        notes: body.notes ? String(body.notes) : null,
      },
      include: {
        beneficiary: { select: { code: true, firstName: true, lastName: true } },
        assignedTo: { select: { fullName: true } },
      },
    });
    await logAudit(auth, "CREATE", "FollowUp", created.id, { beneficiaryId, dueDate });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
