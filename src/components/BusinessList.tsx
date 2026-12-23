import Link from "next/link";
import { formatNumber } from "@/lib/format";
import type { BusinessCard } from "@/types";

export function BusinessList({ items }: { items: BusinessCard[] }) {
  return (
    <div className="biz-grid">
      {items.map((b) => (
        <Link key={b.id} href={`/b/${b.slug}`} className="biz-card" style={{ ["--h" as string]: b.category.hue }}>
          <div className="biz-cover" style={b.cover_url ? { backgroundImage: `url(${b.cover_url})` } : undefined} aria-hidden>
            {!b.cover_url && b.category.icon}
          </div>
          <div className="biz-body">
            <b>{b.name}</b>
            <span className="mute" style={{ fontSize: 13 }}>
              {b.category.name}
              {b.city ? ` — ${b.city}` : ""}
            </span>
            {!!b.rating_count && (
              <span style={{ fontSize: 13.5 }}>
                <span aria-hidden>⭐</span> <b className="num">{Number(b.rating_avg).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}</b>
                <span className="mute"> ({b.rating_count.toLocaleString("fa-IR")} نظر)</span>
              </span>
            )}
            {b.fromPrice !== null && (
              <span style={{ fontSize: 13.5 }}>
                از <b className="num">{formatNumber(b.fromPrice)}</b> تومان
              </span>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
