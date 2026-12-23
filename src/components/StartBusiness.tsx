"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { useFetch, useMe } from "./hooks";
import { useConfig } from "./Providers";
import { Loading, Spinner } from "./ui";
import type { CategoryDTO } from "@/types";

/** ثبت کسب‌وکار: انتخاب شغل → اطلاعات مجموعه */
export function StartBusiness() {
  const { cities } = useConfig();
  const router = useRouter();
  const { user, loading: meLoading } = useMe();
  const { data, loading } = useFetch<{ categories: CategoryDTO[] }>("/api/categories");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<CategoryDTO | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", city: "", address: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const shown = useMemo(() => (data?.categories ?? []).filter((c) => !q.trim() || c.name.includes(q.trim())), [data, q]);

  if (meLoading || loading) return <Loading />;
  if (!user) {
    return (
      <div className="empty">
        <div className="big" aria-hidden>🏪</div>
        <strong>ابتدا وارد شوید</strong>
        <p>با شماره‌ی موبایل مدیر مجموعه وارد شوید تا ثبت کسب‌وکار را ادامه دهید.</p>
        <Link className="btn" href="/login?next=/start">ورود با شماره موبایل</Link>
      </div>
    );
  }
  if (user.hasBusiness) {
    return (
      <div className="empty">
        <div className="big" aria-hidden>✅</div>
        <strong>کسب‌وکار شما قبلاً ثبت شده است</strong>
        <Link className="btn" href="/panel">ورود به پنل مجموعه</Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cat) return;
    setBusy(true);
    setErr("");
    try {
      await api("/api/panel/business", { method: "POST", json: { categoryId: cat.id, ...form } });
      router.replace("/panel?welcome=1");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  if (!cat) {
    return (
      <div className="stack">
        <div>
          <h1 style={{ fontSize: 32 }}>کسب‌وکار شما چیست؟</h1>
          <p className="mute" style={{ marginTop: 6 }}>شغل را انتخاب کنید؛ فرم رزرو و خدمات پیشنهادی مخصوص همان شغل تنظیم می‌شود.</p>
        </div>
        <input className="input" type="search" placeholder="جست‌وجوی شغل" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="cat-grid">
          {shown.map((c) => (
            <button key={c.id} className="cat-tile" style={{ ["--h" as string]: c.hue, border: 0, cursor: "pointer", textAlign: "start" }} onClick={() => setCat(c)}>
              <span className="cat-ico" aria-hidden>{c.icon}</span>
              <span><b>{c.name}</b><small>{c.group_name}</small></span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={submit}>
      <button type="button" className="btn sm ghost" style={{ justifySelf: "start" }} onClick={() => setCat(null)}>
        ‹ تغییر شغل
      </button>
      <div className="row">
        <span className="cat-ico" style={{ ["--h" as string]: cat.hue }} aria-hidden>{cat.icon}</span>
        <div>
          <h1 style={{ fontSize: 28 }}>{cat.name}</h1>
          <p className="mute">اطلاعات مجموعه‌ی خود را وارد کنید</p>
        </div>
      </div>
      <div className="card stack">
        <div className="field">
          <label htmlFor="bn">نام مجموعه *</label>
          <input id="bn" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="bp">تلفن تماس</label>
            <input id="bp" className="input num" dir="ltr" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="bc">شهر</label>
            cities.length ? (
              <select id="bc" className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                <option value="">انتخاب کنید</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input id="bc" className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            )
          </div>
        </div>
        <div className="field">
          <label htmlFor="ba">نشانی</label>
          <input id="ba" className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="bd">درباره‌ی مجموعه</label>
          <textarea id="bd" className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <p className="notice info">بعد از ثبت، در پنل خدمات، ساعت کاری و شماره‌ی شبا را تکمیل کنید. مجموعه بعد از تایید مدیریت در لیست نمایش داده می‌شود.</p>
        {err && <p className="notice bad">{err}</p>}
        <button className="btn lg" disabled={busy || form.name.trim().length < 2}>
          {busy ? <Spinner /> : "ثبت کسب‌وکار"}
        </button>
      </div>
    </form>
  );
}
