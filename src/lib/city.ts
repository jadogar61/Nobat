import { cookies } from "next/headers";

/** شهر انتخاب‌شده‌ی بازدیدکننده (کوکی ny_city)؛ خالی یعنی همه‌ی شهرها */
export async function selectedCity(): Promise<string | undefined> {
  try {
    const v = (await cookies()).get("ny_city")?.value;
    if (!v) return undefined;
    try {
      return decodeURIComponent(v) || undefined;
    } catch {
      return v;
    }
  } catch {
    return undefined;
  }
}
