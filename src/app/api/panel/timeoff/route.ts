import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { assertOwned, requireOwner } from "@/lib/guards";
import { addDays } from "@/lib/jalali";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const { data } = await db()
    .from("time_off")
    .select("id, staff_id, starts_at, ends_at, reason, staff:staff(name)")
    .eq("business_id", business.id)
    .gt("ends_at", new Date().toISOString())
    .order("starts_at");
  return { items: data ?? [] };
});

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر است");
const schema = z.object({
  staffId: z.string().uuid().nullable(),
  fromDate: date,
  toDate: date,
  reason: z.string().trim().max(100).optional(),
});

export const POST = handler(async (req) => {
  const { business } = await requireOwner();
  const b = schema.parse(await readJson(req));
  if (b.staffId) await assertOwned("staff", b.staffId, business.id);
  const to = b.toDate < b.fromDate ? b.fromDate : b.toDate;
  const { error } = await db().from("time_off").insert({
    business_id: business.id,
    staff_id: b.staffId,
    starts_at: new Date(`${b.fromDate}T00:00:00+03:30`).toISOString(),
    ends_at: new Date(`${addDays(to, 1)}T00:00:00+03:30`).toISOString(),
    reason: b.reason || null,
  });
  if (error) throw error;
  return { ok: true };
});
