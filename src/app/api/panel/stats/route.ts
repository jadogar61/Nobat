import { handler } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { addDays, todayISO } from "@/lib/jalali";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const today = todayISO();
  const at = (d: string) => new Date(`${d}T00:00:00+03:30`).toISOString();
  const count = async (from: string, to: string, statuses: string[]) => {
    const { count: c } = await db()
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .in("status", statuses)
      .gte("starts_at", from)
      .lt("starts_at", to);
    return c ?? 0;
  };

  const [todayCount, weekCount, monthDone, { data: pays }, { count: pendingRefunds }] = await Promise.all([
    count(at(today), at(addDays(today, 1)), ["confirmed", "completed"]),
    count(at(today), at(addDays(today, 7)), ["confirmed"]),
    count(at(addDays(today, -30)), at(addDays(today, 1)), ["completed"]),
    db()
      .from("payments")
      .select("business_share")
      .eq("business_id", business.id)
      .eq("status", "paid")
      .gte("paid_at", at(addDays(today, -30))),
    db().from("payments").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "refund_pending"),
  ]);

  const revenue30 = (pays ?? []).reduce((s, p) => s + (p.business_share ?? 0), 0);
  const { count: services } = await db().from("services").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("is_active", true);
  return { todayCount, weekCount, monthDone, revenue30, pendingRefunds: pendingRefunds ?? 0, servicesCount: services ?? 0 };
});
