import { db } from "./supabase";

export type Balance = {
  business_id: string;
  name: string;
  iban: string | null;
  iban_owner_name: string | null;
  earned: number; // سهم قابل پرداخت (نوبت برگزارشده یا تسویه‌شده)
  settled: number; // تاکنون واریز شده
  owed: number; // earned − settled
  upcoming: number; // سهم نوبت‌های آینده؛ هنوز موعد پرداخت نرسیده
  pendingRefund: number; // سهم نوبت‌هایی که بازگشت وجهشان هنوز تعیین‌تکلیف نشده
};

type PayRow = {
  business_id: string;
  status: string;
  amount_toman: number;
  business_share: number;
  refund_amount: number;
  appointment: { ends_at: string } | { ends_at: string }[] | null;
};

async function allRows<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** بدهی پلتفرم به هر کسب‌وکار. فقط پرداخت‌های نوبت؛ اشتراک/تبلیغ/پیامک کاملاً درآمد پلتفرم‌اند. */
export async function computeBalances(onlyBusiness?: string): Promise<Balance[]> {
  const pays = await allRows<PayRow>((a, b) => {
    let q = db()
      .from("payments")
      .select("business_id, status, amount_toman, business_share, refund_amount, appointment:appointments(ends_at)")
      .in("status", ["paid", "refund_pending", "refunded"])
      .order("created_at", { ascending: true })
      .range(a, b);
    if (onlyBusiness) q = q.eq("business_id", onlyBusiness);
    return q as unknown as PromiseLike<{ data: PayRow[] | null; error: { message: string } | null }>;
  });
  const sets = await allRows<{ business_id: string; amount_toman: number }>((a, b) => {
    let q = db().from("settlements").select("business_id, amount_toman").order("paid_at", { ascending: true }).range(a, b);
    if (onlyBusiness) q = q.eq("business_id", onlyBusiness);
    return q as unknown as PromiseLike<{ data: { business_id: string; amount_toman: number }[] | null; error: { message: string } | null }>;
  });

  const now = Date.now();
  const m = new Map<string, { earned: number; upcoming: number; pendingRefund: number; settled: number }>();
  const get = (id: string) => {
    let v = m.get(id);
    if (!v) m.set(id, (v = { earned: 0, upcoming: 0, pendingRefund: 0, settled: 0 }));
    return v;
  };
  for (const p of pays) {
    const v = get(p.business_id);
    const ap = Array.isArray(p.appointment) ? p.appointment[0] : p.appointment;
    if (p.status === "refund_pending") {
      v.pendingRefund += p.business_share;
    } else if (p.status === "refunded") {
      // بخشی که بازگردانده نشده، به نسبت سهم کسب‌وکار به او می‌رسد
      const kept = Math.max(0, p.amount_toman - p.refund_amount);
      v.earned += p.amount_toman > 0 ? Math.round((kept * p.business_share) / p.amount_toman) : 0;
    } else if (ap && new Date(ap.ends_at).getTime() <= now) {
      v.earned += p.business_share;
    } else {
      v.upcoming += p.business_share;
    }
  }
  for (const s of sets) get(s.business_id).settled += s.amount_toman;

  const ids = [...m.keys()];
  if (!ids.length) return [];
  const { data: biz } = await db().from("businesses").select("id, name, iban, iban_owner_name").in("id", ids);
  const info = new Map((biz ?? []).map((b) => [b.id as string, b]));
  return ids
    .map((id) => {
      const v = m.get(id)!;
      const b = info.get(id);
      return {
        business_id: id,
        name: (b?.name as string) ?? "—",
        iban: (b?.iban as string | null) ?? null,
        iban_owner_name: (b?.iban_owner_name as string | null) ?? null,
        earned: v.earned,
        settled: v.settled,
        owed: v.earned - v.settled,
        upcoming: v.upcoming,
        pendingRefund: v.pendingRefund,
      };
    })
    .sort((a, b) => b.owed - a.owed);
}
