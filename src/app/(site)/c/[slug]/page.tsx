import Link from "next/link";
import { notFound } from "next/navigation";
import { BusinessList } from "@/components/BusinessList";
import { getCategoryBySlug, listBusinesses } from "@/lib/queries";
import { selectedCity } from "@/lib/city";
import { AdBanner } from "@/components/AdBanner";
import { getActiveAds } from "@/lib/ads";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await getCategoryBySlug(slug).catch(() => null);
  return { title: c ? c.name : "دسته‌بندی" };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound();
  const city = await selectedCity();
  const [items, ads] = await Promise.all([listBusinesses({ categoryId: cat.id, city }), getActiveAds({ city, categoryId: cat.id })]);

  return (
    <>
      <div className="page-head" style={{ ["--h" as string]: cat.hue }}>
        <div className="wrap">
          <div className="crumbs">
            <Link href="/">خانه</Link> / {cat.group_name}
          </div>
          <div className="row">
            <span className="cat-ico" style={{ ["--h" as string]: cat.hue, width: 56, height: 56, fontSize: 30 }} aria-hidden>
              {cat.icon}
            </span>
            <div>
              <h1 style={{ fontSize: "clamp(26px,5vw,38px)" }}>{cat.name}</h1>
              <p className="mute">{items.length ? `${items.length.toLocaleString("fa-IR")} مجموعه آماده‌ی نوبت‌دهی` : "هنوز مجموعه‌ای ثبت نشده"}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap page" style={{ paddingTop: 8 }}>
        <AdBanner ads={ads} />
        {items.length > 0 ? (
          <BusinessList items={items} />
        ) : (
          <div className="empty">
            <div className="big" aria-hidden>
              {cat.icon}
            </div>
            <strong>اولین مجموعه‌ی «{cat.name}» باشید</strong>
            <p>کسب‌وکار خود را ثبت کنید تا مشتری‌ها همین‌جا نوبت بگیرند.</p>
            <Link className="btn" href="/start">
              ثبت کسب‌وکار
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
