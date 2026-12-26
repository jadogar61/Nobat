"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { STATUS_LABEL, STATUS_TONE, type AppointmentStatus } from "@/types";

export function Spinner() {
  return <span className="spinner" role="progressbar" aria-label="در حال بارگذاری" />;
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

export function Empty({ icon = "🗓️", title, text, children }: { icon?: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="big" aria-hidden>
        {icon}
      </div>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={`badge ${STATUS_TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="notice bad row between">
      <span>{text}</span>
      {onRetry && (
        <button className="btn sm danger" onClick={onRetry}>
          تلاش دوباره
        </button>
      )}
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // در body رندر می‌شود تا اگر والدش (مثل هدر با backdrop-filter) فیلتر/transform داشت، تمام‌صفحه بماند
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <h3>{title}</h3>
          <button className="btn sm ghost" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** ورودی عدد با نمایش هزارگان؛ مقدار را به عدد صحیح برمی‌گرداند */
export function MoneyInput({ value, onChange, id, suffix = "تومان" }: { value: number; onChange: (n: number) => void; id?: string; suffix?: string }) {
  return (
    <div className="row" style={{ gap: 8 }}>
      <input
        id={id}
        className="input num"
        inputMode="numeric"
        dir="ltr"
        value={value ? new Intl.NumberFormat("en-US").format(value) : ""}
        placeholder="0"
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d۰-۹]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
          onChange(digits ? Math.min(Number(digits), 1_000_000_000) : 0);
        }}
      />
      <span className="mute" style={{ whiteSpace: "nowrap" }}>
        {suffix}
      </span>
    </div>
  );
}
