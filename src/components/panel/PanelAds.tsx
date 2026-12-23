"use client";

import { Suspense, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { formatToman, toFaDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Spinner } from "../ui";

type Ad = { id: string; title: string; text: string | null; image_url: string | null; status: "pending" | "active" | "rejected" | "expired"; ends_at: string | null };
type Data = { plans: { days: number; price: number }[]; ads: Ad[] };

const day = (iso: string) => new Date(iso).toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });

function statusText(a: Ad) {
  if (a.status === "active" && a.ends_at && new Date(a.ends_at) > new Date()) return `فعال تا ${day(a.ends_at)}`;
  if (a.status === "active") return "تمام شد";
  if (a.status === "rejected") return "توسط مدیریت متوقف شد";
  return "پرداخت نشده";
}

function Inner() {
  const { data, error, loading, reload } = useFetch<Data>("/api/panel/ads");
  const sp = useSearchParams();
  const result = sp.get("status");
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [days, setDays] = useState(0);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading rows={2} />;
  if (error || !data) return <ErrorBox text={error ?? "خطا"} onRetry={reload} />;
  const chosen = days || data.plans[0]?.days || 0;
  const plan = data.plans.find((p) => p.days === chosen);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("text", text);
      fd.set("days", String(chosen));
      const f = file.current?.files?.[0];
      if (f) fd.set("file", f);
      const res = await fetch("/api/panel/ads", { method: "POST", body: fd, credentials: "same-origin" });
      const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !j.url) throw new Error(j.error ?? "ثبت تبلیغ ناموفق بود");
      window.location.href = j.url;
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 760 }}>
      <h1 style={{ fontSize: 32 }}>تبلیغات</h1>
      {result === "ok" && <p className="notice info">پرداخت انجام شد و تبلیغ شما فعال شد.</p>}
      {result === "failed" && <p className="notice bad">پرداخت انجام نشد. تبلیغ ذخیره شده ولی فعال نیست؛ حذفش کنید و دوباره بسازید.</p>}

      {data.plans.length === 0 ? (
        <p className="notice">ثبت تبلیغ هنوز فعال نشده است. با مدیریت تماس بگیرید.</p>
      ) : (
        <form className="card stack" onSubmit={submit}>
          <h3>تبلیغ تازه برای مجموعه‌ی شما</h3>
          <div className="field">
            <label htmlFor="at">عنوان</label>
            <input id="at" className="input" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ax">متن کوتاه (اختیاری)</label>
            <input id="ax" className="input" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="af">عکس (اختیاری، حداکثر ۳ مگابایت)</label>
            <input id="af" ref={file} type="file" accept="image/jpeg,image/png,image/webp" />
          </div>
          <div className="field">
            <label>مدت تبلیغ</label>
            <div className="row wrap-r" style={{ gap: 8 }}>
              {data.plans.map((p) => (
                <button key={p.days} type="button" className={`btn sm ${chosen === p.days ? "" : "soft"}`} aria-pressed={chosen === p.days} onClick={() => setDays(p.days)}>
                  {toFaDigits(p.days)} روز · {formatToman(p.price)}
                </button>
              ))}
            </div>
          </div>
          <span className="hint">تبلیغ شما در صفحه‌ی اصلی و صفحه‌ی دسته‌ها برای بازدیدکنندگان شهر شما نمایش داده می‌شود و روی صفحه‌ی مجموعه‌تان باز می‌شود.</span>
          <button className="btn" style={{ justifySelf: "start" }} disabled={busy || title.trim().length < 2 || !plan}>
            {busy ? <Spinner /> : plan ? `پرداخت ${formatToman(plan.price)} و فعال‌سازی` : "پرداخت"}
          </button>
        </form>
      )}

      <h2 style={{ fontSize: 22 }}>تبلیغ‌های شما</h2>
      {data.ads.length === 0 ? (
        <Empty icon="📣" title="هنوز تبلیغی نساخته‌اید" />
      ) : (
        data.ads.map((a) => (
          <div key={a.id} className="card row between wrap-r">
            <div>
              <b>{a.title}</b>
              <div className="mute" style={{ fontSize: 13 }}>{statusText(a)}</div>
            </div>
            <button
              className="btn sm danger"
              onClick={async () => {
                if (!confirm("این تبلیغ حذف شود؟")) return;
                try {
                  await api(`/api/panel/ads/${a.id}`, { method: "DELETE" });
                  reload();
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              حذف
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export default function PanelAds() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
