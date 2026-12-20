import { handler } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { addDays, todayISO } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const since = new Date(`${addDays(todayISO(), -30)}T00:00:00+03:30`).toISOString();
  const head = { count: "exact" as const, head: true };

  const [pending, approved, users, appts, refunds, { data: paid }, { data: all }] = await Promise.all([
    db().from("businesses").select("id", head).eq("status", "pending"),
    db().from("businesses").select("id", head).eq("status", "approved"),
    db().from("users").select("id", head),
    db().from("appointments").select("id", head).eq("status", "confirmed"),
    db().from("payments").select("id", head).eq("status", "refund_pending"),
    db().from("payments").select("amount_toman, platform_share, business_share").eq("status", "paid").gte("paid_at", since),
    db().from("payments").select("platform_share").eq("status", "paid"),
  ]);

  const sum = (rows: Record<string, number>[] | null, k: string) => (rows ?? []).reduce((s, r) => s + (r[k] ?? 0), 0);
  return {
    pendingBusinesses: pending.count ?? 0,
    approvedBusinesses: approved.count ?? 0,
    users: users.count ?? 0,
    upcomingAppointments: appts.count ?? 0,
    pendingRefunds: refunds.count ?? 0,
    volume30: sum(paid, "amount_toman"),
    commission30: sum(paid, "platform_share"),
    businessShare30: sum(paid, "business_share"),
    commissionTotal: sum(all, "platform_share"),
  };
});
