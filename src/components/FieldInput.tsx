"use client";

import type { Field } from "@/data/categories";

type Props = { field: Field; value: unknown; onChange: (v: string | number | boolean) => void };

/** فیلد پویا بر اساس تعریف قالب شغل (رزرو نوبت و مشخصات خدمت) */
export function FieldInput({ field, value, onChange }: Props) {
  const id = `f-${field.key}`;
  const label = (
    <label htmlFor={id}>
      {field.label}
      {field.required && <span style={{ color: "var(--bad)" }}> *</span>}
    </label>
  );

  if (field.type === "boolean") {
    return (
      <label className="switch">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        <span>{field.label}</span>
      </label>
    );
  }

  return (
    <div className="field">
      {label}
      {field.type === "textarea" ? (
        <textarea id={id} className="textarea" value={String(value ?? "")} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : field.type === "select" ? (
        <select id={id} className="select" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
          <option value="">انتخاب کنید…</option>
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : field.type === "number" ? (
        <input
          id={id}
          className="input num"
          inputMode="numeric"
          value={value === undefined || value === "" ? "" : String(value)}
          placeholder={field.placeholder}
          onChange={(e) => {
            const d = e.target.value.replace(/[^\d۰-۹]/g, "").replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
            onChange(d === "" ? "" : Number(d));
          }}
        />
      ) : (
        <input id={id} className="input" value={String(value ?? "")} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
