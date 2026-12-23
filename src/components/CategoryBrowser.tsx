"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toFaDigits } from "@/lib/format";
import type { CategoryDTO } from "@/types";
import { Empty } from "./ui";

function Tile({ c }: { c: CategoryDTO }) {
  return (
    <Link href={`/c/${c.slug}`} className="cat-tile" style={{ ["--h" as string]: c.hue }}>
      <span className="cat-ico" aria-hidden>
        {c.icon}
      </span>
      <span>
        <b>{c.name}</b>
        <small>{c.count ? `${toFaDigits(c.count)} مجموعه` : "به‌زودی"}</small>
      </span>
    </Link>
  );
}

/** دو مرحله: اول نوع خدمات (گروه)، بعد شغل. جستجو همیشه روی همه‌ی شغل‌ها کار می‌کند. */
export function CategoryBrowser({ categories }: { categories: CategoryDTO[] }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string | null>(null);

  const groups = useMemo(() => {
    const m = new Map<string, CategoryDTO[]>();
    for (const c of categories) m.set(c.group_name, [...(m.get(c.group_name) ?? []), c]);
    return [...m.entries()];
  }, [categories]);

  const s = q.trim();
  const found = useMemo(() => (s ? categories.filter((c) => c.name.includes(s) || c.group_name.includes(s)) : []), [categories, s]);
  const inGroup = group ? (groups.find(([g]) => g === group)?.[1] ?? []) : [];

  return (
    <section id="categories" aria-label="دسته‌بندی مشاغل">
      <input
        className="input"
        type="search"
        placeholder="دنبال چه کاری می‌گردید؟ مثلاً دندانپزشک، کارواش، ناخن…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="جست‌وجوی شغل"
      />

      {s ? (
        found.length ? (
          <div className="cat-grid" style={{ marginTop: 16 }}>
            {found.map((c) => (
              <Tile key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <Empty icon="🔎" title="شغلی با این نام پیدا نشد" text="عبارت دیگری را امتحان کنید." />
        )
      ) : group ? (
        <div className="cat-group">
          <div className="row" style={{ gap: 10, marginBottom: 12 }}>
            <button className="btn sm soft" onClick={() => setGroup(null)}>
              ← نوع خدمات
            </button>
            <h2 style={{ margin: 0 }}>{group}</h2>
          </div>
          <div className="cat-grid">
            {inGroup.map((c) => (
              <Tile key={c.id} c={c} />
            ))}
          </div>
        </div>
      ) : (
        <div className="cat-group">
          <h2>نوع خدمات را انتخاب کنید</h2>
          <div className="cat-grid">
            {groups.map(([name, list]) => (
              <button
                key={name}
                type="button"
                className="cat-tile"
                style={{ ["--h" as string]: list[0].hue, border: 0, font: "inherit", textAlign: "start", cursor: "pointer", width: "100%" }}
                onClick={() => setGroup(name)}
                aria-label={`${name}، ${toFaDigits(list.length)} شغل`}
              >
                <span className="cat-ico" aria-hidden>
                  {list[0].icon}
                </span>
                <span>
                  <b>{name}</b>
                  <small>{toFaDigits(list.length)} شغل</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
