// محاسبات مالی — تابع خالص. همه‌ی مبالغ به «تومان» (عدد صحیح) هستند.

export type DepositRule = { type: "none" | "fixed" | "percent"; value: number };

/** حداقل مبلغ قابل پرداخت در درگاه (۱۰٬۰۰۰ ریال) */
export const MIN_PAYMENT = 1000;

export function computeDeposit(price: number, rule: DepositRule): number {
  if (rule.type === "none" || rule.value <= 0 || price <= 0) return 0;
  const raw = rule.type === "fixed" ? rule.value : Math.round((price * rule.value) / 100);
  const v = Math.min(raw, price);
  if (v >= MIN_PAYMENT) return v;
  return price >= MIN_PAYMENT ? MIN_PAYMENT : 0;
}

/** قانون بیعانه‌ی مؤثر: اگر خدمت قانون خودش را دارد همان، وگرنه قانون کسب‌وکار */
export function resolveRule(
  biz: { deposit_type: DepositRule["type"]; deposit_value: number },
  svc: { deposit_type: DepositRule["type"] | null; deposit_value: number },
): DepositRule {
  if (svc.deposit_type) return { type: svc.deposit_type, value: svc.deposit_value ?? 0 };
  return { type: biz.deposit_type, value: biz.deposit_value ?? 0 };
}

/** تقسیم مبلغ بین پلتفرم و کسب‌وکار */
export function splitPayment(amount: number, commissionPercent: number) {
  const pct = Math.min(Math.max(commissionPercent, 0), 100);
  const platform = Math.round((amount * pct) / 100);
  return { platform, business: amount - platform };
}

/** مبلغ بازگشتی هنگام لغو توسط مشتری، طبق سیاست کسب‌وکار */
export function computeRefund(o: {
  startsAtMs: number;
  nowMs: number;
  cancelHours: number;
  policy: "refund" | "forfeit";
  paid: number;
}): number {
  if (o.paid <= 0 || o.policy === "forfeit") return 0;
  const hoursLeft = (o.startsAtMs - o.nowMs) / 3600_000;
  return hoursLeft >= o.cancelHours ? o.paid : 0;
}
