"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useFetch } from "@/components/hooks";
import { Loading } from "@/components/ui";
import { formatToman } from "@/lib/format";
import { isoDate, longDate, timeFa } from "@/lib/jalali";
import type { AppointmentDTO } from "@/types";

function Result() {
  const sp = useSearchParams();
  const status = sp.get("status");
  const id = sp.get("id");
  const ok = status === "ok";
  const { data, loading } = useFetch<{ appointment: AppointmentDTO }>(id ? `/api/appointments/${id}` : null);
  const a = data?.appointment;

  const copy: Record<string, { icon: string; title: string; text: string }> = {
    ok: { icon: "✅", title: "نوبت شما تایید شد", text: "پیامک تایید برایتان ارسال می‌شود." },
    failed: { icon: "⚠️", title: "پرداخت انجام نشد", text: "مبلغی از حساب شما کسر نشده یا به‌زودی برمی‌گردد. می‌توانید دوباره رزرو کنید." },
    slot_taken: { icon: "⏱️", title: "مهلت رزرو تمام شده بود", text: "پرداخت انجام شد اما این ساعت دیگر خالی نبود. مبلغ بیعانه به حساب شما بازگردانده می‌شود؛ لطفاً ساعت دیگری رزرو کنید." },
    not_found: { icon: "❔", title: "پرداخت پیدا نشد", text: "اگر مبلغی کسر شده، با پشتیبانی تماس بگیرید." },
    error: { icon: "⚠️", title: "خطا در تایید پرداخت", text: "اگر مبلغی کسر شده، تا چند دقیقه‌ی دیگر وضعیت نوبت را در «نوبت‌های من» ببینید." },
  };
  const c = copy[status ?? "error"] ?? copy.error;

  return (
    <div className="wrap-sm page stack">
      <div className="empty" style={{ paddingBottom: 8 }}>
        <div className="big" aria-hidden>{c.icon}</div>
        <h1 style={{ fontSize: 30 }}>{c.title}</h1>
        <p>{c.text}</p>
      </div>

      {ok && id && loading && <Loading rows={1} />}
      {ok && a && (
        <div className="ticket appt" style={{ ["--tone" as string]: "var(--ok)" }}>
          <div className="accent" />
          <b style={{ fontSize: 17 }}>{a.business.name}</b>
          <div className="mute" style={{ fontSize: 13 }}>{a.service.name} — {a.staff.name}</div>
          <div className="cut" />
          <div style={{ fontFamily: "var(--font-display)", fontSize: 26, lineHeight: 1.5 }}>
            {longDate(isoDate(a.starts_at))} — <span className="num">{timeFa(a.starts_at)}</span>
          </div>
          {a.deposit_amount > 0 && <p className="mute" style={{ marginTop: 6 }}>بیعانه‌ی پرداخت‌شده: <span className="num">{formatToman(a.deposit_amount)}</span></p>}
          {a.business.address && <p style={{ marginTop: 6 }}>📍 {a.business.address}</p>}
        </div>
      )}

      <div className="row wrap-r" style={{ justifyContent: "center" }}>
        <Link className="btn" href="/my">نوبت‌های من</Link>
        <Link className="btn ghost" href="/">صفحه‌ی اصلی</Link>
      </div>
    </div>
  );
}

export default function PayResultPage() {
  return (
    <Suspense>
      <Result />
    </Suspense>
  );
}
