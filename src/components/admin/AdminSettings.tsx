"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { ErrorBox, Loading, Spinner } from "../ui";

export default function AdminSettings() {
  const { data, error, loading, reload } = useFetch<{ commission_percent: number }>("/api/admin/settings");
  const toast = useToast();
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) setV(String(data.commission_percent));
  }, [data]);

  if (loading) return <Loading rows={1} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  const n = Number(v.replace("٫", "."));
  const valid = v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 50;

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 560 }}>
      <h2 style={{ fontSize: 24 }}>کمیسیون</h2>
      <div className="card stack">
        <div className="field">
          <label htmlFor="c">درصد کمیسیون پیش‌فرض از هر بیعانه</label>
          <div className="row"><input id="c" className="input num" dir="ltr" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /><span className="mute">درصد</span></div>
          <span className="hint">این درصد از هر بیعانه کسر و در حساب پذیرنده‌ی اصلی (شما) می‌ماند؛ باقی‌مانده با تسهیم مستقیم به شبای صاحب کسب‌وکار می‌رود. برای هر کسب‌وکار می‌توانید درصد اختصاصی بگذارید.</span>
        </div>
        <button
          className="btn"
          style={{ justifySelf: "start" }}
          disabled={!valid || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api("/api/admin/settings", { method: "PUT", json: { commission_percent: n } });
              toast.ok("ذخیره شد؛ از پرداخت‌های بعدی اعمال می‌شود");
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
    </div>
  );
}
