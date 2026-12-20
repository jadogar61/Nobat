"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { formatToman } from "@/lib/format";
import { isoDate, longDate, timeFa } from "@/lib/jalali";
import type { AppointmentStatus } from "@/types";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet, StatusBadge } from "../ui";

type Row = {
  id: string;
  status: AppointmentStatus;
  starts_at: string;
  price: number;
  deposit_amount: number;
  extra: Record<string, unknown>;
  customer_note: string | null;
  service: { name: string };
  staff: { name: string };
  customer: { name: string | null; phone: string };
  payment: { status: string; amount_toman: number; business_share: number } | null;
};

const RANGES = [
  { id: "today", label: "امروز" },
  { id: "week", label: "۷ روز آینده" },
  { id: "month", label: "۳۰ روز آینده" },
  { id: "past", label: "۳۰ روز گذشته" },
];

export default function PanelAppointments() {
  const [range, setRange] = useState("today");
  const { data, error, loading, reload } = useFetch<{ appointments: Row[] }>(`/api/panel/appointments?range=${range}`);
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);

  async function setStatus(id: string, status: "completed" | "no_show" | "cancelled") {
    setBusy(true);
    try {
      await api(`/api/panel/appointments/${id}`, { method: "PATCH", json: { status } });
      toast.ok(status === "completed" ? "نوبت انجام‌شده ثبت شد" : status === "no_show" ? "ثبت شد: مراجعه نکرد" : "نوبت لغو شد و مشتری باخبر شد");
      setConfirmCancel(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const list = data?.appointments ?? [];
  const grouped = new Map<string, Row[]>();
  for (const a of list) grouped.set(isoDate(a.starts_at), [...(grouped.get(isoDate(a.starts_at)) ?? []), a]);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row between wrap-r">
        <h1 style={{ fontSize: 32 }}>نوبت‌ها</h1>
        <div className="scroller">
          {RANGES.map((r) => (
            <button key={r.id} className="chip" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox text={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <div className="card flat"><Empty icon="🗓️" title="نوبتی در این بازه نیست" text="وقتی مشتری‌ها نوبت بگیرند، اینجا می‌بینید." /></div>
      ) : (
        [...grouped.entries()].map(([day, rows]) => (
          <section key={day} className="stack" style={{ gap: 10 }}>
            <h3 className="mute" style={{ fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 600 }}>{longDate(day)}</h3>
            {rows.map((a) => {
              const started = new Date(a.starts_at).getTime() <= Date.now() + 3600_000;
              return (
                <article key={a.id} className="card flat">
                  <div className="row wrap-r">
                    <b className="num" style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 400, minWidth: 66 }}>{timeFa(a.starts_at)}</b>
                    <div className="grow">
                      <b>{a.customer.name || "بدون نام"}</b>{" "}
                      <a className="ltr num mute" href={`tel:${a.customer.phone}`}>{a.customer.phone}</a>
                      <div className="mute" style={{ fontSize: 13 }}>
                        {a.service.name} — {a.staff.name}
                        {a.deposit_amount > 0 && ` — بیعانه ${formatToman(a.deposit_amount)}${a.payment?.status === "paid" ? " (پرداخت شد)" : ""}`}
                      </div>
                      {Object.entries(a.extra ?? {}).length > 0 && (
                        <div style={{ fontSize: 13, marginTop: 4, color: "var(--ink-2)" }}>
                          {Object.entries(a.extra).map(([k, v]) => <span key={k} style={{ marginInlineEnd: 12 }}>{String(v)}</span>)}
                        </div>
                      )}
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                  {a.status === "confirmed" && (
                    <div className="row wrap-r" style={{ marginTop: 12 }}>
                      {started && (
                        <>
                          <button className="btn sm soft" disabled={busy} onClick={() => setStatus(a.id, "completed")}>انجام شد</button>
                          <button className="btn sm ghost" disabled={busy} onClick={() => setStatus(a.id, "no_show")}>مراجعه نکرد</button>
                        </>
                      )}
                      <div className="grow" />
                      <button className="btn sm danger" onClick={() => setConfirmCancel(a)}>لغو نوبت</button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ))
      )}

      {confirmCancel && (
        <Sheet title="لغو نوبت توسط مجموعه" onClose={() => setConfirmCancel(null)}>
          <div className="stack">
            <p>نوبت <b>{confirmCancel.customer.name || confirmCancel.customer.phone}</b> ساعت <span className="num">{timeFa(confirmCancel.starts_at)}</span> لغو می‌شود و پیامک به مشتری ارسال می‌شود.</p>
            {confirmCancel.payment?.status === "paid" && <p className="notice info">چون لغو از طرف شماست، کل بیعانه ({formatToman(confirmCancel.payment.amount_toman)}) به مشتری بازگردانده می‌شود.</p>}
            <div className="row">
              <button className="btn danger grow" disabled={busy} onClick={() => setStatus(confirmCancel.id, "cancelled")}>لغو نوبت</button>
              <button className="btn ghost" onClick={() => setConfirmCancel(null)}>انصراف</button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
