"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { WEEKDAYS, isoDate, longDate, todayISO } from "@/lib/jalali";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, Loading, Spinner } from "../ui";

type Interval = { weekday: number; start_time: string; end_time: string };
type Off = { id: string; staff_id: string | null; starts_at: string; ends_at: string; reason: string | null; staff: { name: string } | null };

function Hours() {
  const staff = useFetch<{ staff: { id: string; name: string; is_active: boolean }[] }>("/api/panel/staff");
  const [scope, setScope] = useState<string>("");
  const hours = useFetch<{ rows: Interval[] }>(`/api/panel/hours${scope ? `?staffId=${scope}` : ""}`);
  const [rows, setRows] = useState<Interval[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (hours.data) setRows(hours.data.rows);
  }, [hours.data]);

  const forDay = (d: number) => rows.map((r, i) => ({ r, i })).filter((x) => x.r.weekday === d);
  const update = (i: number, patch: Partial<Interval>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function save() {
    setBusy(true);
    try {
      await api("/api/panel/hours", { method: "PUT", json: { staffId: scope || null, rows } });
      toast.ok("ساعت کاری ذخیره شد");
      hours.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const people = (staff.data?.staff ?? []).filter((s) => s.is_active);

  return (
    <section className="stack">
      <div className="row between wrap-r">
        <h2>ساعت کاری هفتگی</h2>
        {people.length > 1 && (
          <select className="select" style={{ width: "auto" }} value={scope} onChange={(e) => setScope(e.target.value)} aria-label="محدوده">
            <option value="">کل مجموعه</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>فقط {p.name}</option>
            ))}
          </select>
        )}
      </div>
      {scope && <p className="notice info">اگر برای این فرد ساعتی ثبت نکنید، از ساعت کاری مجموعه استفاده می‌شود. اگر ثبت کنید، فقط همین ساعت‌ها ملاک است.</p>}

      {hours.loading ? (
        <Loading rows={3} />
      ) : (
        <div className="week">
          {WEEKDAYS.map((name, d) => {
            const list = forDay(d);
            return (
              <div key={d} className="week-row">
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={list.length > 0}
                    onChange={(e) => (e.target.checked ? setRows([...rows, { weekday: d, start_time: "09:00", end_time: "18:00" }]) : setRows(rows.filter((r) => r.weekday !== d)))}
                  />
                  <b>{name}</b>
                </label>
                <div className="times">
                  {list.length === 0 && <span className="mute">تعطیل</span>}
                  {list.map(({ r, i }) => (
                    <span key={i} className="row" style={{ gap: 6 }}>
                      <input className="input num" type="time" dir="ltr" value={r.start_time} onChange={(e) => update(i, { start_time: e.target.value })} aria-label={`شروع ${name}`} />
                      <span className="mute">تا</span>
                      <input className="input num" type="time" dir="ltr" value={r.end_time} onChange={(e) => update(i, { end_time: e.target.value })} aria-label={`پایان ${name}`} />
                      <button className="btn sm ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="حذف بازه">✕</button>
                    </span>
                  ))}
                  {list.length > 0 && (
                    <button className="btn sm soft" onClick={() => setRows([...rows, { weekday: d, start_time: "16:00", end_time: "20:00" }])}>＋ بازه</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <button className="btn lg" style={{ justifySelf: "start" }} disabled={busy} onClick={save}>
        {busy ? <Spinner /> : "ذخیره‌ی ساعت کاری"}
      </button>
    </section>
  );
}

function TimeOff() {
  const staff = useFetch<{ staff: { id: string; name: string; is_active: boolean }[] }>("/api/panel/staff");
  const list = useFetch<{ items: Off[] }>("/api/panel/timeoff");
  const toast = useToast();
  const [form, setForm] = useState({ staffId: "", fromDate: todayISO(), toDate: todayISO(), reason: "" });
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      await api("/api/panel/timeoff", { method: "POST", json: { ...form, staffId: form.staffId || null } });
      toast.ok("تعطیلی ثبت شد");
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const people = (staff.data?.staff ?? []).filter((s) => s.is_active);
  return (
    <section className="stack">
      <h2>تعطیلی و مرخصی</h2>
      <div className="card flat stack">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="tf">از تاریخ</label>
            <input id="tf" type="date" className="input" dir="ltr" value={form.fromDate} min={todayISO()} onChange={(e) => setForm({ ...form, fromDate: e.target.value, toDate: e.target.value > form.toDate ? e.target.value : form.toDate })} />
          </div>
          <div className="field">
            <label htmlFor="tt">تا تاریخ</label>
            <input id="tt" type="date" className="input" dir="ltr" value={form.toDate} min={form.fromDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
          </div>
          {people.length > 1 && (
            <div className="field">
              <label htmlFor="ts">برای</label>
              <select id="ts" className="select" value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })}>
                <option value="">کل مجموعه</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="tr">دلیل (اختیاری)</label>
            <input id="tr" className="input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="مثلاً تعطیلات نوروز" />
          </div>
        </div>
        <button className="btn" style={{ justifySelf: "start" }} disabled={busy || !form.fromDate} onClick={add}>{busy ? <Spinner /> : "ثبت تعطیلی"}</button>
        <p className="hint">نوبت‌هایی که از قبل در این بازه ثبت شده‌اند خودکار لغو نمی‌شوند؛ از بخش «نوبت‌ها» بررسی کنید.</p>
      </div>

      {list.loading ? null : (list.data?.items ?? []).length === 0 ? (
        <div className="card flat"><Empty icon="🌴" title="تعطیلی ثبت‌شده‌ای ندارید" /></div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {list.data!.items.map((o) => (
            <div key={o.id} className="card flat row">
              <div className="grow">
                <b>{longDate(isoDate(o.starts_at))}</b>
                {isoDate(new Date(new Date(o.ends_at).getTime() - 1).toISOString()) !== isoDate(o.starts_at) && <> تا <b>{longDate(isoDate(new Date(new Date(o.ends_at).getTime() - 1).toISOString()))}</b></>}
                <div className="mute" style={{ fontSize: 13 }}>{o.staff?.name ?? "کل مجموعه"}{o.reason ? ` — ${o.reason}` : ""}</div>
              </div>
              <button
                className="btn sm danger"
                onClick={async () => {
                  await api(`/api/panel/timeoff/${o.id}`, { method: "DELETE" });
                  list.reload();
                }}
              >
                حذف
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function PanelHours() {
  return (
    <div className="stack" style={{ gap: 32 }}>
      <h1 style={{ fontSize: 32 }}>ساعت کاری</h1>
      <Hours />
      <TimeOff />
    </div>
  );
}
