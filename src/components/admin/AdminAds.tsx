"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { toFaDigits, toLatinDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { useConfig, useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Spinner } from "../ui";

type Ad = {
  id: string;
  title: string;
  status: "pending" | "active" | "rejected" | "expired";
  ends_at: string | null;
  link_url: string | null;
  city: string | null;
  business: { name: string } | null;
};

const day = (iso: string) => new Date(iso).toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });

function Prices() {
  const { data, reload } = useFetch<{ ad_prices: Record<string, number> }>("/api/admin/settings");
  const toast = useToast();
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setV(Object.fromEntries(["7", "14", "30"].map((k) => [k, String(data.ad_prices?.[k] ?? 0)])));
  }, [data]);
  const n = Object.fromEntries(["7", "14", "30"].map((k) => [k, Number(toLatinDigits(v[k] ?? "0").replace(/[,٬\s]/g, ""))]));
  const valid = ["7", "14", "30"].every((k) => Number.isInteger(n[k]) && n[k] >= 0 && (n[k] === 0 || n[k] >= 1000));
  return (
    <div className="card stack" style={{ maxWidth: 560 }}>
      <h2 style={{ fontSize: 22 }}>قیمت تبلیغ برای صاحبان کسب‌وکار</h2>
      {["7", "14", "30"].map((k) => (
        <div className="field" key={k}>
          <label htmlFor={`ad${k}`}>تبلیغ {toFaDigits(k)} روزه</label>
          <div className="row">
            <input id={`ad${k}`} className="input num" dir="ltr" inputMode="numeric" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            <span className="mute">تومان</span>
          </div>
        </div>
      ))}
      <span className="hint">قیمت ۰ یعنی آن پلن نمایش داده نشود. تا قیمتی نگذارید، صاحبان کسب‌وکار نمی‌توانند تبلیغ بخرند. کل مبلغ به حساب پذیرنده‌ی اصلی (شما) می‌رسد.</span>
      <button
        className="btn"
        style={{ justifySelf: "start" }}
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/admin/settings", { method: "PUT", json: { ad_prices: n } });
            toast.ok("ذخیره شد");
            reload();
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner /> : "ذخیره‌ی قیمت‌ها"}
      </button>
    </div>
  );
}

function NewAd({ onDone }: { onDone: () => void }) {
  const { cities } = useConfig();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ title: "", text: "", link_url: "", city: "", days: "30" });
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card stack"
      style={{ maxWidth: 560 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const fd = new FormData();
          for (const [k, val] of Object.entries(f)) fd.set(k, k === "days" ? toLatinDigits(val) : val);
          const img = file.current?.files?.[0];
          if (img) fd.set("file", img);
          const res = await fetch("/api/admin/ads", { method: "POST", body: fd, credentials: "same-origin" });
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) throw new Error(j.error ?? "ثبت ناموفق بود");
          toast.ok("تبلیغ فعال شد");
          setF({ title: "", text: "", link_url: "", city: "", days: "30" });
          if (file.current) file.current.value = "";
          onDone();
        } catch (err) {
          toast.error((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 style={{ fontSize: 22 }}>ثبت تبلیغ (رایگان، توسط مدیر)</h2>
      <div className="field"><label htmlFor="n1">عنوان</label><input id="n1" className="input" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
      <div className="field"><label htmlFor="n2">متن کوتاه (اختیاری)</label><input id="n2" className="input" maxLength={200} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></div>
      <div className="field">
        <label htmlFor="n3">لینک مقصد</label>
        <input id="n3" className="input ltr" dir="ltr" placeholder="/b/نام-مجموعه  یا  https://…" value={f.link_url} onChange={(e) => setF({ ...f, link_url: e.target.value })} />
      </div>
      <div className="field"><label htmlFor="n4">عکس (اختیاری)</label><input id="n4" ref={file} type="file" accept="image/jpeg,image/png,image/webp" /></div>
      <div className="field">
        <label htmlFor="n5">شهر (خالی = همه‌ی شهرها)</label>
        {cities.length ? (
          <select id="n5" className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })}>
            <option value="">همه‌ی شهرها</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : (
          <input id="n5" className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        )}
      </div>
      <div className="field"><label htmlFor="n6">مدت (روز)</label><input id="n6" className="input num" dir="ltr" inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} /></div>
      <button className="btn" style={{ justifySelf: "start" }} disabled={busy || f.title.trim().length < 2 || !f.link_url.trim()}>{busy ? <Spinner /> : "فعال‌سازی تبلیغ"}</button>
    </form>
  );
}

export default function AdminAds() {
  const { data, error, loading, reload } = useFetch<{ ads: Ad[] }>("/api/admin/ads");
  const toast = useToast();

  async function act(fn: () => Promise<unknown>) {
    try {
      await fn();
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <h1 style={{ fontSize: 32 }}>تبلیغات</h1>
      <Prices />
      <NewAd onDone={reload} />
      <h2 style={{ fontSize: 22 }}>همه‌ی تبلیغ‌ها</h2>
      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorBox text={error ?? "خطا"} onRetry={reload} />
      ) : data.ads.length === 0 ? (
        <Empty icon="📣" title="هنوز تبلیغی ثبت نشده" />
      ) : (
        data.ads.map((a) => {
          const live = a.status === "active" && a.ends_at && new Date(a.ends_at) > new Date();
          return (
            <div key={a.id} className="card row between wrap-r">
              <div>
                <b>{a.title}</b>
                <div className="mute" style={{ fontSize: 13 }}>
                  {a.business?.name ? `از ${a.business.name}` : "ثبت مدیر"}
                  {a.city ? ` · ${a.city}` : ""}
                  {" · "}
                  {live && a.ends_at ? `فعال تا ${day(a.ends_at)}` : a.status === "pending" ? "پرداخت‌نشده" : a.status === "rejected" ? "متوقف" : "تمام شده"}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {a.status === "active" && live && <button className="btn sm ghost" onClick={() => act(() => api(`/api/admin/ads/${a.id}`, { method: "PATCH", json: { status: "rejected" } }))}>توقف</button>}
                {a.status === "rejected" && <button className="btn sm soft" onClick={() => act(() => api(`/api/admin/ads/${a.id}`, { method: "PATCH", json: { status: "active" } }))}>ازسرگیری</button>}
                <button className="btn sm danger" onClick={() => confirm("این تبلیغ حذف شود؟") && act(() => api(`/api/admin/ads/${a.id}`, { method: "DELETE" }))}>حذف</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
