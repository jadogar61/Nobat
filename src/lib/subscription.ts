// اشتراک ماهانه‌ی کسب‌وکارها: قیمت پلن‌ها را مدیر تعیین می‌کند و تمام مبلغ به پذیرنده‌ی اصلی (پلتفرم) می‌رسد
import { db } from "./supabase";
import { ttl } from "./cache";
import { HttpError, appUrl } from "./http";
import { requestPayment, verifyPayment, type Gateway } from "./gateway";
import { getPublicConfig } from "./config";

type Row = Record<string, any>;

export const PLAN_MONTHS = [1, 3, 6, 12] as const;
const DEFAULT_PRICES: Record<number, number> = { 1: 200_000, 3: 540_000, 6: 960_000, 12: 1_800_000 };

export type Plan = { months: number; price: number };
export type SubSettings = { required: boolean; plans: Plan[] };

/** تنظیمات اشتراک؛ قیمت صفر یعنی آن پلن غیرفعال است */
export function getSubSettings(): Promise<SubSettings> {
  return ttl("subsettings", 15_000, loadSubSettings);
}

async function loadSubSettings(): Promise<SubSettings> {
  const { data } = await db().from("settings").select("key, value").in("key", ["subscription_required", "subscription_plans"]);
  const m = new Map<string, unknown>((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value] as [string, unknown]));
  const stored = (m.get("subscription_plans") ?? {}) as Record<string, number>;
  const plans = PLAN_MONTHS.map((months) => {
    const raw = stored[String(months)];
    const price = Number(raw ?? DEFAULT_PRICES[months]);
    return { months, price: Number.isFinite(price) && price > 0 ? Math.round(price) : 0 };
  });
  return { required: m.get("subscription_required") === true, plans };
}

export const isActive = (endsAt: string | null | undefined) => !!endsAt && new Date(endsAt).getTime() > Date.now();

function addMonths(from: Date, months: number): Date {
  const d = new Date(from);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

export async function startSubscriptionPayment(business: Row, months: number, mobile?: string): Promise<{ url: string }> {
  const { plans } = await getSubSettings();
  const plan = plans.find((p) => p.months === months && p.price > 0);
  if (!plan) throw new HttpError(400, "این پلن فعال نیست");
  if (plan.price < 1000) throw new HttpError(400, "حداقل مبلغ پرداخت ۱٬۰۰۰ تومان است");

  let pay;
  try {
    pay = await requestPayment({
      amountToman: plan.price,
      description: `اشتراک ${months} ماهه ${(await getPublicConfig()).name} - ${business.name}`,
      callbackUrl: `${appUrl()}/api/payment/callback`,
      mobile,
      wages: [],
    });
  } catch (e) {
    console.error("[subscription] request failed", e);
    throw new HttpError(502, "اتصال به درگاه پرداخت برقرار نشد؛ کمی بعد دوباره تلاش کنید");
  }
  const { error } = await db()
    .from("subscription_payments")
    .insert({ business_id: business.id, plan_months: months, amount_toman: plan.price, gateway: pay.gateway, authority: pay.authority });
  if (error) throw error;
  return { url: pay.url };
}

/** اگر authority مربوط به اشتراک نباشد null برمی‌گرداند تا پرداخت نوبت بررسی شود */
export async function finalizeSubscription(authority: string, gatewayOk: boolean): Promise<{ ok: boolean } | null> {
  const { data: pay } = await db().from("subscription_payments").select("*").eq("authority", authority).maybeSingle();
  if (!pay) return null;
  if (pay.status === "paid") return { ok: true };
  if (pay.status === "failed") return { ok: false };

  const fail = async () => {
    await db().from("subscription_payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "initiated");
    return { ok: false };
  };
  if (!gatewayOk) return fail();
  const v = await verifyPayment(authority, pay.amount_toman, pay.gateway as Gateway);
  if (!v.ok) return fail();

  // فقط یک درخواست اجازه‌ی ثبت پرداخت و تمدید دارد (جلوگیری از تمدید دوباره با رفرش)
  const { data: claimed } = await db()
    .from("subscription_payments")
    .update({ status: "paid", ref_id: v.refId, card_pan: v.cardPan, paid_at: new Date().toISOString() })
    .eq("id", pay.id)
    .eq("status", "initiated")
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: true };

  const { data: b } = await db().from("businesses").select("status, subscription_ends_at").eq("id", pay.business_id).maybeSingle();
  const now = new Date();
  const base = b?.subscription_ends_at && new Date(b.subscription_ends_at) > now ? new Date(b.subscription_ends_at) : now;
  const patch: Row = { subscription_ends_at: addMonths(base, pay.plan_months).toISOString() };
  if (b?.status === "pending") patch.status = "approved"; // پرداخت اشتراک = فعال‌سازی
  await db().from("businesses").update(patch).eq("id", pay.business_id);
  return { ok: true };
}
