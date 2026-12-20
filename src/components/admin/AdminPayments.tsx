"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { formatNumber, toFaDigits } from "@/lib/format";
import { dateTimeFa } from "@/lib/jalali";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading } from "../ui";

type P = {
  id: string;
  status: "initiated" | "paid" | "failed" | "refund_pending" | "refunded";
  gateway: string;
  ref_id: string | null;
  amount_toman: number;
  commission_percent: number;
  platform_share: number;
  business_share: number;
  refund_amount: number;
  created_at: string;
  business: { name: string };
};

const LABEL = { initiated: "شروع شده", paid: "موفق", failed: "ناموفق", refund_pending: "در انتظار بازگشت", refunded: "بازگشت داده شد" } as const;
const TONE = { initiated: "mute", paid: "ok", failed: "bad", refund_pending: "warn", refunded: "info" } as const;

function Inner() {
  const sp = useSearchParams();
  const router = useRouter();
  const status = sp.get("status") ?? "";
  const { data, error, loading, reload } = useFetch<{ payments: P[] }>(`/api/admin/payments${status ? `?status=${status}` : ""}`);
  const toast = useToast();

  async function markRefunded(id: string) {
    if (!confirm("آیا بازگشت وجه را در پنل زرین‌پال انجام داده‌اید؟")) return;
    try {
      await api(`/api/admin/payments/${id}/refund`, { method: "POST" });
      toast.ok("به‌عنوان بازگشت‌داده‌شده ثبت شد");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <h1 style={{ fontSize: 32 }}>مالی و بازگشت وجه</h1>
      <p className="notice info">وقتی نوبتی لغو می‌شود و بیعانه باید برگردد، اینجا «در انتظار بازگشت» می‌شود. وجه را از پنل زرین‌پال برگردانید و سپس علامت بزنید.</p>
      <div className="scroller">
        {[["", "همه"], ["paid", "موفق"], ["refund_pending", "در انتظار بازگشت"], ["refunded", "بازگشت‌شده"], ["failed", "ناموفق"]].map(([v, l]) => (
          <button key={v} className="chip" aria-pressed={status === v} onClick={() => router.replace(v ? `/admin/payments?status=${v}` : "/admin/payments")}>{l}</button>
        ))}
      </div>

      {loading ? <Loading /> : error ? <ErrorBox text={error} onRetry={reload} /> : (data?.payments ?? []).length === 0 ? (
        <div className="card flat"><Empty icon="💳" title="پرداختی نیست" /></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>کسب‌وکار</th><th>مبلغ (تومان)</th><th>سهم پلتفرم</th><th>سهم کسب‌وکار</th><th>وضعیت</th><th>زمان</th><th /></tr>
            </thead>
            <tbody>
              {data!.payments.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.business.name}</b><div className="mute ltr num" style={{ fontSize: 12 }}>{p.gateway}{p.ref_id ? ` · ${p.ref_id}` : ""}</div></td>
                  <td className="num">{formatNumber(p.amount_toman)}</td>
                  <td className="num">{formatNumber(p.platform_share)} <span className="mute">({toFaDigits(p.commission_percent)}٪)</span></td>
                  <td className="num">{formatNumber(p.business_share)}</td>
                  <td><span className={`badge ${TONE[p.status]}`}>{LABEL[p.status]}</span>{p.refund_amount > 0 && <div className="mute num" style={{ fontSize: 12 }}>{formatNumber(p.refund_amount)} تومان</div>}</td>
                  <td className="mute" style={{ fontSize: 13 }}>{dateTimeFa(p.created_at)}</td>
                  <td>{p.status === "refund_pending" && <button className="btn sm" onClick={() => markRefunded(p.id)}>بازگشت انجام شد</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminPayments() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
