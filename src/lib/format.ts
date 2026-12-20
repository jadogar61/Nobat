// توابع خالص قالب‌بندی و اعتبارسنجی (بدون وابستگی؛ هم در سرور و هم در کلاینت)

const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";

export function toLatinDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String(FA.indexOf(d))).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
}

export function toFaDigits(v: string | number): string {
  return String(v).replace(/\d/g, (d) => FA[Number(d)]);
}

/** شماره موبایل ایران را به شکل 09xxxxxxxxx برمی‌گرداند یا null */
export function normalizePhone(input: string): string | null {
  let s = toLatinDigits(input).replace(/[\s\-()+]/g, "");
  if (s.startsWith("0098")) s = s.slice(4);
  else if (s.startsWith("98")) s = s.slice(2);
  if (s.startsWith("9") && s.length === 10) s = "0" + s;
  return /^09\d{9}$/.test(s) ? s : null;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("fa-IR").format(Math.round(n));
}

export function formatToman(n: number): string {
  return formatNumber(n) + " تومان";
}

/** اعتبارسنجی شبا (IR + ۲۴ رقم + کنترل mod 97) */
export function isValidIban(raw: string): boolean {
  const s = toLatinDigits(raw).replace(/\s/g, "").toUpperCase();
  if (!/^IR\d{24}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

export function cleanIban(raw: string): string {
  return toLatinDigits(raw).replace(/\s/g, "").toUpperCase();
}

export function maskPhone(p: string): string {
  return p.length === 11 ? `${p.slice(0, 4)}***${p.slice(7)}` : p;
}
