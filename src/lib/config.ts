// تنظیمات عمومی که مدیر کل در پنل عوض می‌کند: نام برنامه، شماره‌ی پشتیبانی، شهرها
import { db } from "./supabase";
import { clearCache } from "./cache";
import { DEFAULT_CITIES } from "@/data/cities";

export type PublicConfig = { name: string; supportPhone: string; cities: string[] };

const defaults = (): PublicConfig => ({ name: "نوبت تو", supportPhone: "", cities: [] });
let cache: { at: number; v: PublicConfig } | null = null;

export function resetConfigCache() {
  cache = null;
  clearCache();
}

/** نتیجه ۳۰ ثانیه در حافظه می‌ماند تا هر صفحه یک درخواست اضافه به دیتابیس نزند */
export async function getPublicConfig(): Promise<PublicConfig> {
  if (cache && Date.now() - cache.at < 30_000) return cache.v;
  const v = defaults();
  try {
    const { data } = await db().from("settings").select("key, value").in("key", ["app_name", "support_phone", "cities"]);
    for (const r of (data ?? []) as { key: string; value: unknown }[]) {
      if (r.key === "app_name" && typeof r.value === "string" && r.value.trim()) v.name = r.value.trim();
      if (r.key === "support_phone" && typeof r.value === "string") v.supportPhone = r.value.trim();
      if (r.key === "cities" && Array.isArray(r.value)) v.cities = r.value.filter((x): x is string => typeof x === "string" && !!x.trim());
    }
  } catch (e) {
    console.error("[config]", e);
  }
  if (!v.cities.length) v.cities = DEFAULT_CITIES; // مدیر هنوز لیستی نگذاشته؛ لیست پیش‌فرض شهرهای ایران
  cache = { at: Date.now(), v };
  return v;
}
