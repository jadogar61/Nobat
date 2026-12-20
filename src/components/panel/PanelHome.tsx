"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { formatNumber, toFaDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { Loading, StatusBadge, Empty } from "../ui";
import { timeFa } from "@/lib/jalali";
import type { AppointmentStatus } from "@/types";

type Biz = { business: { name: string; slug: string; status: string; iban: string | null; deposit_type: string; category: { name: string } } | null; commission: number };
type Stats = { todayCount: number; weekCount: number; monthDone: number; revenue30: number; pendingRefunds: number; servicesCount: number };
type Row = { id: string; status: AppointmentStatus; starts_at: string; service: { name: string }; staff: { name: string }; customer: { name: string | null; phone: string } };

function Inner() {
  const welcome = useSearchParams().get("welcome");
  const biz = useFetch<Biz>("/api/panel/business");
  const stats = useFetch<Stats>("/api/panel/stats");
  const today = useFetch<{ appointments: Row[] }>("/api/panel/appointments?range=today");

  if (biz.loading || stats.loading) return <Loading />;
  const b = biz.data?.business;
  const s = stats.data;
  if (!b || !s) return <p className="notice bad">{biz.error ?? stats.error ?? "خطا در بارگذاری"}</p>;

  const todo = [
    { done: s.servicesCount > 0, text: "حداقل یک خدمت اضافه کنید", href: "/panel/services" },
    { done: !!b.iban, text: "شماره‌ی شبا را برای دریافت بیعانه ثبت کنید", href: "/panel/settings" },
    { done: b.status === "approved", text: "منتظر تایید مدیریت بمانید تا مجموعه در لیست نمایش داده شود", href: "/panel/settings" },
  ];
  const incomplete = todo.filter((t) => !t.done);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row between wrap-r">
        <div>
          <h1 style={{ fontSize: 32 }}>{welcome ? "خوش آمدید 👋" : b.name}</h1>
          <p className="mute">{b.category.name}</p>
        </div>
        {b.status === "approved" && (
          <Link className="btn soft" href={`/b/${b.slug}`} target="_blank">
            دیدن صفحه‌ی عمومی
          </Link>
        )}
      </div>

      {incomplete.length > 0 && (
        <section className="card" aria-label="مراحل راه‌اندازی">
          <h3>برای شروع، این کارها را انجام دهید</h3>
          <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 8 }}>
            {todo.map((t) => (
              <li key={t.text} className="row">
                <span aria-hidden>{t.done ? "✅" : "⬜"}</span>
                {t.done ? <span className="mute" style={{ textDecoration: "line-through" }}>{t.text}</span> : <Link href={t.href} style={{ color: "var(--brand-ink)", fontWeight: 600 }}>{t.text}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="stats">
        <div className="stat"><small>نوبت‌های امروز</small><b className="num">{toFaDigits(s.todayCount)}</b></div>
        <div className="stat"><small>نوبت‌های ۷ روز آینده</small><b className="num">{toFaDigits(s.weekCount)}</b></div>
        <div className="stat"><small>انجام‌شده در ۳۰ روز</small><b className="num">{toFaDigits(s.monthDone)}</b></div>
        <div className="stat"><small>بیعانه‌ی دریافتی ۳۰ روز</small><b className="num" style={{ fontSize: 24 }}>{formatNumber(s.revenue30)}</b><small>تومان، سهم شما</small></div>
      </div>

      {s.pendingRefunds > 0 && <p className="notice">{toFaDigits(s.pendingRefunds)} بازگشت بیعانه در حال انجام توسط مدیریت است.</p>}

      <section>
        <div className="row between" style={{ marginBottom: 10 }}>
          <h2>نوبت‌های امروز</h2>
          <Link className="btn sm ghost" href="/panel/appointments">همه‌ی نوبت‌ها</Link>
        </div>
        {today.loading ? (
          <Loading rows={2} />
        ) : (today.data?.appointments ?? []).length === 0 ? (
          <div className="card flat"><Empty icon="☕" title="امروز نوبتی ندارید" /></div>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {today.data!.appointments.map((a) => (
              <div key={a.id} className="card flat row">
                <b className="num" style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 400, minWidth: 64 }}>{timeFa(a.starts_at)}</b>
                <div className="grow">
                  <b>{a.customer.name || a.customer.phone}</b>
                  <div className="mute" style={{ fontSize: 13 }}>{a.service.name} — {a.staff.name}</div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="hint">کمیسیون پلتفرم از هر بیعانه {toFaDigits(biz.data?.commission ?? 0)}٪ است و باقی‌مانده مستقیم به شبای شما واریز می‌شود ({b.iban ? "شبا ثبت شده" : "شبا هنوز ثبت نشده"}).</p>
    </div>
  );
}

export default function PanelHome() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
