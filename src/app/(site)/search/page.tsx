import { BusinessList } from "@/components/BusinessList";
import { listBusinesses } from "@/lib/queries";
import { selectedCity } from "@/lib/city";

export const dynamic = "force-dynamic";
export const metadata = { title: "جست‌وجو" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const items = q.trim() ? await listBusinesses({ q, city: await selectedCity() }) : [];
  return (
    <div className="wrap page">
      <form className="searchbar" action="/search" role="search" style={{ marginTop: 0, maxWidth: "none" }}>
        <input className="input" name="q" defaultValue={q} placeholder="نام مجموعه، نام فرد یا شغل" aria-label="جست‌وجو" />
        <button className="btn" type="submit">
          جست‌وجو
        </button>
      </form>
      <div style={{ marginTop: 20 }}>
        {!q.trim() ? (
          <p className="mute">نام مجموعه، نام فرد یا شغل را بنویسید.</p>
        ) : items.length ? (
          <BusinessList items={items} />
        ) : (
          <div className="empty">
            <div className="big" aria-hidden>
              🔎
            </div>
            <strong>چیزی برای «{q}» پیدا نشد</strong>
            <p>نوشته‌ی دیگری را امتحان کنید یا از دسته‌بندی‌های صفحه‌ی اصلی استفاده کنید.</p>
          </div>
        )}
      </div>
    </div>
  );
}
