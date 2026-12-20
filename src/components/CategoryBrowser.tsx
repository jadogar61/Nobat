"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toFaDigits } from "@/lib/format";
import type { CategoryDTO } from "@/types";
import { Empty } from "./ui";

/** همه‌ی دسته‌های شغلی، گروه‌بندی‌شده، با جست‌وجوی فوری */
export function CategoryBrowser({ categories }: { categories: CategoryDTO[] }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string | null>(null);

  const groups = useMemo(() => [...new Set(categories.map((c) => c.group_name))], [categories]);
  const shown = useMemo(() => {
    const s = q.trim();
    return categories.filter((c) => (!group || c.group_name === group) && (!s || c.name.includes(s) || c.group_name.includes(s)));
  }, [categories, q, group]);

  const byGroup = useMemo(() => {
    const m = new Map<string, CategoryDTO[]>();
    for (const c of shown) m.set(c.group_name, [...(m.get(c.group_name) ?? []), c]);
    return [...m.entries()];
  }, [shown]);

  return (
    <section id="categories" aria-label="دسته‌بندی مشاغل">
      <div className="stack" style={{ gap: 12 }}>
        <input
          className="input"
          type="search"
          placeholder="دنبال چه کاری می‌گردید؟ مثلاً دندانپزشک، کارواش، ناخن…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="جست‌وجوی دسته‌ی شغلی"
        />
        <div className="scroller" role="group" aria-label="فیلتر گروه">
          <button className="chip" aria-pressed={group === null} onClick={() => setGroup(null)}>
            همه
          </button>
          {groups.map((g) => (
            <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>
              {g}
            </button>
          ))}
        </div>
      </div>

      {byGroup.length === 0 && <Empty icon="🔎" title="دسته‌ای با این نام پیدا نشد" text="عبارت دیگری را امتحان کنید یا «نوبت‌دهی عمومی» را ببینید." />}

      {byGroup.map(([name, list]) => (
        <div key={name} className="cat-group">
          <h2>{name}</h2>
          <div className="cat-grid">
            {list.map((c) => (
              <Link key={c.id} href={`/c/${c.slug}`} className="cat-tile" style={{ ["--h" as string]: c.hue }}>
                <span className="cat-ico" aria-hidden>
                  {c.icon}
                </span>
                <span>
                  <b>{c.name}</b>
                  <small>{c.count ? `${toFaDigits(c.count)} مجموعه` : "به‌زودی"}</small>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
