// درگاه پرداخت: زرین‌پال (با تسهیم/wages) یا درگاه آزمایشی داخلی (mock)
import { randomBytes } from "node:crypto";
import { appUrl } from "./http";

export type Wage = { iban: string; amountToman: number; description: string };
export type Gateway = "zarinpal" | "mock";

const live = () => (process.env.PAYMENT_MODE ?? "mock") === "zarinpal";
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
