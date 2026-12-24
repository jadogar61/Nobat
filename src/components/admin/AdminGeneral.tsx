"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { toLatinDigits } from "@/lib/format";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { ErrorBox, Loading, Spinner } from "../ui";

type Data = { app_name: string; support_phone: string; cities: string[]; sms_unit_price: number };

export default function AdminGeneral() {
  const { data, error, loading, reload } = useFetch<Data>("/api/admin/settings");
  const toast = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cities, setCities] = useState("");
  const [smsPrice, setSmsPrice] = useState("0");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.app_name);
    setPhone(data.support_phone);
    setCities(data.cities.join("\n"));
    setSmsPrice(String(data.sms_unit_price ?? 0));
  }, [data]);

  if (loading) return <Loading rows={1} />;
  if (error) return <ErrorBox text={error} onRetry={reload} />;

  const list = [...new Set(cities.split("\n").map((c) => c.trim()).filter(Boolean))];
  const smsN = Number(toLatinDigits(smsPrice).replace(/[,٬\s]/g, ""));
  const valid = Number.isInteger(smsN) && smsN >= 0 && smsN <= 100000 && name.trim().length >= 2 && name.trim().length <= 30 && list.every((c) => c.length >= 2 && c.length <= 40);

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
      <div className="field">
        <label htmlFor="sm">هزینه‌ی هر پیامک یادآوری (تومان)</label>
        <input id="sm" className="input num" dir="ltr" inputMode="numeric" value={smsPrice} onChange={(e) => setSmsPrice(e.target.value)} />
        <span className="hint">صاحبان کسب‌وکار قبل از فعال‌سازی یادآوری، اعتبار پیامک می‌خرند (بسته‌های ۵۰، ۲۰۰، ۵۰۰ و ۱۰۰۰ تایی) و با هر یادآوری یک پیامک کم می‌شود. این مبلغ را بیشتر از هزینه‌ی واقعی پیامک خودتان بگذارید. ۰ یعنی یادآوری رایگان است.</span>
      </div>
      <button
        className="btn"
        style={{ justifySelf: "start" }}
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/admin/settings", { method: "PUT", json: { app_name: name.trim(), support_phone: phone.trim(), cities: list, sms_unit_price: smsN } });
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
