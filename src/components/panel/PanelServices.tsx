"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { formatNumber, formatToman, toFaDigits } from "@/lib/format";
import type { Template } from "@/data/categories";
import type { DepositType } from "@/types";
import { FieldInput } from "../FieldInput";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, MoneyInput, Sheet, Spinner, Switch } from "../ui";

type Svc = {
  id: string;
  name: string;
  description: string | null;
  duration_min: number;
  price: number;
  deposit_type: DepositType | null;
  deposit_value: number;
  attributes: Record<string, unknown>;
  is_active: boolean;
};
type Biz = { business: { deposit_type: DepositType; deposit_value: number; category: { template: Template } } | null };

const blank = (t: Template): Omit<Svc, "id"> => ({
  name: "",
  description: "",
  duration_min: t.defaultDuration,
  price: 0,
  deposit_type: null,
  deposit_value: 0,
  attributes: {},
  is_active: true,
});

export default function PanelServices() {
  const biz = useFetch<Biz>("/api/panel/business");
  const list = useFetch<{ services: Svc[] }>("/api/panel/services");
  const toast = useToast();
  const [edit, setEdit] = useState<(Omit<Svc, "id"> & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);

  if (biz.loading || list.loading) return <Loading />;
  const b = biz.data?.business;
  if (!b) return <ErrorBox text={biz.error ?? "خطا"} />;
  const tpl = b.category.template;
  const services = list.data?.services ?? [];
  const existing = new Set(services.map((s) => s.name));
  const suggestions = tpl.suggestedServices.filter((s) => !existing.has(s.name));

  async function save() {
    if (!edit) return;
    setBusy(true);
    try {
      const { id, ...body } = edit;
      const payload = { ...body, description: body.description || null };
      if (id) await api(`/api/panel/services/${id}`, { method: "PATCH", json: payload });
      else await api("/api/panel/services", { method: "POST", json: payload });
      toast.ok("خدمت ذخیره شد");
      setEdit(null);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function quickAdd(s: { name: string; duration: number; price: number }) {
    try {
      await api("/api/panel/services", { method: "POST", json: { name: s.name, duration_min: s.duration, price: s.price } });
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function remove(s: Svc) {
    if (!confirm(`«${s.name}» حذف شود؟ نوبت‌های قبلی حفظ می‌شوند.`)) return;
    try {
      await api(`/api/panel/services/${s.id}`, { method: "DELETE" });
      toast.ok("خدمت حذف شد");
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const depositLabel = (s: Svc) => {
    const t = s.deposit_type ?? b.deposit_type;
    const v = s.deposit_type ? s.deposit_value : b.deposit_value;
    return t === "none" || !v ? "بدون بیعانه" : t === "percent" ? `بیعانه ${toFaDigits(v)}٪` : `بیعانه ${formatToman(v)}`;
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row between">
        <h1 style={{ fontSize: 32 }}>{tpl.serviceLabel}‌ها</h1>
        <button className="btn" onClick={() => setEdit(blank(tpl))}>＋ افزودن</button>
      </div>

      {suggestions.length > 0 && (
        <section className="card flat stack" style={{ gap: 10 }}>
          <b>پیشنهاد برای شغل شما — با یک لمس اضافه کنید</b>
          <div className="scroller" style={{ flexWrap: "wrap" }}>
            {suggestions.map((s) => (
              <button key={s.name} className="chip" onClick={() => quickAdd(s)}>
                ＋ {s.name}
                {s.price > 0 && <span className="mute num"> {formatNumber(s.price)}</span>}
              </button>
            ))}
          </div>
          <p className="hint">قیمت‌ها نمونه است؛ بعد از افزودن می‌توانید ویرایش کنید.</p>
        </section>
      )}

      {list.error && <ErrorBox text={list.error} onRetry={list.reload} />}
      {services.length === 0 ? (
        <div className="card flat"><Empty icon="🧾" title="هنوز خدمتی ندارید" text="با دکمه‌ی «افزودن» یا از پیشنهادهای بالا شروع کنید." /></div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {services.map((s) => (
            <article key={s.id} className="card flat row wrap-r" style={{ opacity: s.is_active ? 1 : 0.55 }}>
              <div className="grow">
                <b>{s.name}</b>
                <div className="mute" style={{ fontSize: 13 }}>
                  {toFaDigits(s.duration_min)} دقیقه — {s.price > 0 ? formatToman(s.price) : "رایگان"} — {depositLabel(s)}
                </div>
              </div>
              <button className="btn sm ghost" onClick={() => setEdit({ ...s })}>ویرایش</button>
              <button className="btn sm danger" onClick={() => remove(s)}>حذف</button>
            </article>
          ))}
        </div>
      )}

      {edit && (
        <Sheet title={edit.id ? "ویرایش خدمت" : "خدمت جدید"} onClose={() => setEdit(null)}>
          <div className="stack">
            <div className="field">
              <label htmlFor="sn">نام *</label>
              <input id="sn" className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="sd">مدت (دقیقه)</label>
                <input id="sd" className="input num" inputMode="numeric" dir="ltr" value={edit.duration_min || ""} onChange={(e) => setEdit({ ...edit, duration_min: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
              </div>
              <div className="field">
                <label htmlFor="sp">قیمت</label>
                <MoneyInput id="sp" value={edit.price} onChange={(n) => setEdit({ ...edit, price: n })} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="sx">توضیح کوتاه</label>
              <input id="sx" className="input" value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            </div>

            {tpl.serviceFields.map((f) => (
              <FieldInput key={f.key} field={f} value={edit.attributes[f.key]} onChange={(v) => setEdit({ ...edit, attributes: { ...edit.attributes, [f.key]: v } })} />
            ))}

            <div className="field">
              <label htmlFor="dt">بیعانه‌ی این خدمت</label>
              <select
                id="dt"
                className="select"
                value={edit.deposit_type ?? "inherit"}
                onChange={(e) => setEdit({ ...edit, deposit_type: e.target.value === "inherit" ? null : (e.target.value as DepositType), deposit_value: 0 })}
              >
                <option value="inherit">طبق تنظیمات مجموعه</option>
                <option value="none">بدون بیعانه</option>
                <option value="fixed">مبلغ ثابت</option>
                <option value="percent">درصدی از قیمت</option>
              </select>
              {edit.deposit_type === "fixed" && <MoneyInput value={edit.deposit_value} onChange={(n) => setEdit({ ...edit, deposit_value: n })} />}
              {edit.deposit_type === "percent" && (
                <div className="row">
                  <input className="input num" dir="ltr" inputMode="numeric" value={edit.deposit_value || ""} onChange={(e) => setEdit({ ...edit, deposit_value: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) })} />
                  <span className="mute">درصد</span>
                </div>
              )}
            </div>

            <Switch checked={edit.is_active} onChange={(v) => setEdit({ ...edit, is_active: v })} label="قابل رزرو باشد" />
            <button className="btn lg" disabled={busy || edit.name.trim().length < 2 || edit.duration_min < 5} onClick={save}>
              {busy ? <Spinner /> : "ذخیره"}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
