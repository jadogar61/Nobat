import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { assertOwned, requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const { business } = await requireOwner();
  const staffId = req.nextUrl.searchParams.get("staffId");
  let q = db().from("working_hours").select("weekday, start_time, end_time").eq("business_id", business.id).order("weekday").order("start_time");
  q = staffId ? q.eq("staff_id", staffId) : q.is("staff_id", null);
  const { data } = await q;
  return { rows: (data ?? []).map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })) };
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "ساعت نامعتبر است");
const schema = z.object({
  staffId: z.string().uuid().nullable(),
  rows: z.array(z.object({ weekday: z.number().int().min(0).max(6), start_time: hhmm, end_time: hhmm })).max(60),
});

// جایگزینی کامل ساعت‌های یک محدوده (کل مجموعه یا یک پرسنل)
export const PUT = handler(async (req) => {
  const { business } = await requireOwner();
  const { staffId, rows } = schema.parse(await readJson(req));
  if (staffId) await assertOwned("staff", staffId, business.id);

  const sorted = [...rows].sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    if (r.end_time <= r.start_time) throw new HttpError(400, "ساعت پایان باید بعد از ساعت شروع باشد");
    const prev = sorted[i - 1];
    if (prev && prev.weekday === r.weekday && prev.end_time > r.start_time) throw new HttpError(400, "بازه‌های یک روز نباید هم‌پوشانی داشته باشند");
  }

  let del = db().from("working_hours").delete().eq("business_id", business.id);
  del = staffId ? del.eq("staff_id", staffId) : del.is("staff_id", null);
  await del;
  if (sorted.length) {
    const { error } = await db()
      .from("working_hours")
      .insert(sorted.map((r) => ({ business_id: business.id, staff_id: staffId, ...r })));
    if (error) throw error;
  }
  return { ok: true };
});
