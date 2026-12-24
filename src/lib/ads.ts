// تبلیغات: بنر در صفحه‌ی اصلی و دسته‌ها. مدیر رایگان می‌گذارد؛ صاحب کسب‌وکار با پرداخت هزینه.
import { db } from "./supabase";
import { ttl } from "./cache";
import { HttpError, appUrl } from "./http";
import { requestPayment, verifyPayment, type Gateway } from "./gateway";

type Row = Record<string, any>;

export const AD_DAYS = [7, 14, 30] as const;

export type AdPlan = { days: number; price: number };

/** قیمت پلن‌های تبلیغ؛ قیمت صفر یعنی آن پلن غیرفعال است */
export async function getAdPlans(): Promise<AdPlan[]> {
  const { data } = await db().from("settings").select("value").eq("key", "ad_prices").maybeSingle();
  const stored = (data?.value ?? {}) as Record<string, number>;
  return AD_DAYS.map((days) => {
    const p = Number(stored[String(days)] ?? 0);
    return { days, price: Number.isFinite(p) && p > 0 ? Math.round(p) : 0 };
  });
}

export type AdItem = { id: string; title: string; text: string | null; image_url: string | null; href: string; external: boolean };

export function getActiveAds(opts: { city?: string; categoryId?: string } = {}): Promise<AdItem[]> {
  return ttl(`ads:${opts.city ?? ""}:${opts.categoryId ?? ""}`, 30_000, () => loadActiveAds(opts));
}

async function loadActiveAds(opts: { city?: string; categoryId?: string }): Promise<AdItem[]> {
  try {
    let q = db()
      .from("ads")
      .select("id, title, text, image_url, link_url, business:businesses(slug)")
      .eq("status", "active")
      .gt("ends_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(30);
    if (opts.city) q = q.or(`city.is.null,city.eq.${opts.city.replace(/[,()]/g, " ").trim()}`);
    if (opts.categoryId) q = q.or(`category_id.is.null,category_id.eq.${opts.categoryId}`);
    const { data } = await q;
    const items: AdItem[] = [];
    for (const a of (data ?? []) as unknown as Row[]) {
      const link: string | null = a.link_url;
      const slug: string | undefined = a.business?.slug;
      const href = link || (slug ? `/b/${slug}` : "");
      if (!href) continue;
      items.push({ id: a.id, title: a.title, text: a.text, image_url: a.image_url, href, external: /^https?:\/\//i.test(href) });
    }
    // ترتیب تصادفی تا همه‌ی تبلیغ‌ها شانس دیده شدن داشته باشند
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items.slice(0, 6);
  } catch (e) {
    console.error("[ads]", e);
    return [];
  }
}

export async function startAdPayment(business: Row, adId: string, days: number, mobile?: string): Promise<{ url: string }> {
  const plan = (await getAdPlans()).find((p) => p.days === days && p.price > 0);
  if (!plan) throw new HttpError(400, "این پلن تبلیغ فعال نیست");
  if (plan.price < 1000) throw new HttpError(400, "حداقل مبلغ پرداخت ۱٬۰۰۰ تومان است");
  let pay;
  try {
    pay = await requestPayment({
      amountToman: plan.price,
      description: `تبلیغ ${days} روزه - ${business.name}`,
      callbackUrl: `${appUrl()}/api/payment/callback`,
      mobile,
      wages: [],
    });
  } catch (e) {
    console.error("[ad payment] request failed", e);
    throw new HttpError(502, "اتصال به درگاه پرداخت برقرار نشد؛ کمی بعد دوباره تلاش کنید");
  }
  const { error } = await db()
    .from("ad_payments")
    .insert({ ad_id: adId, business_id: business.id, days, amount_toman: plan.price, gateway: pay.gateway, authority: pay.authority });
  if (error) throw error;
  return { url: pay.url };
}

/** اگر authority مربوط به تبلیغ نباشد null برمی‌گرداند */
export async function finalizeAdPayment(authority: string, gatewayOk: boolean): Promise<{ ok: boolean } | null> {
  const { data: pay } = await db().from("ad_payments").select("*").eq("authority", authority).maybeSingle();
  if (!pay) return null;
  if (pay.status === "paid") return { ok: true };
  if (pay.status === "failed") return { ok: false };

  const fail = async () => {
    await db().from("ad_payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "initiated");
    return { ok: false };
  };
  if (!gatewayOk) return fail();
  const v = await verifyPayment(authority, pay.amount_toman, pay.gateway as Gateway);
  if (!v.ok) return fail();

  const { data: claimed } = await db()
    .from("ad_payments")
    .update({ status: "paid", ref_id: v.refId, card_pan: v.cardPan, paid_at: new Date().toISOString() })
    .eq("id", pay.id)
    .eq("status", "initiated")
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: true };

  const now = new Date();
  await db()
    .from("ads")
    .update({ status: "active", starts_at: now.toISOString(), ends_at: new Date(now.getTime() + pay.days * 86_400_000).toISOString() })
    .eq("id", pay.ad_id);
  return { ok: true };
}
