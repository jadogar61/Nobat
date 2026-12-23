"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { toFaDigits } from "@/lib/format";
import type { Template } from "@/data/categories";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet, Spinner, Switch } from "../ui";

type Cat = {
  id?: string;
  slug: string;
  name: string;
  icon: string;
  hue: number;
  group_name: string;
  sort: number;
  is_active: boolean;
  portfolio?: boolean;
  template: Template;
  count?: number;
};

const NEW_TEMPLATE: Template = {
  serviceLabel: "خدمت",
  staffLabel: "متخصص",
  staffMode: "optional",
  allowAnyStaff: true,
  slotStep: 15,
  defaultDuration: 30,
  leadMinutes: 60,
  maxDaysAhead: 30,
  cancelHours: 6,
  deposit: { type: "percent", value: 20 },
  serviceFields: [],
  bookingFields: [{ key: "notes", label: "توضیحات (اختیاری)", type: "textarea" }],
  suggestedServices: [],
};

const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;

/** ادمین: افزودن شغل جدید و تنظیم «قالب» آن بدون تغییر کد */
export default function AdminCategories() {
  const { data, error, loading, reload } = useFetch<{ categories: Cat[] }>("/api/admin/categories");
  const toast = useToast();
  const [edit, setEdit] = useState<Cat | null>(null);
  const [json, setJson] = useState({ serviceFields: "", bookingFields: "", suggestedServices: "" });
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");

  function open(c: Cat) {
    setEdit(structuredClone(c));
    setJson({
      serviceFields: JSON.stringify(c.template.serviceFields, null, 2),
      bookingFields: JSON.stringify(c.template.bookingFields, null, 2),
      suggestedServices: JSON.stringify(c.template.suggestedServices, null, 2),
    });
  }

  async function save() {
    if (!edit) return;
    let parsed: Pick<Template, "serviceFields" | "bookingFields" | "suggestedServices">;
    try {
      parsed = {
        serviceFields: JSON.parse(json.serviceFields || "[]"),
        bookingFields: JSON.parse(json.bookingFields || "[]"),
        suggestedServices: JSON.parse(json.suggestedServices || "[]"),
      };
    } catch {
      return toast.error("ساختار JSON فیلدها معتبر نیست");
    }
    setBusy(true);
    try {
      const { id, count: _c, ...body } = edit;
      void _c;
      const payload = { ...body, template: { ...body.template, ...parsed } };
      if (id) await api(`/api/admin/categories/${id}`, { method: "PATCH", json: payload });
      else await api("/api/admin/categories", { method: "POST", json: payload });
      toast.ok("دسته ذخیره شد");
      setEdit(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(c: Cat) {
    try {
      await api(`/api/admin/categories/${c.id}`, { method: "PATCH", json: { is_active: !c.is_active } });
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;
  const list = (data?.categories ?? []).filter((c) => !q.trim() || c.name.includes(q.trim()) || c.group_name.includes(q.trim()));
  const t = edit?.template;
  const setT = (patch: Partial<Template>) => edit && setEdit({ ...edit, template: { ...edit.template, ...patch } });

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row between wrap-r">
        <div>
          <h1 style={{ fontSize: 32 }}>دسته‌ها و قالب‌ها</h1>
          <p className="mute">هر دسته یک «قالب» دارد: برچسب‌ها، فیلدهای فرم رزرو، قوانین و خدمات پیشنهادی. شغل جدید = فقط یک دسته‌ی جدید.</p>
        </div>
        <button
          className="btn"
          onClick={() => open({ slug: "", name: "", icon: "✨", hue: 200, group_name: "سایر", sort: (data?.categories.length ?? 0) + 1, is_active: true, template: NEW_TEMPLATE })}
        >
          ＋ شغل جدید
        </button>
      </div>
      <input className="input" type="search" placeholder="جست‌وجو در دسته‌ها" value={q} onChange={(e) => setQ(e.target.value)} />

      {list.length === 0 ? (
        <div className="card flat"><Empty icon="🧩" title="دسته‌ای پیدا نشد" /></div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {list.map((c) => (
            <article key={c.id} className="card flat row wrap-r" style={{ opacity: c.is_active ? 1 : 0.55 }}>
              <span className="cat-ico" style={{ ["--h" as string]: c.hue }} aria-hidden>{c.icon}</span>
              <div className="grow">
                <b>{c.name}</b>
                <div className="mute" style={{ fontSize: 13 }}>{c.group_name} — {toFaDigits(c.count ?? 0)} کسب‌وکار — <span className="ltr">/{c.slug}</span></div>
              </div>
              <button className="btn sm ghost" onClick={() => toggle(c)}>{c.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}</button>
              <button className="btn sm soft" onClick={() => open(c)}>ویرایش قالب</button>
            </article>
          ))}
        </div>
      )}

      {edit && t && (
        <Sheet title={edit.id ? `قالب «${edit.name}»` : "شغل جدید"} onClose={() => setEdit(null)}>
          <div className="stack">
            <div className="form-grid">
              <div className="field"><label htmlFor="cn">نام شغل *</label><input id="cn" className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="field"><label htmlFor="cs">نشانی کوتاه (انگلیسی) *</label><input id="cs" className="input" dir="ltr" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} placeholder="dentist" /></div>
              <div className="field"><label htmlFor="ci">آیکون (ایموجی)</label><input id="ci" className="input" value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} /></div>
              <div className="field"><label htmlFor="cg">گروه</label><input id="cg" className="input" value={edit.group_name} onChange={(e) => setEdit({ ...edit, group_name: e.target.value })} /></div>
              <div className="field"><label htmlFor="ch">رنگ (۰ تا ۳۶۰)</label><input id="ch" className="input num" dir="ltr" value={edit.hue} onChange={(e) => setEdit({ ...edit, hue: Math.min(360, num(e.target.value)) })} /></div>
              <div className="field"><label htmlFor="co">ترتیب</label><input id="co" className="input num" dir="ltr" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: num(e.target.value) })} /></div>
            </div>

            <hr className="divider" />
            <b>قوانین رزرو این شغل</b>
            <div className="form-grid">
              <div className="field"><label>برچسب «خدمت»</label><input className="input" value={t.serviceLabel} onChange={(e) => setT({ serviceLabel: e.target.value })} /></div>
              <div className="field"><label>برچسب «پرسنل»</label><input className="input" value={t.staffLabel} onChange={(e) => setT({ staffLabel: e.target.value })} /></div>
              <div className="field">
                <label>انتخاب پرسنل</label>
                <select className="select" value={t.staffMode} onChange={(e) => setT({ staffMode: e.target.value as Template["staffMode"] })}>
                  <option value="optional">اختیاری</option>
                  <option value="required">اجباری</option>
                  <option value="none">انتخاب نمی‌شود (ظرفیت هم‌زمان)</option>
                </select>
              </div>
              <div className="field"><label>فاصله‌ی شروع نوبت‌ها (دقیقه)</label><input className="input num" dir="ltr" value={t.slotStep} onChange={(e) => setT({ slotStep: num(e.target.value) })} /></div>
              <div className="field"><label>مدت پیش‌فرض (دقیقه)</label><input className="input num" dir="ltr" value={t.defaultDuration} onChange={(e) => setT({ defaultDuration: num(e.target.value) })} /></div>
              <div className="field"><label>حداقل فاصله تا نوبت (دقیقه)</label><input className="input num" dir="ltr" value={t.leadMinutes} onChange={(e) => setT({ leadMinutes: num(e.target.value) })} /></div>
              <div className="field"><label>چند روز آینده قابل رزرو</label><input className="input num" dir="ltr" value={t.maxDaysAhead} onChange={(e) => setT({ maxDaysAhead: num(e.target.value) })} /></div>
              <div className="field"><label>مهلت لغو پیش‌فرض (ساعت)</label><input className="input num" dir="ltr" value={t.cancelHours} onChange={(e) => setT({ cancelHours: num(e.target.value) })} /></div>
              <div className="field">
                <label>بیعانه‌ی پیشنهادی</label>
                <select className="select" value={t.deposit.type} onChange={(e) => setT({ deposit: { type: e.target.value as Template["deposit"]["type"], value: 0 } })}>
                  <option value="none">ندارد</option>
                  <option value="fixed">مبلغ ثابت (تومان)</option>
                  <option value="percent">درصدی</option>
                </select>
              </div>
              {t.deposit.type !== "none" && (
                <div className="field"><label>مقدار</label><input className="input num" dir="ltr" value={t.deposit.value} onChange={(e) => setT({ deposit: { ...t.deposit, value: num(e.target.value) } })} /></div>
              )}
            </div>
            <Switch checked={t.allowAnyStaff} onChange={(v) => setT({ allowAnyStaff: v })} label="گزینه‌ی «هر کدام که زودتر آزاد است» نمایش داده شود" />
            <div className="field"><label>یادداشت برای مشتری هنگام رزرو</label><input className="input" value={t.customerNote ?? ""} onChange={(e) => setT({ customerNote: e.target.value || undefined })} /></div>

            <hr className="divider" />
            <b>فیلدهای اختصاصی (JSON)</b>
            <p className="hint">هر فیلد: <span className="ltr">{`{"key":"insurance","label":"بیمه","type":"select","options":["الف","ب"],"required":true}`}</span> — نوع‌ها: text، textarea، select، number، boolean</p>
            <div className="field"><label>فیلدهای فرم رزرو (مشتری پر می‌کند)</label><textarea className="textarea ltr" style={{ minHeight: 140, fontFamily: "monospace", fontSize: 12.5 }} value={json.bookingFields} onChange={(e) => setJson({ ...json, bookingFields: e.target.value })} /></div>
            <div className="field"><label>مشخصات هر خدمت (صاحب کسب‌وکار پر می‌کند)</label><textarea className="textarea ltr" style={{ minHeight: 100, fontFamily: "monospace", fontSize: 12.5 }} value={json.serviceFields} onChange={(e) => setJson({ ...json, serviceFields: e.target.value })} /></div>
            <div className="field"><label>خدمات پیشنهادی (name، duration، price)</label><textarea className="textarea ltr" style={{ minHeight: 120, fontFamily: "monospace", fontSize: 12.5 }} value={json.suggestedServices} onChange={(e) => setJson({ ...json, suggestedServices: e.target.value })} /></div>

            <Switch checked={!!edit.portfolio} onChange={(v) => setEdit({ ...edit, portfolio: v })} label="آلبوم نمونه‌کار برای این شغل فعال باشد" />
            <Switch checked={edit.is_active} onChange={(v) => setEdit({ ...edit, is_active: v })} label="دسته فعال باشد" />
            <button className="btn lg" disabled={busy || edit.name.trim().length < 2 || edit.slug.length < 2} onClick={save}>{busy ? <Spinner /> : "ذخیره‌ی دسته و قالب"}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
