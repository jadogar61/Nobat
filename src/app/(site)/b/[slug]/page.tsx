import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingWizard } from "@/components/BookingWizard";
import { Reviews } from "@/components/Reviews";
import { Portfolio } from "@/components/Portfolio";
import { getBusinessPublic } from "@/lib/queries";
import { WEEKDAYS } from "@/lib/jalali";
import { toFaDigits } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await getBusinessPublic(slug).catch(() => null);
  return { title: b ? `نوبت ${b.name}` : "کسب‌وکار" };
}

export default async function BusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await getBusinessPublic(slug);
  if (!b) notFound();

  const byDay = new Map<number, string[]>();
  for (const h of b.hours) byDay.set(h.weekday, [...(byDay.get(h.weekday) ?? []), `${toFaDigits(h.start_time.slice(0, 5))} تا ${toFaDigits(h.end_time.slice(0, 5))}`]);

  return (
    <>
      <div
        className="biz-hero"
        style={{ ["--h" as string]: b.category.hue, ...(b.cover_url ? { backgroundImage: `url(${b.cover_url})` } : {}) }}
        aria-hidden
      >
        {!b.cover_url && b.category.icon}
      </div>
      <div className="wrap page" style={{ paddingTop: 20 }}>
        <div className="crumbs">
          <Link href="/">خانه</Link> / <Link href={`/c/${b.category.slug}`}>{b.category.name}</Link>
        </div>
        <div className="row" style={{ gap: 12 }}>
          {b.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.logo_url} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 14 }} />
          )}
          <h1 style={{ fontSize: "clamp(26px,5vw,40px)" }}>{b.name}</h1>
        </div>
        {!!b.rating_count && (
          <p className="mute" style={{ marginTop: 4 }}>
            <span style={{ color: "var(--saffron, #f0a329)" }} aria-hidden>★</span> <b className="num">{Number(b.rating_avg).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}</b> · {toFaDigits(b.rating_count)} نظر
          </p>
        )}
        <div className="row wrap-r mute" style={{ marginTop: 6, gap: 16 }}>
          {(b.city || b.address) && <span>📍 {[b.city, b.address].filter(Boolean).join("، ")}</span>}
          {b.lat != null && b.lng != null && (
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noopener noreferrer">
              🧭 مسیریابی
            </a>
          )}
          {b.phone && (
            <a className="ltr" href={`tel:${b.phone}`}>
              📞 {b.phone}
            </a>
          )}
        </div>
        {b.description && <p style={{ marginTop: 12, maxWidth: "70ch", color: "var(--ink-2)" }}>{b.description}</p>}

        {byDay.size > 0 && (
          <details style={{ marginTop: 12 }}>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>ساعت کاری</summary>
            <dl className="kv" style={{ marginTop: 10, maxWidth: 360 }}>
              {WEEKDAYS.map((name, i) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{byDay.get(i)?.join("، ") ?? "تعطیل"}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}

        {!!b.photos?.length && (
          <section style={{ marginTop: 20 }} aria-label="عکس‌های محیط">
            <div className="scroller" style={{ gap: 10 }}>
              {b.photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.url} src={p.url} alt="محیط کار" loading="lazy" style={{ flex: "0 0 auto", width: 220, height: 150, objectFit: "cover", borderRadius: 12 }} />
              ))}
            </div>
          </section>
        )}

        <BookingWizard business={b} />
        <Portfolio items={b.portfolio} />
        <Reviews slug={b.slug} />
      </div>
    </>
  );
}
