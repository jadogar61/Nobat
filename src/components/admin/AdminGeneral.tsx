"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { ErrorBox, Loading, Spinner } from "../ui";

type Data = { app_name: string; support_phone: string; cities: string[] };

export default function AdminGeneral() {
  const { data, error, loading, reload } = useFetch<Data>("/api/admin/settings");
  const toast = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cities, setCities] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.app_name);
    setPhone(data.support_phone);
    setCities(data.cities.join("\n"));
  }, [data]);

  if (loading) return <Loading rows={1} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  const list = [...new Set(cities.split("\n").map((c) => c.trim()).filter(Boolean))];
  const valid = name.trim().length >= 2 && name.trim().length <= 30 && list.every((c) => c.length >= 2 && c.length <= 40);

  return (
    <div className="card stack" style={{ maxWidth: 560 }}>
      <h2 style={{ fontSize: 24 }}>اطلاعات برنامه</h2>
      <div className="field">
        <label htmlFor="an">نام برنامه</label>
        <input id="an" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
        <span className="hint">در بالای صفحه، نام اپ نصب‌شده، عنوان مرورگر و پیامک‌ها نمایش داده می‌شود. نام روی اپ نصب‌شده بعد از نصب دوباره تغییر نمی‌کند.</span>
      </div>
      <div className="field">
        <label htmlFor="sp">شماره‌ی پشتیبانی</label>
        <input id="sp" className="input num" dir="ltr" inputMode="tel" placeholder="09123456789" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <span className="hint">پایین همه‌ی صفحه‌ها نشان داده می‌شود. خالی بگذارید تا نمایش داده نشود.</span>
      </div>
      <div className="field">
        <label htmlFor="ct">شهرها (هر شهر در یک خط)</label>
        <textarea id="ct" className="input" rows={6} value={cities} onChange={(e) => setCities(e.target.value)} />
        <span className="hint">اگر لیست پر باشد، مشتری شهر را انتخاب می‌کند و صاحب کسب‌وکار شهرش را از همین لیست برمی‌گزیند. خالی باشد، انتخاب شهر نشان داده نمی‌شود.</span>
      </div>
      <button
        className="btn"
        style={{ justifySelf: "start" }}
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/admin/settings", { method: "PUT", json: { app_name: name.trim(), support_phone: phone.trim(), cities: list } });
            toast.ok("ذخیره شد");
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner /> : "ذخیره"}
      </button>
    </div>
  );
}
