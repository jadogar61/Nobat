"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { Spinner } from "@/components/ui";

// درگاه آزمایشی (فقط وقتی PAYMENT_MODE=mock) — جایگزین صفحه‌ی بانک برای تست جریان کامل
function Mock() {
  const sp = useSearchParams();
  const router = useRouter();
  const authority = sp.get("authority") ?? "";
  const [busy, setBusy] = useState<"ok" | "no" | null>(null);

  async function go(ok: boolean) {
    setBusy(ok ? "ok" : "no");
    try {
      const r = await api<{ status: string; id: string | null; next?: string }>("/api/payment/mock", { method: "POST", json: { authority, ok } });
      router.replace(r.next ?? `/pay/result?status=${r.status}${r.id ? `&id=${r.id}` : ""}`);
    } catch {
      router.replace("/pay/result?status=error");
    }
  }

  return (
    <div className="wrap-sm page">
      <div className="card stack auth-card" style={{ textAlign: "center" }}>
        <div style={{ fontSize: 40 }} aria-hidden>🏦</div>
        <h1 style={{ fontSize: 28 }}>درگاه پرداخت آزمایشی</h1>
        <p className="notice">این صفحه فقط برای تست است و پولی جابه‌جا نمی‌شود. در حالت واقعی، کاربر به صفحه‌ی زرین‌پال منتقل می‌شود.</p>
        <button className="btn lg" disabled={!!busy} onClick={() => go(true)}>{busy === "ok" ? <Spinner /> : "پرداخت موفق"}</button>
        <button className="btn ghost" disabled={!!busy} onClick={() => go(false)}>پرداخت ناموفق / انصراف</button>
      </div>
    </div>
  );
}

export default function MockPayPage() {
  return (
    <Suspense>
      <Mock />
    </Suspense>
  );
}
