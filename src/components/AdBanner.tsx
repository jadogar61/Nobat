/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { AdItem } from "@/lib/ads";

/** بنر تبلیغات؛ هر کارت با برچسب «تبلیغ» مشخص است */
export function AdBanner({ ads }: { ads: AdItem[] }) {
  if (!ads.length) return null;
  return (
    <section aria-label="تبلیغات" style={{ marginTop: 20 }}>
      <div className="scroller" style={{ gap: 10 }}>
        {ads.map((a) => {
          const inner = (
            <>
              {a.image_url && <img src={a.image_url} alt="" loading="lazy" style={{ width: "100%", height: 110, objectFit: "cover", borderRadius: 10 }} />}
              <div style={{ padding: "8px 4px 2px" }}>
                <span className="mute" style={{ fontSize: 11 }}>تبلیغ</span>
                <b style={{ display: "block" }}>{a.title}</b>
                {a.text && <span className="mute" style={{ fontSize: 13 }}>{a.text}</span>}
              </div>
            </>
          );
          const style = { flex: "0 0 auto", width: 240, padding: 8, display: "block", color: "inherit" } as const;
          return a.external ? (
            <a key={a.id} className="card" style={style} href={a.href} target="_blank" rel="sponsored noopener noreferrer">
              {inner}
            </a>
          ) : (
            <Link key={a.id} className="card" style={style} href={a.href}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
