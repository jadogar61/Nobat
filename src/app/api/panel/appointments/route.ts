import { handler } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { addDays, todayISO } from "@/lib/jalali";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const RANGES: Record<string, [number, number]> = {
  today: [0, 0],
  week: [0, 6],
  month: [0, 29],
  past: [-30, -1],
};

export const GET = handler(async (req) => {
  const { business } = await requireOwner();
  const sp = req.nextUrl.searchParams;
  const range = sp.get("range") ?? "week";
  const status = sp.get("status");
  const today = todayISO();

  let q = db()
    .from("appointments")
    .select(
      "id, status, starts_at, ends_at, price, deposit_amount, extra, customer_note, service:services(name), staff:staff(name), customer:users!appointments_customer_id_fkey(name, phone), payments(status, amount_toman, business_share, refund_amount)",
    )
    .eq("business_id", business.id)
    .neq("status", "expired")
    .order("starts_at", { ascending: range === "past" ? false : true })
    .limit(300);

  if (range !== "all") {
    const [from, to] = RANGES[range] ?? RANGES.week;
    q = q.gte("starts_at", new Date(`${addDays(today, from)}T00:00:00+03:30`).toISOString()).lt("starts_at", new Date(`${addDays(today, to + 1)}T00:00:00+03:30`).toISOString());
  }
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const appointments = (data ?? []).map((a: Record<string, unknown>) => {
    const { payments, ...rest } = a as { payments?: unknown[] } & Record<string, unknown>;
    return { ...rest, payment: payments?.[0] ?? null };
  });
  return { appointments };
});
