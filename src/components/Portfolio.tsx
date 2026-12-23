/* eslint-disable @next/next/no-img-element */
export function Portfolio({ items }: { items: { id: string; image_url: string; caption: string | null }[] }) {
  if (!items.length) return null;
  return (
    <section style={{ marginTop: 28 }} aria-label="آلبوم نمونه‌کار">
      <h2 style={{ fontSize: 24 }}>نمونه‌کارها</h2>
      <div className="scroller" style={{ marginTop: 10, gap: 10 }}>
        {items.map((it) => (
          <figure key={it.id} style={{ margin: 0, flex: "0 0 auto", width: 200 }}>
            <img src={it.image_url} alt={it.caption ?? "نمونه‌کار"} loading="lazy" style={{ width: 200, height: 200, objectFit: "cover", borderRadius: 12 }} />
            {it.caption && <figcaption className="mute" style={{ fontSize: 12.5, marginTop: 4 }}>{it.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}
