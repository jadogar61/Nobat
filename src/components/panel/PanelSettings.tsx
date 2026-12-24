"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatToman, toFaDigits } from "@/lib/format";
import type { DepositType } from "@/types";
import { useFetch } from "../hooks";
import { useConfig, useToast } from "../Providers";
import { ErrorBox, Loading, MoneyInput, Spinner, Switch } from "../ui";
import { DEFAULT_REMINDER } from "@/lib/reminder-text";
import PanelPlace from "./PanelPlace";

type Biz = {
  slug: string;
  name: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  iban: string | null;
  iban_owner_name: string | null;
  status: "pending" | "approved" | "suspended";
  deposit_type: DepositType;
  deposit_value: number;
  cancel_hours: number;
  refund_policy: "refund" | "forfeit";
  reminder_enabled?: boolean;
  reminder_text?: string | null;
};

const STATUS = {
  pending: { tone: "warn", text: "در انتظار تایید مدیریت — بعد از تایید در لیست نمایش داده می‌شوید" },
  approved: { tone: "ok", text: "تایید شده و در لیست نمایش داده می‌شود" },
  suspended: { tone: "bad", text: "تعلیق شده — با پشتیبانی تماس بگیرید" },
} as const;

/** هزینه و اعتبار پیامک یادآوری؛ با روشن بودن کلید دیده می‌شود. اگر مدیر قیمتی نگذاشته باشد (رایگان) چیزی نشان نمی‌دهد. */
function SmsCredit() {
  const { data, error } = useFetch<{ unitPrice: number; credits: number; packs: { count: number; price: number }[] }>("/api/panel/sms");
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    setResult(new URLSearchParams(window.location.search).get("sms"));
  }, []);
  if (error || !data || data.unitPrice <= 0) return null;

  async function buy(count: number) {
    setBusy(count);
    try {
      const r = await api<{ url: string }>("/api/panel/sms", { method: "POST", json: { count } });
      window.location.href = r.url;
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      {result === "ok" && <p className="notice info">پرداخت انجام شد و اعتبار پیامک شما اضافه شد.</p>}
      {result === "failed" && <p className="notice bad">پرداخت انجام نشد. اگر مبلغی کسر شده، تا چند ساعت دیگر برمی‌گردد.</p>}
      <p>
        هزینه‌ی هر پیامک: <b>{formatToman(data.unitPrice)}</b> · اعتبار شما: <b>{toFaDigits(data.credits)} پیامک</b>
      </p>
      {data.credits < 1 && <p className="notice bad">اعتبار پیامک ندارید؛ تا خرید اعتبار، یادآوری برای مشتری‌ها ارسال نمی‌شود.</p>}
      <div className="row wrap-r" style={{ gap: 8 }}>
        {data.packs.map((p) => (
          <button key={p.count} type="button" className="btn sm soft" disabled={busy !== null} onClick={() => buy(p.count)}>
            {busy === p.count ? <Spinner /> : `${toFaDigits(p.count)} پیامک · ${formatToman(p.price)}`}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PanelSettings() {
  const { data, error, loading, reload } = useFetch<{ business: Biz | null; commission: number }>("/api/panel/business");
  const toast = useToast();
  const { cities } = useConfig();
  const [f, setF] = useState<Biz | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data?.business) setF(data.business);
  }, [data]);

  if (loading) return <Loading />;
  if (error || !f) return <ErrorBox text={error ?? "خطا"} onRetry={reload} />;
  const st = STATUS[f.status];

  async function save() {
    if (!f) return;
    setBusy(true);
    try {
      await api("/api/panel/business", {
        method: "PATCH",
        json: {
          name: f.name,
          description: f.description || null,
          phone: f.phone || null,
          city: f.city || null,
          address: f.address || null,
          lat: f.lat ?? null,
          lng: f.lng ?? null,
          iban: f.iban || null,
          iban_owner_name: f.iban_owner_name || null,
          deposit_type: f.deposit_type,
          deposit_value: f.deposit_type === "none" ? 0 : f.deposit_value,
          cancel_hours: f.cancel_hours,
          refund_policy: f.refund_policy,
          reminder_enabled: f.reminder_enabled ?? true,
          reminder_text: f.reminder_text?.trim() || null,
        },
      });
      toast.ok("تنظیمات ذخیره شد");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function locate() {
    if (!navigator.geolocation) return toast.error("مرورگر شما موقعیت‌یابی را پشتیبانی نمی‌کند");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setF((cur) => (cur ? { ...cur, lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) } : cur));
        toast.ok("موقعیت ثبت شد؛ ذخیره‌ی تنظیمات را بزنید");
      },
      () => toast.error("اجازه‌ی دسترسی به موقعیت داده نشد. GPS و دسترسی مرورگر را بررسی کنید"),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const set = <K extends keyof Biz>(k: K, v: Biz[K]) => setF({ ...f, [k]: v });
  const link = typeof window !== "undefined" ? `${window.location.origin}/b/${f.slug}` : `/b/${f.slug}`;

  return (
    <div className="stack" style={{ gap: 20, maxWidth: 760 }}>
      <h1 style={{ fontSize: 32 }}>تنظیمات و پرداخت</h1>
      <p className={`notice ${f.status === "approved" ? "info" : f.status === "suspended" ? "bad" : ""}`}>{st.text}</p>

      <section className="card stack">
        <h3>اطلاعات مجموعه</h3>
        <div className="field"><label htmlFor="n">نام</label><input id="n" className="input" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="field"><label htmlFor="d">درباره‌ی مجموعه</label><textarea id="d" className="textarea" value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="p">تلفن</label><input id="p" className="input num" dir="ltr" value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="field"><label htmlFor="c">شهر</label>
          {cities.length ? (
            <select id="c" className="input" value={f.city ?? ""} onChange={(e) => set("city", e.target.value)}>
              <option value="">انتخاب کنید</option>
              {f.city && !cities.includes(f.city) && <option value={f.city}>{f.city}</option>}
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ) : (
            <input id="c" className="input" value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} />
          )}</div>
        </div>
        <div className="field"><label htmlFor="a">نشانی</label><input id="a" className="input" value={f.address ?? ""} onChange={(e) => set("address", e.target.value)} /></div>
        <div className="field">
          <label>موقعیت روی نقشه</label>
          <div className="row wrap-r" style={{ gap: 8 }}>
            <button type="button" className="btn sm soft" onClick={locate}>📍 ثبت موقعیت فعلی من</button>
            {f.lat != null && f.lng != null && (
              <>
                <span className="hint num" dir="ltr">{f.lat.toFixed(5)}, {f.lng.toFixed(5)}</span>
                <button type="button" className="btn sm danger" onClick={() => setF({ ...f, lat: null, lng: null })}>حذف</button>
              </>
            )}
          </div>
          <span className="hint">وقتی داخل مغازه یا مطب هستید دکمه را بزنید و GPS گوشی را روشن کنید. مشتری‌ها با دکمه‌ی «مسیریابی» به شما می‌رسند. بعد از ثبت، «ذخیره‌ی تنظیمات» را بزنید.</span>
        </div>
        <PanelPlace />
      </section>

      <section className="card stack">
        <h3>بیعانه و لغو نوبت</h3>
        <p className="hint">مبلغ بیعانه را خودتان تعیین می‌کنید. برای هر خدمت هم می‌توانید در صفحه‌ی «خدمات» مبلغ جدا بگذارید.</p>
        <div className="field">
          <label htmlFor="dt">نوع بیعانه</label>
          <select id="dt" className="select" value={f.deposit_type} onChange={(e) => setF({ ...f, deposit_type: e.target.value as DepositType, deposit_value: 0 })}>
            <option value="none">بدون بیعانه</option>
            <option value="fixed">مبلغ ثابت برای هر نوبت</option>
            <option value="percent">درصدی از قیمت خدمت</option>
          </select>
        </div>
        {f.deposit_type === "fixed" && <div className="field"><label>مبلغ بیعانه</label><MoneyInput value={f.deposit_value} onChange={(n) => set("deposit_value", n)} /></div>}
        {f.deposit_type === "percent" && (
          <div className="field">
            <label htmlFor="dv">درصد بیعانه</label>
            <div className="row"><input id="dv" className="input num" dir="ltr" inputMode="numeric" value={f.deposit_value || ""} onChange={(e) => set("deposit_value", Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0))} /><span className="mute">درصد</span></div>
          </div>
        )}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ch">مهلت لغو (ساعت قبل از نوبت)</label>
            <input id="ch" className="input num" dir="ltr" inputMode="numeric" value={f.cancel_hours} onChange={(e) => set("cancel_hours", Math.min(720, Number(e.target.value.replace(/\D/g, "")) || 0))} />
          </div>
          <div className="field">
            <label htmlFor="rp">اگر مشتری دیر لغو کند</label>
            <select id="rp" className="select" value={f.refund_policy} onChange={(e) => set("refund_policy", e.target.value as Biz["refund_policy"])}>
              <option value="refund">قبل از مهلت: بیعانه برگردد؛ بعد از مهلت: بسوزد</option>
              <option value="forfeit">همیشه بسوزد (بدون بازگشت)</option>
            </select>
          </div>
        </div>
      </section>

      <section className="card stack">
        <h3>پیامک یادآوری نوبت</h3>
        <p className="hint">نیم‌ساعت قبل از نوبت، این پیام برای مشتری پیامک می‌شود. هزینه‌ی هر پیامک از اعتبار پیامک شما کم می‌شود (در صورت تعیین هزینه توسط مدیریت).</p>
        <Switch checked={f.reminder_enabled ?? true} onChange={(v) => set("reminder_enabled", v)} label="یادآوری خودکار فعال باشد" />
        <div className="field">
          <label htmlFor="rt">متن پیام</label>
          <textarea id="rt" className="textarea" rows={3} maxLength={300} placeholder={DEFAULT_REMINDER} value={f.reminder_text ?? ""} onChange={(e) => set("reminder_text", e.target.value)} />
          <span className="hint">خالی بگذارید تا متن پیش‌فرض ارسال شود. می‌توانید از این نشانه‌ها استفاده کنید: {"{name}"} نام مشتری، {"{time}"} ساعت نوبت، {"{service}"} خدمت، {"{business}"} نام مجموعه.</span>
        </div>
        {(f.reminder_enabled ?? true) && <SmsCredit />}
      </section>

      <section className="card stack">
        <h3>حساب دریافت بیعانه</h3>
        <p className="hint">
          هنگام پرداخت، کمیسیون پلتفرم ({toFaDigits(data?.commission ?? 0)}٪) کسر و بقیه مستقیم به شبای شما واریز می‌شود. شبا باید به نام صاحب کسب‌وکار باشد.
        </p>
        <div className="field">
          <label htmlFor="ib">شماره‌ی شبا</label>
          <input id="ib" className="input num" dir="ltr" placeholder="IR000000000000000000000000" value={f.iban ?? ""} onChange={(e) => set("iban", e.target.value)} />
        </div>
        <div className="field"><label htmlFor="io">نام صاحب حساب</label><input id="io" className="input" value={f.iban_owner_name ?? ""} onChange={(e) => set("iban_owner_name", e.target.value)} /></div>
      </section>

      <section className="card stack">
        <h3>لینک اختصاصی شما</h3>
        <div className="row">
          <input className="input num grow" dir="ltr" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn soft" onClick={() => navigator.clipboard?.writeText(link).then(() => toast.ok("لینک کپی شد"))}>کپی</button>
        </div>
        <p className="hint">این لینک را در اینستاگرام و تلگرام بگذارید تا مشتری‌ها مستقیم نوبت بگیرند.</p>
      </section>

      <button className="btn lg" style={{ justifySelf: "start" }} disabled={busy || f.name.trim().length < 2} onClick={save}>
        {busy ? <Spinner /> : "ذخیره‌ی تنظیمات"}
      </button>
    </div>
  );
}
