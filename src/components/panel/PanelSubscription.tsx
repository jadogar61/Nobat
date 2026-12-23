"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { formatToman, toFaDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { ErrorBox, Loading, Spinner } from "../ui";

type Sub = { required: boolean; plans: { months: number; price: number }[]; endsAt: string | null; active: boolean; status: string };

const label = (m: number) => (m === 12 ? "یک‌ساله" : `${toFaDigits(m)} ماهه`);
const day = (iso: string) => new Date(iso).toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });

function Inner() {
  const { data, error, loading, reload } = useFetch<Sub>("/api/panel/subscription");
  const sp = useSearchParams();
  const result = sp.get("status");
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);

  if (loading) return <Loading rows={2} />;
  if (error || !data) return <ErrorBox text={error ?? "خطا در بارگذاری"} onRetry={reload} />;

  const one = data.plans.find((p) => p.months === 1)?.price ?? 0;

  async function pay(months: number) {
    setBusy(months);
    try {
      const r = await api<{ url: string }>("/api/panel/subscription", { method: "POST", json: { months } });
      window.location.href = r.url;
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 760 }}>
      <h1 style={{ fontSize: 32 }}>اشتراک</h1>

      {result === "ok" && <p className="notice info">پرداخت انجام شد و اشتراک شما فعال یا تمدید شد.</p>}
      {result === "failed" && <p className="notice bad">پرداخت انجام نشد. اگر مبلغی کسر شده، تا چند ساعت دیگر برمی‌گردد؛ می‌توانید دوباره تلاش کنید.</p>}

      {!data.required ? (
        <p className="notice info">در حال حاضر استفاده رایگان است و پرداخت اشتراک لازم نیست.</p>
      ) : data.active && data.endsAt ? (
        <p className="notice info">اشتراک شما تا <b>{day(data.endsAt)}</b> فعال است. تمدید از پایان همین مدت حساب می‌شود.</p>
      ) : (
        <p className="notice bad">
          {data.endsAt ? `اشتراک شما در ${day(data.endsAt)} تمام شد.` : "اشتراکی ندارید."} تا زمان پرداخت، مجموعه‌ی شما در لیست نمایش داده نمی‌شود و مشتری نمی‌تواند نوبت بگیرد.
        </p>
      )}

      {data.plans.length === 0 ? (
        <p className="notice">هنوز پلنی تعریف نشده است. با مدیریت تماس بگیرید.</p>
      ) : (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          {data.plans.map((p) => {
            const save = one > 0 ? one * p.months - p.price : 0;
            return (
              <div key={p.months} className="card stack" style={{ gap: 8 }}>
                <h3>{label(p.months)}</h3>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{formatToman(p.price)}</div>
                <span className="mute" style={{ fontSize: 13 }}>
                  ماهانه {formatToman(Math.round(p.price / p.months))}
                  {save > 0 ? ` · ${formatToman(save)} صرفه‌جویی` : ""}
                </span>
                <button className="btn" disabled={busy !== null} onClick={() => pay(p.months)}>
                  {busy === p.months ? <Spinner /> : data.active ? "تمدید" : "پرداخت و فعال‌سازی"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PanelSubscription() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
