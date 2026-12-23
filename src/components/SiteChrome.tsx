"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMe } from "./hooks";
import { useConfig } from "./Providers";

export function Logo({ href = "/" }: { href?: string }) {
  const { name } = useConfig();
  return (
    <Link href={href} className="logo" aria-label={name}>
      <span className="logo-mark" aria-hidden>
        ✓
      </span>
      {name}
    </Link>
  );
}

/** انتخاب شهر: در کوکی ذخیره می‌شود و لیست‌ها فقط همان شهر را نشان می‌دهند */
export function CitySelect() {
  const { cities } = useConfig();
  const router = useRouter();
  const [city, setCity] = useState("");
  useEffect(() => {
    const m = document.cookie.match(/(?:^|; )ny_city=([^;]*)/);
    if (m) {
      try {
        setCity(decodeURIComponent(m[1]));
      } catch {}
    }
  }, []);
  if (!cities.length) return null;
  return (
    <select
      className="input"
      style={{ width: "auto", minHeight: 36, padding: "4px 10px" }}
      aria-label="انتخاب شهر"
      value={city}
      onChange={(e) => {
        const v = e.target.value;
        setCity(v);
        document.cookie = `ny_city=${encodeURIComponent(v)}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
    >
      <option value="">همه‌ی شهرها</option>
      {cities.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}

const NAV = [
  { href: "/", label: "خانه", icon: "🏠" },
  { href: "/my", label: "نوبت‌های من", icon: "🗓️" },
  { href: "/account", label: "حساب من", icon: "👤" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function SiteHeader() {
  const path = usePathname();
  const { user, loading } = useMe();
  return (
    <header className="topbar">
      <div className="wrap">
        <Logo />
        <nav className="topnav" aria-label="ناوبری اصلی">
          {NAV.slice(0, 2).map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="grow" />
        <CitySelect />
        {!loading &&
          (user ? (
            <div className="row" style={{ gap: 8 }}>
              {user.role === "admin" && (
                <Link className="btn sm soft" href="/admin">
                  مدیریت کل
                </Link>
              )}
              {(user.hasBusiness || user.role === "owner") && (
                <Link className="btn sm soft" href="/panel">
                  پنل مجموعه
                </Link>
              )}
              <Link className="btn sm ghost" href="/account">
                {user.name || "حساب من"}
              </Link>
            </div>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              <Link className="btn sm ghost" href="/start">
                ثبت کسب‌وکار
              </Link>
              <Link className="btn sm" href={`/login?next=${encodeURIComponent(path)}`}>
                ورود
              </Link>
            </div>
          ))}
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bottomnav" aria-label="ناوبری اپ">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}>
          <span aria-hidden>{n.icon}</span>
          <span>{n.label}</span>
        </Link>
      ))}
    </nav>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** پیشنهاد نصب اپ: اندروید/دسکتاپ با رویداد بومی، آیفون با راهنمای «افزودن به صفحه‌ی اصلی» */
export function InstallBanner() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  const { name } = useConfig();

  useEffect(() => {
    try {
      if (localStorage.getItem("ny_install_dismissed")) return;
    } catch {}
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (standalone) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      setIos(true);
      setHidden(false);
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem("ny_install_dismissed", "1");
    } catch {}
  };

  if (hidden || (!evt && !ios)) return null;
  return (
    <div className="install" role="dialog" aria-label="نصب اپ">
      <span style={{ fontSize: 26 }} aria-hidden>
        📲
      </span>
      <div className="grow" style={{ fontSize: 13.5, lineHeight: 1.7 }}>
        {evt ? `${name} را روی گوشی نصب کنید تا همیشه یک لمس باشد.` : "برای نصب: دکمه‌ی اشتراک‌گذاری مرورگر را بزنید و «افزودن به صفحه‌ی اصلی» را انتخاب کنید."}
      </div>
      {evt && (
        <button
          className="btn sm saffron"
          onClick={async () => {
            await evt.prompt();
            await evt.userChoice.catch(() => null);
            dismiss();
          }}
        >
          نصب
        </button>
      )}
      <button className="btn sm ghost" style={{ color: "inherit", borderColor: "rgb(255 255 255 / .25)" }} onClick={dismiss} aria-label="بستن">
        ✕
      </button>
    </div>
  );
}
