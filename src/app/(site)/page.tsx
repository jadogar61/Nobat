import { CategoryBrowser } from "@/components/CategoryBrowser";
import { getCategories } from "@/lib/queries";
import type { CategoryDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  let categories: CategoryDTO[] = [];
  let failed = false;
  try {
    categories = await getCategories();
  } catch (e) {
    console.error("[home]", e);
    failed = true;
  }

  return (
    <div className="wrap page">
      <section className="hero">
        <div>
          <h1>هر نوبتی، فقط چند لمس فاصله دارد</h1>
          <p className="lead">
            آرایشگاه، دندانپزشک، کارواش، وکیل و ده‌ها شغل دیگر. ساعت‌های خالی را ببینید، بیعانه‌ی کوچکی بپردازید و نوبتتان همان لحظه قطعی می‌شود.
          </p>
          <form className="searchbar" action="/search" role="search">
            <input className="input" name="q" placeholder="نام مجموعه را جست‌وجو کنید" aria-label="جست‌وجوی مجموعه" />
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
            <span className="mute" style={{ fontSize: 13 }}>
              بیعانه ۵۰٬۰۰۰ تومان
            </span>
          </div>
        </div>
      </section>

      {failed && (
        <p className="notice" style={{ marginTop: 24 }}>
          اتصال به پایگاه داده برقرار نیست. فایل <span className="ltr">.env.local</span> و اجرای <span className="ltr">supabase/schema.sql</span> و <span className="ltr">npm run seed</span> را بررسی کنید.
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
