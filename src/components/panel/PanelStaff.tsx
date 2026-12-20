"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { toFaDigits } from "@/lib/format";
import type { Template } from "@/data/categories";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet, Spinner, Switch } from "../ui";

type Person = { id?: string; name: string; title: string; is_active: boolean; serviceIds: string[] };

export default function PanelStaff() {
  const biz = useFetch<{ business: { category: { template: Template } } | null }>("/api/panel/business");
  const staff = useFetch<{ staff: (Person & { title: string | null })[] }>("/api/panel/staff");
  const services = useFetch<{ services: { id: string; name: string; is_active: boolean }[] }>("/api/panel/services");
  const toast = useToast();
  const [edit, setEdit] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);

  if (biz.loading || staff.loading || services.loading) return <Loading />;
  const tpl = biz.data?.business?.category.template;
  if (!tpl) return <ErrorBox text={biz.error ?? "خطا"} />;
  const label = tpl.staffLabel;
  const svcList = (services.data?.services ?? []).filter((s) => s.is_active);

  async function save() {
    if (!edit) return;
    setBusy(true);
    try {
      const { id, ...body } = edit;
      if (id) await api(`/api/panel/staff/${id}`, { method: "PATCH", json: body });
      else await api("/api/panel/staff", { method: "POST", json: body });
      toast.ok("ذخیره شد");
      setEdit(null);
      staff.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("این مورد غیرفعال شود؟ نوبت‌های قبلی حفظ می‌شوند.")) return;
    try {
      await api(`/api/panel/staff/${id}`, { method: "DELETE" });
      staff.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const list = (staff.data?.staff ?? []).filter((s) => s.is_active);
  const off = (staff.data?.staff ?? []).filter((s) => !s.is_active);
  const capacityNote =
    tpl.staffMode === "none"
      ? `تعداد «${label}» ظرفیت هم‌زمان مجموعه را مشخص می‌کند؛ مثلاً با ۲ مورد، دو نوبت هم‌زمان قابل رزرو است.`
      : `مشتری‌ها می‌توانند ${label} را انتخاب کنند${tpl.allowAnyStaff ? " یا «هر کدام که زودتر آزاد است» را بزنند" : ""}.`;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row between">
        <h1 style={{ fontSize: 32 }}>{label}‌ها</h1>
        <button className="btn" onClick={() => setEdit({ name: "", title: "", is_active: true, serviceIds: svcList.map((s) => s.id) })}>＋ افزودن</button>
      </div>
      <p className="notice info">{capacityNote}</p>

      {list.length === 0 ? (
        <div className="card flat"><Empty icon="👥" title={`هنوز ${label}ی ثبت نشده`} /></div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {list.map((s) => (
            <article key={s.id} className="card flat row wrap-r">
              <span className="cat-ico" style={{ ["--h" as string]: 200 }} aria-hidden>{s.name.slice(0, 1)}</span>
              <div className="grow">
                <b>{s.name}</b>
                <div className="mute" style={{ fontSize: 13 }}>
                  {s.title ? `${s.title} — ` : ""}
                  {s.serviceIds.length ? `${toFaDigits(s.serviceIds.length)} خدمت` : "همه‌ی خدمات"}
                </div>
              </div>
              <button className="btn sm ghost" onClick={() => setEdit({ id: s.id, name: s.name, title: s.title ?? "", is_active: s.is_active, serviceIds: s.serviceIds })}>ویرایش</button>
              <button className="btn sm danger" onClick={() => remove(s.id!)}>غیرفعال</button>
            </article>
          ))}
        </div>
      )}
      {off.length > 0 && <p className="hint">غیرفعال: {off.map((s) => s.name).join("، ")}</p>}

      {edit && (
        <Sheet title={edit.id ? `ویرایش ${label}` : `${label} جدید`} onClose={() => setEdit(null)}>
          <div className="stack">
            <div className="field">
              <label htmlFor="pn">نام *</label>
              <input id="pn" className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
            </div>
            <div className="field">
              <label htmlFor="pt">عنوان یا تخصص</label>
              <input id="pt" className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            </div>
            {svcList.length > 0 && (
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="label" style={{ marginBottom: 8 }}>خدماتی که انجام می‌دهد</legend>
                <div className="scroller" style={{ flexWrap: "wrap" }}>
                  {svcList.map((s) => {
                    const on = edit.serviceIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className="chip"
                        aria-pressed={on}
                        onClick={() => setEdit({ ...edit, serviceIds: on ? edit.serviceIds.filter((x) => x !== s.id) : [...edit.serviceIds, s.id] })}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {edit.id && <Switch checked={edit.is_active} onChange={(v) => setEdit({ ...edit, is_active: v })} label="فعال باشد" />}
            <button className="btn lg" disabled={busy || edit.name.trim().length < 2} onClick={save}>
              {busy ? <Spinner /> : "ذخیره"}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
