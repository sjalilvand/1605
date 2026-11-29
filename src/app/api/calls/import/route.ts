import { NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/auth";
import { fail, handle, isNextResponse, ok, requireModule } from "@/lib/api";

// ورود فایل استاندارد تماس‌ها (CSV/Excel) — راهکار جایگزین تا فراهم‌شدن API (بخش ۸ سند)
const HEADER_MAP: Record<string, string> = {
  "externalcallid": "externalCallId",
  "external_call_id": "externalCallId",
  "externalcall_id": "externalCallId",
  "کالآیدی": "externalCallId",
  "شناسه تماس": "externalCallId",
  "شناسه": "externalCallId",
  "phone": "phone",
  "phonenumber": "phone",
  "phone_number": "phone",
  "number": "phone",
  "شماره": "phone",
  "شماره تماس": "phone",
  "شماره تماس‌گیرنده": "phone",
  "شماره تماسگیرنده": "phone",
  "direction": "direction",
  "جهت": "direction",
  "نوع تماس": "direction",
  "source": "sourceCode",
  "sourcecode": "sourceCode",
  "مبدأ": "sourceCode",
  "سامانه مبدأ": "sourceCode",
  "startedat": "startedAt",
  "start_time": "startedAt",
  "زمان شروع": "startedAt",
  "تاریخ و ساعت شروع": "startedAt",
  "تاریخ شروع": "startedAt",
  "endedat": "endedAt",
  "end_time": "endedAt",
  "زمان پایان": "endedAt",
  "تاریخ پایان": "endedAt",
  "duration": "durationSec",
  "durationsec": "durationSec",
  "مدت مکالمه": "durationSec",
  "مدت": "durationSec",
  "wait": "waitSec",
  "waitsec": "waitSec",
  "مدت انتظار": "waitSec",
  "status": "status",
  "وضعیت تماس": "status",
  "وضعیت": "status",
  "result": "result",
  "نتیجه": "result",
};

const STATUS_MAP: Record<string, string> = {
  "پاسخ داده شده": "ANSWERED", "پاسخ داده‌شده": "ANSWERED", "پاسخداده": "ANSWERED", answered: "ANSWERED", answeredbyconsultant: "ANSWERED",
  "بی پاسخ": "NO_ANSWER", "بی‌پاسخ": "NO_ANSWER", "بدون پاسخ": "NO_ANSWER", noanswer: "NO_ANSWER", "no answer": "NO_ANSWER", missed: "NO_ANSWER",
  "قطع شده": "ABANDONED", "قطع‌شده": "ABANDONED", abandoned: "ABANDONED",
  "اشغال": "BUSY", busy: "BUSY",
  "ناموفق": "FAILED", failed: "FAILED",
};

function normalizeStatus(v: string): string {
  const cleaned = v.toLowerCase().replace(/[_\-]/g, "").trim();
  if (STATUS_MAP[cleaned]) return STATUS_MAP[cleaned];
  const upper = v.toUpperCase().replace(/[\s_\-]/g, "");
  if (["ANSWERED", "NOANSWER", "ABANDONED", "BUSY", "FAILED"].includes(upper)) return upper;
  return "ANSWERED";
}

function normalizeDirection(v: string): string {
  const c = v.toLowerCase().trim();
  if (["outbound", "خروجی", "out", "خروج"].includes(c)) return "OUTBOUND";
  return "INBOUND";
}

export async function POST(req: NextRequest) {
  const auth = await requireModule("calls");
  if (isNextResponse(auth)) return auth;
  try {
    const form = await req.formData();
    const file = form.get("file");
    const dryRun = form.get("dryRun") === "1";
    if (!(file instanceof File)) return fail("فایلی انتخاب نشده است.");

    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer", raw: false, cellDates: true });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return fail("فایل خالی است.");
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

    const sources = await db.callSource.findMany();
    const batchId = `IMP-${Date.now()}`;
    const errors: string[] = [];
    const valid: {
      row: number; phone: string; direction: string; status: string; externalCallId: string | null;
      sourceId: string | null; startedAt: Date; endedAt: Date | null; durationSec: number | null; waitSec: number | null; result: string | null;
    }[] = [];

    rows.forEach((raw, idx) => {
      const rowNo = idx + 2;
      const mapped: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(raw)) {
        const key = HEADER_MAP[String(k).toLowerCase().trim().replace(/\u200c/g, " ").replace(/\s+/g, " ")] ?? String(k);
        if (mapped[key] === undefined || mapped[key] === "") mapped[key] = v;
      }
      const phone = String(mapped.phone ?? "").replace(/\D/g, "").trim();
      if (!phone) {
        errors.push(`سطر ${rowNo}: شماره تماس نامعتبر است.`);
        return;
      }
      let startedAt: Date;
      const sv = mapped.startedAt;
      if (sv instanceof Date) startedAt = sv;
      else {
        const s = String(sv ?? "").trim();
        const m = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})[T\s]*(\d{1,2})?:?(\d{1,2})?/);
        startedAt = m
          ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0))
          : new Date(s || Date.now());
      }
      if (isNaN(startedAt.getTime())) {
        errors.push(`سطر ${rowNo}: تاریخ شروع نامعتبر است.`);
        return;
      }
      const endedAt = mapped.endedAt instanceof Date ? mapped.endedAt : null;
      const durationSec = mapped.durationSec ? parseInt(String(mapped.durationSec).replace(/\D/g, ""), 10) || null : null;
      const waitSec = mapped.waitSec ? parseInt(String(mapped.waitSec).replace(/\D/g, ""), 10) || null : null;
      const sourceCode = String(mapped.sourceCode ?? "").trim();
      const src = sources.find((s) => s.code === sourceCode || s.name === sourceCode) ?? sources[0] ?? null;

      valid.push({
        row: rowNo,
        phone,
        direction: normalizeDirection(String(mapped.direction ?? "ورودی")),
        status: normalizeStatus(String(mapped.status ?? "پاسخ داده شده")),
        externalCallId: mapped.externalCallId ? String(mapped.externalCallId) : null,
        sourceId: src?.id ?? null,
        startedAt,
        endedAt,
        durationSec,
        waitSec,
        result: mapped.result ? String(mapped.result) : null,
      });
    });

    if (dryRun) {
      return ok({ total: rows.length, valid: valid.length, errors, dryRun: true });
    }
    if (valid.length === 0) return fail("هیچ سطر معتبری در فایل یافت نشد.", 422);

    const phones = [...new Set(valid.map((v) => v.phone))];
    const beneficiaries = await db.beneficiary.findMany({ where: { phone: { in: phones } }, select: { id: true, phone: true } });
    const bMap = new Map(beneficiaries.map((b) => [b.phone, b.id]));

    const created = await db.$transaction(
      valid.map((v) =>
        db.callRecord.create({
          data: {
            phone: v.phone,
            direction: v.direction,
            status: v.status,
            externalCallId: v.externalCallId,
            sourceId: v.sourceId,
            startedAt: v.startedAt,
            endedAt: v.endedAt,
            durationSec: v.durationSec,
            waitSec: v.waitSec,
            result: v.result,
            beneficiaryId: bMap.get(v.phone) ?? null,
            importedBatch: batchId,
            createdByUserId: auth.id,
          },
        })
      )
    );
    await logAudit(auth, "IMPORT", "CallRecord", batchId, { count: created.length, errors });
    return ok({ total: rows.length, imported: created.length, errors, batchId });
  } catch (e) {
    return handle(e);
  }
}
