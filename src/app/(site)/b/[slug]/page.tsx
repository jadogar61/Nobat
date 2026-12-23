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
        <h1 style={{ fontSize: "clamp(26px,5vw,40px)" }}>{b.name}</h1>
        {!!b.rating_count && (
          <p className="mute" style={{ marginTop: 4 }}>
            <span style={{ color: "var(--saffron, #f0a329)" }} aria-hidden>★</span> <b className="num">{Number(b.rating_avg).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}</b> · {toFaDigits(b.rating_count)} نظر
          </p>
        )}
        <div className="row wrap-r mute" style={{ marginTop: 6, gap: 16 }}>
          {(b.city || b.address) && <span>📍 {[b.city, b.address].filter(Boolean).join("، ")}</span>}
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

        <BookingWizard business={b} />
        <Portfolio items={b.portfolio} />
        <Reviews slug={b.slug} />
      </div>
    </>
  );
}
