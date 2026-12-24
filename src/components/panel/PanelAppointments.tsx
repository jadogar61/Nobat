"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatToman, toFaDigits as toFa } from "@/lib/format";
import { addDays, isoDate, longDate, timeFa, todayISO } from "@/lib/jalali";
import type { AppointmentStatus } from "@/types";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet, Spinner, StatusBadge } from "../ui";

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

/** انتخاب روز و ساعت جدید برای یک نوبت */
function RescheduleSheet({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const today = todayISO();
  const [date, setDate] = useState(isoDate(row.starts_at) >= today ? isoDate(row.starts_at) : today);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [days, setDays] = useState(14);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setSlots(null);
    setTime("");
    api<{ slots: string[]; maxDaysAhead: number }>(`/api/panel/appointments/${row.id}/reschedule?date=${date}`)
      .then((r) => {
        if (!live) return;
        setSlots(r.slots);
        setDays(Math.min(r.maxDaysAhead || 14, 30));
      })
      .catch((e) => {
        if (live) {
          setSlots([]);
          toast.error((e as Error).message);
        }
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, row.id]);

  async function save() {
    setBusy(true);
    try {
      await api(`/api/panel/appointments/${row.id}/reschedule`, { method: "POST", json: { date, time } });
      toast.ok("زمان نوبت تغییر کرد و مشتری پیامک گرفت");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="تغییر زمان نوبت" onClose={onClose}>
      <div className="stack">
        <p>
          نوبت <b>{row.customer.name || row.customer.phone}</b> — {row.service.name} — الان: {longDate(isoDate(row.starts_at))} ساعت <span className="num">{timeFa(row.starts_at)}</span>
        </p>
        <div className="scroller">
          {Array.from({ length: days + 1 }, (_, i) => addDays(today, i)).map((d) => (
            <button key={d} className="chip" aria-pressed={date === d} onClick={() => setDate(d)}>
              {longDate(d)}
            </button>
          ))}
        </div>
        {slots === null ? (
          <Loading />
        ) : slots.length === 0 ? (
          <p className="notice">در این روز ساعت خالی نیست. روز دیگری را انتخاب کنید.</p>
        ) : (
          <div className="row wrap-r" style={{ gap: 8 }}>
            {slots.map((t) => (
              <button key={t} className="chip num" aria-pressed={time === t} onClick={() => setTime(t)}>
                {toFa(t)}
              </button>
            ))}
          </div>
        )}
        <p className="hint">بیعانه‌ی پرداخت‌شده سر جایش می‌ماند و برای مشتری پیامک تغییر زمان ارسال می‌شود.</p>
        <div className="row">
          <button className="btn grow" disabled={!time || busy} onClick={save}>
            {busy ? <Spinner /> : "ثبت زمان جدید"}
          </button>
          <button className="btn ghost" onClick={onClose}>انصراف</button>
        </div>
      </div>
    </Sheet>
  );
}

export default function PanelAppointments() {
  const [range, setRange] = useState("today");
  const { data, error, loading, reload } = useFetch<{ appointments: Row[] }>(`/api/panel/appointments?range=${range}`);
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState<Row | null>(null);
  const [moving, setMoving] = useState<Row | null>(null);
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
                      {new Date(a.starts_at).getTime() > Date.now() && (
                        <button className="btn sm soft" onClick={() => setMoving(a)}>تغییر زمان</button>
                      )}
                      <button className="btn sm danger" onClick={() => setConfirmCancel(a)}>لغو نوبت</button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ))
      )}

      {moving && <RescheduleSheet row={moving} onClose={() => setMoving(null)} onDone={() => { setMoving(null); reload(); }} />}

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
