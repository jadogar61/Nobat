"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { toLatinDigits } from "@/lib/format";
import { Spinner } from "./ui";

export function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const asOwner = sp.get("as") === "owner";
  const raw = sp.get("next") ?? (asOwner ? "/panel" : "/");
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/"; // جلوگیری از ریدایرکت به سایت دیگر

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await api<{ phone: string; devCode?: string }>("/api/auth/request-otp", { method: "POST", json: { phone } });
      setPhone(r.phone);
      setDevCode(r.devCode ?? null);
      setStep("code");
      setWait(60);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await api("/api/auth/verify-otp", { method: "POST", json: { phone, code: toLatinDigits(code), name: name || undefined } });
      router.replace(next);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card auth-card stack">
      <div className="row" role="tablist" aria-label="نوع ورود" style={{ gap: 8 }}>
        <button type="button" role="tab" aria-selected={!asOwner} className={`btn sm ${!asOwner ? "" : "soft"}`} onClick={() => router.replace("/login")}>
          مشتری
        </button>
        <button type="button" role="tab" aria-selected={asOwner} className={`btn sm ${asOwner ? "" : "soft"}`} onClick={() => router.replace("/login?as=owner")}>
          صاحب کسب‌وکار
        </button>
      </div>
      <div>
        <h1 style={{ fontSize: 32 }}>{asOwner ? "ورود صاحب کسب‌وکار" : "ورود یا ثبت‌نام"}</h1>
        <p className="mute" style={{ marginTop: 6 }}>
          {step === "phone"
            ? asOwner
              ? "با شماره‌ی موبایل وارد پنل مجموعه‌ی خود شوید. اگر هنوز ثبت نکرده‌اید، بعد از ورود ثبتش می‌کنید."
              : "با شماره‌ی موبایل وارد شوید؛ نیازی به رمز عبور نیست."
            : `کد ۶ رقمی به ${phone} پیامک شد.`}
        </p>
      </div>

      {step === "phone" ? (
        <form className="stack" onSubmit={sendCode}>
          <div className="field">
            <label htmlFor="phone">شماره‌ی موبایل</label>
            <input id="phone" className="input num" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="09123456789" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
          </div>
          {err && <p className="notice bad">{err}</p>}
          <button className="btn lg block" disabled={busy || phone.trim().length < 10}>
            {busy ? <Spinner /> : "دریافت کد"}
          </button>
        </form>
      ) : (
        <form className="stack" onSubmit={verify}>
          <div className="field">
            <label htmlFor="code">کد تایید</label>
            <input id="code" className="input code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label htmlFor="name">نام شما (فقط بار اول)</label>
            <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {devCode && <p className="notice info">حالت آزمایشی: کد شما <b className="num ltr">{devCode}</b> است.</p>}
          {err && <p className="notice bad">{err}</p>}
          <button className="btn lg block" disabled={busy || code.length < 6}>
            {busy ? <Spinner /> : "ورود"}
          </button>
          <div className="row between">
            <button type="button" className="btn sm ghost" onClick={() => { setStep("phone"); setCode(""); setErr(""); }}>
              تغییر شماره
            </button>
            <button type="button" className="btn sm ghost" disabled={wait > 0 || busy} onClick={() => sendCode()}>
              {wait > 0 ? `ارسال دوباره (${wait.toLocaleString("fa-IR")})` : "ارسال دوباره"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
