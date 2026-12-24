// اعتبار پیامک یادآوری: صاحب کسب‌وکار بسته‌ی پیامک می‌خرد و هر یادآوری یک پیامک از اعتبارش کم می‌کند
import { db } from "./supabase";
import { HttpError, appUrl } from "./http";
import { requestPayment, verifyPayment, type Gateway } from "./gateway";
import { getPublicConfig } from "./config";

type Row = Record<string, any>;

export const SMS_PACKS = [50, 200, 500, 1000] as const;

/** هزینه‌ی هر پیامک (تومان)؛ صفر یعنی یادآوری رایگان است و اعتبار لازم ندارد */
export async function getSmsUnitPrice(): Promise<number> {
  const { data } = await db().from("settings").select("value").eq("key", "sms_unit_price").maybeSingle();
  const v = Number(data?.value ?? 0);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

export function packsFor(unit: number) {
  return unit > 0 ? SMS_PACKS.map((count) => ({ count, price: count * unit })).filter((p) => p.price >= 1000) : [];
}

export async function startSmsPayment(business: Row, count: number, mobile?: string): Promise<{ url: string }> {
  const unit = await getSmsUnitPrice();
  const pack = packsFor(unit).find((p) => p.count === count);
  if (!pack) throw new HttpError(400, "این بسته‌ی پیامک فعال نیست");
  let pay;
  try {
    pay = await requestPayment({
      amountToman: pack.price,
      description: `اعتبار ${count} پیامک یادآوری - ${business.name} - ${(await getPublicConfig()).name}`,
      callbackUrl: `${appUrl()}/api/payment/callback`,
      mobile,
      wages: [],
    });
  } catch (e) {
    console.error("[sms payment] request failed", e);
    throw new HttpError(502, "اتصال به درگاه پرداخت برقرار نشد؛ کمی بعد دوباره تلاش کنید");
  }
  const { error } = await db()
    .from("sms_payments")
    .insert({ business_id: business.id, sms_count: count, amount_toman: pack.price, gateway: pay.gateway, authority: pay.authority });
  if (error) throw error;
  return { url: pay.url };
}

/** اگر authority مربوط به اعتبار پیامک نباشد null برمی‌گرداند */
export async function finalizeSmsPayment(authority: string, gatewayOk: boolean): Promise<{ ok: boolean } | null> {
  const { data: pay } = await db().from("sms_payments").select("*").eq("authority", authority).maybeSingle();
  if (!pay) return null;
  if (pay.status === "paid") return { ok: true };
  if (pay.status === "failed") return { ok: false };

  const fail = async () => {
    await db().from("sms_payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "initiated");
    return { ok: false };
  };
  if (!gatewayOk) return fail();
  const v = await verifyPayment(authority, pay.amount_toman, pay.gateway as Gateway);
  if (!v.ok) return fail();

  const { data: claimed } = await db()
    .from("sms_payments")
    .update({ status: "paid", ref_id: v.refId, card_pan: v.cardPan, paid_at: new Date().toISOString() })
    .eq("id", pay.id)
    .eq("status", "initiated")
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: true };
  await db().rpc("add_sms_credits", { p_business: pay.business_id, p_count: pay.sms_count });
  return { ok: true };
}
