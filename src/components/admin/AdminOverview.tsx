"use client";

import Link from "next/link";
import { formatNumber, toFaDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { ErrorBox, Loading } from "../ui";

type O = {
  pendingBusinesses: number;
  approvedBusinesses: number;
  users: number;
  upcomingAppointments: number;
  pendingRefunds: number;
  volume30: number;
  commission30: number;
  businessShare30: number;
  commissionTotal: number;
};

export default function AdminOverview() {
  const { data, error, loading, reload } = useFetch<O>("/api/admin/overview");
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox text={error ?? "خطا"} onRetry={reload} />;
  const o = data;
  return (
    <div className="stack" style={{ gap: 20 }}>
      <h1 style={{ fontSize: 32 }}>نمای کلی</h1>

      {(o.pendingBusinesses > 0 || o.pendingRefunds > 0) && (
        <div className="stack" style={{ gap: 8 }}>
          {o.pendingBusinesses > 0 && (
            <Link className="notice" href="/admin/businesses?status=pending">
              {toFaDigits(o.pendingBusinesses)} کسب‌وکار منتظر تایید شماست ←
            </Link>
          )}
          {o.pendingRefunds > 0 && (
            <Link className="notice" href="/admin/payments?status=refund_pending">
              {toFaDigits(o.pendingRefunds)} بازگشت وجه باید انجام شود ←
            </Link>
          )}
        </div>
      )}

      <div className="stats">
        <div className="stat"><small>درآمد کمیسیون (۳۰ روز)</small><b className="num" style={{ fontSize: 26 }}>{formatNumber(o.commission30)}</b><small>تومان</small></div>
        <div className="stat"><small>کل کمیسیون تا امروز</small><b className="num" style={{ fontSize: 26 }}>{formatNumber(o.commissionTotal)}</b><small>تومان</small></div>
        <div className="stat"><small>حجم بیعانه (۳۰ روز)</small><b className="num" style={{ fontSize: 26 }}>{formatNumber(o.volume30)}</b><small>تومان</small></div>
        <div className="stat"><small>سهم کسب‌وکارها (۳۰ روز)</small><b className="num" style={{ fontSize: 26 }}>{formatNumber(o.businessShare30)}</b><small>تومان</small></div>
      </div>
      <div className="stats">
        <div className="stat"><small>کسب‌وکار فعال</small><b className="num">{toFaDigits(o.approvedBusinesses)}</b></div>
        <div className="stat"><small>کاربران</small><b className="num">{toFaDigits(o.users)}</b></div>
        <div className="stat"><small>نوبت‌های تایید‌شده‌ی پیش‌رو</small><b className="num">{toFaDigits(o.upcomingAppointments)}</b></div>
      </div>
    </div>
  );
}
