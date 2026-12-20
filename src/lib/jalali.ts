// تاریخ شمسی و ساعت تهران. داخل سیستم همه‌چیز میلادی (YYYY-MM-DD) ذخیره می‌شود و فقط نمایش شمسی است.

const TZ = "Asia/Tehran";
const OFFSET = "+03:30"; // ایران ساعت تابستانی ندارد

const noon = (d: string) => new Date(`${d}T12:00:00${OFFSET}`);
const fa = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: TZ, ...o });

export const todayISO = (): string => new Date().toLocaleDateString("en-CA", { timeZone: TZ });

export const isoDate = (iso: string): string => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });

export function addDays(d: string, n: number): string {
  return new Date(noon(d).getTime() + n * 86400000).toLocaleDateString("en-CA", { timeZone: TZ });
}

export const dayNum = (d: string) => fa({ day: "numeric" }).format(noon(d));
export const weekdayShort = (d: string) => fa({ weekday: "short" }).format(noon(d));
export const monthName = (d: string) => fa({ month: "long" }).format(noon(d));
export const longDate = (d: string) => fa({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(noon(d));
export const midDate = (d: string) => fa({ day: "numeric", month: "long" }).format(noon(d));

export const timeFa = (iso: string): string =>
  new Intl.DateTimeFormat("fa-IR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export const dateTimeFa = (iso: string): string => `${longDate(isoDate(iso))} — ${timeFa(iso)}`;

/** نام روزهای هفته به ترتیب ایران: 0 = شنبه */
export const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
