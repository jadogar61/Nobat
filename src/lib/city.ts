import { cookies } from "next/headers";

/** شهر انتخاب‌شده‌ی بازدیدکننده (کوکی ny_city)؛ خالی یعنی همه‌ی شهرها */
export async function selectedCity(): Promise<string | undefined> {
  try {
    const v = (await cookies()).get("ny_city")?.value;
    if (!v) return undefined;
    let c = v;
    try {
      c = decodeURIComponent(v);
    } catch {}
    return c && c !== "*" ? c : undefined;
  } catch {
    return undefined;
  }
}
