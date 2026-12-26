// درگاه پرداخت: زرین‌پال (با تسهیم/wages)، بیت‌پی (بدون تسهیم؛ کل مبلغ به حساب پلتفرم) یا درگاه آزمایشی داخلی (mock)
import { randomBytes } from "node:crypto";
import { appUrl } from "./http";

export type Wage = { iban: string; amountToman: number; description: string };
export type Gateway = "zarinpal" | "bitpay" | "mock";

const mode = () => process.env.PAYMENT_MODE ?? "mock";
const live = () => mode() === "zarinpal";

// ───────────── بیت‌پی ─────────────
// توجه: بر اساس مستندات وب‌سرویس بیت‌پی (v1)؛ پیش از انتشار حتماً با یک پرداخت کوچک واقعی آزمایش شود.
// کلید در متغیر محیطی BITPAY_API (فقط روی سرور) نگه‌داری می‌شود.
const bitpayKey = () => {
  const k = process.env.BITPAY_API;
  if (!k) throw new Error("BITPAY_API تنظیم نشده است");
  return k;
};

/** شناسه‌ی تراکنش بانکی که بیت‌پی در بازگشت می‌فرستد؛ فقط در همان درخواست callback لازم است */
const transIds = new Map<string, string>();
export function setBitpayTrans(idGet: string, transId: string) {
  transIds.set(idGet, transId);
  if (transIds.size > 500) transIds.delete(transIds.keys().next().value as string);
}

async function bitpayPost(path: string, fields: Record<string, string>) {
  const res = await fetch(`https://bitpay.ir/payment/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
  const text = await res.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text.trim();
  }
}

const sandbox = () => process.env.ZARINPAL_SANDBOX === "true";
const apiBase = () =>
  sandbox() ? "https://sandbox.zarinpal.com/pg/v4/payment" : "https://payment.zarinpal.com/pg/v4/payment";
const startPayBase = () => (sandbox() ? "https://sandbox.zarinpal.com/pg/StartPay/" : "https://payment.zarinpal.com/pg/StartPay/");

async function zp(path: string, body: unknown) {
  const res = await fetch(`${apiBase()}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>; errors?: unknown };
}

export async function requestPayment(p: {
  amountToman: number;
  description: string;
  callbackUrl: string;
  mobile?: string;
  wages: Wage[];
}): Promise<{ authority: string; url: string; gateway: Gateway }> {
  if (mode() === "bitpay") {
    const r = await bitpayPost("gateway-send", {
      api: bitpayKey(),
      amount: String(p.amountToman * 10), // ریال
      redirect: p.callbackUrl,
      factorId: randomBytes(6).toString("hex"),
      description: p.description.slice(0, 200),
    });
    const id = Number(r);
    if (!Number.isInteger(id) || id <= 0) throw new Error(`bitpay request failed: ${JSON.stringify(r)}`);
    return { authority: String(id), url: `https://bitpay.ir/payment/gateway-${id}-get`, gateway: "bitpay" };
  }
  if (!live()) {
    const authority = "MOCK" + randomBytes(10).toString("hex");
    return { authority, url: `${appUrl()}/pay/mock?authority=${authority}`, gateway: "mock" };
  }
  // زرین‌پال مبلغ را به ریال می‌گیرد
  const json = await zp("request.json", {
    merchant_id: process.env.ZARINPAL_MERCHANT_ID,
    amount: p.amountToman * 10,
    callback_url: p.callbackUrl,
    description: p.description,
    metadata: p.mobile ? { mobile: p.mobile } : undefined,
    // تسهیم: سهم صاحب کسب‌وکار مستقیم به شبایش می‌رود؛ باقی‌مانده (کمیسیون) برای پذیرنده‌ی اصلی (پلتفرم) می‌ماند
    wages: p.wages.length
      ? p.wages.map((w) => ({ iban: w.iban, amount: w.amountToman * 10, description: w.description }))
      : undefined,
  });
  const d = json.data;
  if (!d || d.code !== 100 || typeof d.authority !== "string") {
    throw new Error(`zarinpal request failed: ${JSON.stringify(json.errors ?? json)}`);
  }
  return { authority: d.authority, url: `${startPayBase()}${d.authority}`, gateway: "zarinpal" };
}

export async function verifyPayment(
  authority: string,
  amountToman: number,
  gateway: Gateway,
): Promise<{ ok: boolean; refId?: string; cardPan?: string }> {
  if (gateway === "mock") return { ok: true, refId: "MOCK-" + authority.slice(-8), cardPan: "6037-****-****-1234" };
  if (gateway === "bitpay") {
    const transId = transIds.get(authority);
    if (!transId) return { ok: false };
    const r = (await bitpayPost("gateway-result-second", { api: bitpayKey(), id_get: authority, trans_id: transId, json: "1" })) as {
      status?: number | string;
      amount?: number | string;
      cardNum?: string;
    };
    transIds.delete(authority);
    // ۱ = موفق ، ۱۱ = قبلاً تایید شده
    const st = Number(r?.status);
    if (st !== 1 && st !== 11) return { ok: false };
    // مبلغ پرداخت‌شده باید با مبلغ سفارش (به ریال) یکی باشد
    if (r.amount != null && Number(r.amount) !== amountToman * 10) return { ok: false };
    return { ok: true, refId: transId, cardPan: typeof r.cardNum === "string" ? r.cardNum : undefined };
  }
  const json = await zp("verify.json", {
    merchant_id: process.env.ZARINPAL_MERCHANT_ID,
    amount: amountToman * 10,
    authority,
  });
  const d = json.data;
  // ۱۰۰ = موفق ، ۱۰۱ = قبلاً تایید شده
  if (d && (d.code === 100 || d.code === 101)) {
    return { ok: true, refId: d.ref_id != null ? String(d.ref_id) : undefined, cardPan: typeof d.card_pan === "string" ? d.card_pan : undefined };
  }
  return { ok: false };
}
