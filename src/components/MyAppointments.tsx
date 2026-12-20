"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { formatToman, toFaDigits } from "@/lib/format";
import { dateTimeFa, isoDate, longDate, timeFa } from "@/lib/jalali";
import { computeRefund } from "@/lib/money";
import type { AppointmentDTO } from "@/types";
import { useFetch } from "./hooks";
import { useToast } from "./Providers";
import { Empty, ErrorBox, Loading, Sheet, StatusBadge, Spinner } from "./ui";

export function MyAppointments() {
  const { data, error, loading, reload } = useFetch<{ appointments: AppointmentDTO[] }>("/api/appointments");
  const toast = useToast();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [cancelling, setCancelling] = useState<AppointmentDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const list = data?.appointments ?? [];
    const up = list
      .filter((a) => new Date(a.ends_at).getTime() >= now && ["confirmed", "pending_payment"].includes(a.status))
      .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
    return { upcoming: up, past: list.filter((a) => !up.includes(a)) };
  }, [data]);

  if (error === "ابتدا وارد حساب خود شوید") {
    return (
      <Empty icon="🔐" title="برای دیدن نوبت‌ها وارد شوید" text="نوبت‌هایی که با شماره‌ی شما ثبت شده، بعد از ورود اینجا نمایش داده می‌شود.">
        <Link className="btn" href="/login?next=/my">
          ورود با شماره موبایل
        </Link>
      </Empty>
    );
  }
  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  const list = tab === "upcoming" ? upcoming : past;

  const refundFor = (a: AppointmentDTO) =>
    a.payment?.status === "paid"
      ? computeRefund({
          startsAtMs: new Date(a.starts_at).getTime(),
          nowMs: Date.now(),
          cancelHours: a.business.cancel_hours,
          policy: a.business.refund_policy,
          paid: a.payment.amount_toman,
        })
      : 0;

  async function doCancel() {
    if (!cancelling) return;
    setBusy(true);
    try {
      const r = await api<{ refund: number }>(`/api/appointments/${cancelling.id}/cancel`, { method: "POST" });
      toast.ok(r.refund > 0 ? `نوبت لغو شد؛ ${formatToman(r.refund)} بازگردانده می‌شود` : "نوبت لغو شد");
      setCancelling(null);
      reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "لغو نوبت انجام نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row between" style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 32 }}>نوبت‌های من</h1>
        <div className="seg" role="group" aria-label="نوع نوبت">
          <button aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>
            پیش‌رو{upcoming.length ? ` (${toFaDigits(upcoming.length)})` : ""}
          </button>
          <button aria-pressed={tab === "past"} onClick={() => setTab("past")}>
            گذشته
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        tab === "upcoming" ? (
          <Empty icon="🗓️" title="نوبت پیش‌رویی ندارید" text="یک شغل انتخاب کنید و ساعت خالی را رزرو کنید.">
            <Link className="btn" href="/">
              دیدن دسته‌بندی‌ها
            </Link>
          </Empty>
        ) : (
          <Empty icon="🗂️" title="هنوز نوبت قبلی ندارید" />
        )
      ) : (
        <div className="grid-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          {list.map((a) => (
            <article key={a.id} className={`ticket appt s-${a.status} ${tab === "past" ? "past" : ""}`}>
              <div className="accent" />
              <div className="row between" style={{ marginTop: 6 }}>
                <div>
                  <b style={{ fontSize: 16 }}>{a.business.name}</b>
                  <div className="mute" style={{ fontSize: 13 }}>
                    {a.service.name}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
              <div className="cut" />
              <div style={{ fontFamily: "var(--font-display)", fontSize: 24, lineHeight: 1.5 }}>
                {longDate(isoDate(a.starts_at))} — <span className="num">{timeFa(a.starts_at)}</span>
              </div>
              <dl className="kv" style={{ marginTop: 10 }}>
                <div>
                  <dt>نزد</dt>
                  <dd>{a.staff.name}</dd>
                </div>
                {a.deposit_amount > 0 && (
                  <div>
                    <dt>بیعانه</dt>
                    <dd className="num">
                      {formatToman(a.deposit_amount)}
                      {a.payment?.status === "refund_pending" || a.payment?.status === "refunded" ? " (بازگشت داده می‌شود)" : ""}
                    </dd>
                  </div>
                )}
                {a.business.address && (
                  <div>
                    <dt>نشانی</dt>
                    <dd style={{ fontWeight: 500 }}>{a.business.address}</dd>
                  </div>
                )}
              </dl>
              {tab === "upcoming" && (
                <>
                  <div className="cut" />
                  <div className="row wrap-r">
                    {a.business.phone && (
                      <a className="btn sm ghost" href={`tel:${a.business.phone}`}>
                        تماس
                      </a>
                    )}
                    {a.status === "pending_payment" && (
                      <Link className="btn sm saffron" href={`/b/${a.business.slug}`}>
                        ادامه‌ی رزرو
                      </Link>
                    )}
                    <div className="grow" />
                    <button className="btn sm danger" onClick={() => setCancelling(a)}>
                      لغو نوبت
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {cancelling && (
        <Sheet title="لغو نوبت" onClose={() => setCancelling(null)}>
          <div className="stack">
            <p>
              نوبت <b>{cancelling.service.name}</b> در <b>{cancelling.business.name}</b> — {dateTimeFa(cancelling.starts_at)}
            </p>
            {cancelling.payment?.status === "paid" ? (
              refundFor(cancelling) > 0 ? (
                <p className="notice info">بیعانه‌ی شما ({formatToman(refundFor(cancelling))}) بعد از لغو بازگردانده می‌شود.</p>
              ) : (
                <p className="notice">
                  مهلت لغو رایگان ({toFaDigits(cancelling.business.cancel_hours)} ساعت قبل از نوبت) گذشته یا سیاست مجموعه بازگشت بیعانه نیست؛ بیعانه بازگردانده نمی‌شود.
                </p>
              )
            ) : null}
            <div className="row">
              <button className="btn danger grow" disabled={busy} onClick={doCancel}>
                {busy ? <Spinner /> : "لغو نوبت"}
              </button>
              <button className="btn ghost" onClick={() => setCancelling(null)}>
                انصراف
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}
