"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Logo } from "./SiteChrome";

export type NavItem = { href: string; label: string; icon: string; exact?: boolean };

/** قالب مشترک پنل مدیر مغازه و پنل ادمین: سایدبار در دسکتاپ، تب‌های بالا در موبایل */
export function Shell({ title, items, user, children }: { title: string; items: NavItem[]; user: string; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const active = (i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));

  return (
    <div className="shell">
      <aside className="side" aria-label={title}>
        <Logo />
        <div className="mute" style={{ padding: "0 12px 10px", fontSize: 13 }}>{title}</div>
        {items.map((i) => (
          <Link key={i.href} className="item" href={i.href} aria-current={active(i) ? "page" : undefined}>
            <span aria-hidden>{i.icon}</span>
            {i.label}
          </Link>
        ))}
        <div className="grow" />
        <Link className="item" href="/">
          <span aria-hidden>↗</span>نمای مشتری
        </Link>
        <div className="row between" style={{ padding: "8px 12px" }}>
          <span className="mute" style={{ fontSize: 13 }}>{user}</span>
          <button
            className="btn sm ghost"
            onClick={async () => {
              await api("/api/auth/logout", { method: "POST" });
              router.replace("/");
              router.refresh();
            }}
          >
            خروج
          </button>
        </div>
      </aside>

      <div>
        <nav className="tabs" aria-label={title}>
          {items.map((i) => (
            <Link key={i.href} href={i.href} aria-current={active(i) ? "page" : undefined}>
              {i.icon} {i.label}
            </Link>
          ))}
          <Link href="/">↗ مشتری</Link>
        </nav>
        <main className="shell-main">
          <div className="wrap">{children}</div>
        </main>
      </div>
    </div>
  );
}
