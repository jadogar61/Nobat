"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { toLatinDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { ErrorBox, Loading, Spinner } from "../ui";

type Data = { subscription_required: boolean; prices: Record<string, number> };
const PLANS: [string, string][] = [["1", "۱ ماهه"], ["3", "۳ ماهه"], ["6", "۶ ماهه"], ["12", "یک‌ساله"]];

export default function AdminSubscription() {
  const { data, error, loading, reload } = useFetch<Data>("/api/admin/settings");
  const toast = useToast();
  const [required, setRequired] = useState(false);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setRequired(data.subscription_required);
    setPrices(Object.fromEntries(PLANS.map(([k]) => [k, String(data.prices[k] ?? 0)])));
  }, [data]);

  if (loading) return <Loading rows={1} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  const parsed = Object.fromEntries(PLANS.map(([k]) => [k, Number(toLatinDigits(prices[k] ?? "0").replace(/[,٬\s]/g, ""))]));
  const valid = PLANS.every(([k]) => Number.isInteger(parsed[k]) && parsed[k] >= 0 && parsed[k] <= 1_000_000_000 && (parsed[k] === 0 || parsed[k] >= 1000));

  return (
    <div className="card stack" style={{ maxWidth: 560 }}>
      <h2 style={{ fontSize: 24 }}>اشتراک کسب‌وکارها</h2>
      <label className="row" style={{ gap: 10 }}>
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        <span>برای نمایش در لیست و دریافت نوبت، پرداخت اشتراک لازم باشد</span>
      </label>
      <span className="hint">اگر خاموش باشد، ثبت و استفاده رایگان است. با روشن کردن، فقط کسب‌وکارهایی که اشتراک فعال دارند نمایش داده می‌شوند؛ کسب‌وکارهای فعلی تا پرداخت اشتراک از لیست خارج می‌شوند.</span>
      {PLANS.map(([k, name]) => (
        <div className="field" key={k}>
          <label htmlFor={`p${k}`}>قیمت اشتراک {name}</label>
          <div className="row">
            <input id={`p${k}`} className="input num" dir="ltr" inputMode="numeric" value={prices[k] ?? ""} onChange={(e) => setPrices({ ...prices, [k]: e.target.value })} />
            <span className="mute">تومان</span>
          </div>
        </div>
      ))}
      <span className="hint">قیمت ۰ یعنی آن پلن نمایش داده نشود. حداقل قیمت هر پلن ۱٬۰۰۰ تومان است. مبلغ اشتراک کامل به حساب پذیرنده‌ی اصلی (شما) می‌رسد.</span>
      <button
        className="btn"
        style={{ justifySelf: "start" }}
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/admin/settings", { method: "PUT", json: { subscription_required: required, prices: parsed } });
            toast.ok("ذخیره شد");
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner /> : "ذخیره"}
      </button>
    </div>
  );
}
