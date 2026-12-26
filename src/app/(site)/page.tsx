import { CategoryBrowser } from "@/components/CategoryBrowser";
import { getCategories } from "@/lib/queries";
import { selectedCity } from "@/lib/city";
import { AdBanner } from "@/components/AdBanner";
import { getActiveAds, type AdItem } from "@/lib/ads";
import type { CategoryDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  let categories: CategoryDTO[] = [];
  let ads: AdItem[] = [];
  let failed = false;
  let reason = "";
  try {
    const city = await selectedCity();
    [categories, ads] = await Promise.all([getCategories(city), getActiveAds({ city })]);
  } catch (e) {
    console.error("[home]", e);
    failed = true;
    const o = e as { message?: string; details?: string; code?: string; hint?: string };
    reason = [o?.message, o?.details, o?.code, o?.hint].filter(Boolean).join(" | ") || (e instanceof Error ? e.message : JSON.stringify(e));
  }

  return (
    <div className="wrap page">
      <section className="hero">
        <div>
          <h1>هر نوبتی، فقط چند لمس فاصله دارد</h1>
          <form className="searchbar" action="/search" role="search">
            <input className="input" name="q" placeholder="نام مجموعه، فرد یا شغل را جست‌وجو کنید" aria-label="جست‌وجوی مجموعه" />
            <button className="btn" type="submit">
              جست‌وجو
            </button>
          </form>
        </div>

        {/* نمونه‌ی بلیت نوبت: همان چیزی که بعد از رزرو دریافت می‌کنید */}
        <div className="ticket hero-ticket" aria-hidden style={{ ["--tone" as string]: "hsl(335 60% 52%)" }}>
          <div className="accent" />
          <div className="row" style={{ marginTop: 6 }}>
            <span className="cat-ico" style={{ ["--h" as string]: 335 }}>
              ✂️
            </span>
            <div className="grow">
              <b>آرایشگاه مردانه‌ی نمونه</b>
              <div className="mute" style={{ fontSize: 13 }}>
                اصلاح سر و صورت
              </div>
            </div>
          </div>
          <div className="cut" />
          <div className="when">شنبه ۲۸ آذر — ۱۰:۳۰</div>
          <div className="cut" />
          <div className="row between">
            <span className="stamp">✓ نوبت تایید شد</span>
          </div>
        </div>
      </section>

      <AdBanner ads={ads} />

      {failed && (
        <p className="notice" style={{ marginTop: 24 }}>
          اتصال به پایگاه داده برقرار نیست. فایل <span className="ltr">.env.local</span> و اجرای <span className="ltr">supabase/schema.sql</span> و <span className="ltr">npm run seed</span> را بررسی کنید.
          <br />
          <span className="ltr" style={{ fontSize: 12, wordBreak: "break-all" }}>علت: {reason}</span>
        </p>
      )}
      {!failed && categories.length === 0 && (
        <p className="notice info" style={{ marginTop: 24 }}>
          هنوز دسته‌ای ثبت نشده است. دستور <span className="ltr">npm run seed</span> را اجرا کنید.
        </p>
      )}
      {categories.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <CategoryBrowser categories={categories} />
        </div>
      )}
    </div>
  );
}
