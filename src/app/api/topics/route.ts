import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// دسته‌بندی موضوعات تماس و جلسه — بخش ۴.۱۴ سند
export async function GET() {
  const auth = await requireModule("dashboard");
  if (isNextResponse(auth)) return auth;
  try {
    const items = await db.topicCategory.findMany({ orderBy: { name: "asc" } });
    return ok(items);
  } catch (e) {
    return handle(e);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("settings");
  if (isNextResponse(auth)) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) return fail("نام دسته موضوعی الزامی است.");
    const created = await db.topicCategory.create({ data: { name } });
    await logAudit(auth, "CREATE", "TopicCategory", created.id, { name });
    return ok(created, 201);
  } catch (e) {
    return handle(e);
  }
}
