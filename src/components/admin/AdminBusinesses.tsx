"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { toFaDigits } from "@/lib/format";
import { dateTimeFa } from "@/lib/jalali";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet } from "../ui";

type B = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  phone: string | null;
  iban: string | null;
  iban_owner_name: string | null;
  status: "pending" | "approved" | "suspended";
  commission_percent: number | null;
  created_at: string;
  category: { name: string; icon: string };
  owner: { name: string | null; phone: string };
};

const TONE = { pending: "warn", approved: "ok", suspended: "bad" } as const;
const LABEL = { pending: "در انتظار تایید", approved: "فعال", suspended: "تعلیق" } as const;

function Inner() {
  const sp = useSearchParams();
  const router = useRouter();
  const status = sp.get("status") ?? "";
  const { data, error, loading, reload } = useFetch<{ businesses: B[] }>(`/api/admin/businesses${status ? `?status=${status}` : ""}`);
  const toast = useToast();
  const [commission, setCommission] = useState<B | null>(null);
  const [value, setValue] = useState("");

  async function patch(id: string, body: Record<string, unknown>, msg: string) {
    try {
      await api(`/api/admin/businesses/${id}`, { method: "PATCH", json: body });
      toast.ok(msg);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <h1 style={{ fontSize: 32 }}>کسب‌وکارها</h1>
      <div className="scroller">
        {[["", "همه"], ["pending", "در انتظار تایید"], ["approved", "فعال"], ["suspended", "تعلیق"]].map(([v, l]) => (
          <button key={v} className="chip" aria-pressed={status === v} onClick={() => router.replace(v ? `/admin/businesses?status=${v}` : "/admin/businesses")}>{l}</button>
        ))}
      </div>

      {loading ? <Loading /> : error ? <ErrorBox text={error} onRetry={reload} /> : (data?.businesses ?? []).length === 0 ? (
        <div className="card flat"><Empty icon="🏪" title="موردی نیست" /></div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {data!.businesses.map((b) => (
            <article key={b.id} className="card flat stack" style={{ gap: 10 }}>
              <div className="row wrap-r">
                <span className="cat-ico" aria-hidden>{b.category.icon}</span>
                <div className="grow">
                  <b>{b.name}</b> <span className={`badge ${TONE[b.status]}`}>{LABEL[b.status]}</span>
                  <div className="mute" style={{ fontSize: 13 }}>
                    {b.category.name}{b.city ? ` — ${b.city}` : ""} — مدیر: {b.owner.name || "بدون نام"} <span className="ltr num">{b.owner.phone}</span>
                  </div>
                  <div className="mute" style={{ fontSize: 13 }}>
                    شبا: {b.iban ? <span className="ltr num">{b.iban}</span> : <b style={{ color: "var(--bad)" }}>ثبت نشده</b>}
                    {b.iban_owner_name ? ` (${b.iban_owner_name})` : ""} — ثبت: {dateTimeFa(b.created_at)}
                  </div>
                  <div style={{ fontSize: 13 }}>کمیسیون: {b.commission_percent === null ? "پیش‌فرض سراسری" : `${toFaDigits(b.commission_percent)}٪ (اختصاصی)`}</div>
                </div>
              </div>
              <div className="row wrap-r">
                {b.status !== "approved" && <button className="btn sm" onClick={() => patch(b.id, { status: "approved" }, "کسب‌وکار فعال شد")}>تایید و فعال‌سازی</button>}
                {b.status === "approved" && <button className="btn sm danger" onClick={() => patch(b.id, { status: "suspended" }, "کسب‌وکار تعلیق شد")}>تعلیق</button>}
                <button className="btn sm ghost" onClick={() => { setCommission(b); setValue(b.commission_percent === null ? "" : String(b.commission_percent)); }}>کمیسیون اختصاصی</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {commission && (
        <Sheet title={`کمیسیون ${commission.name}`} onClose={() => setCommission(null)}>
          <div className="stack">
            <div className="field">
              <label htmlFor="cm">درصد کمیسیون از هر بیعانه</label>
              <input id="cm" className="input num" dir="ltr" inputMode="decimal" placeholder="خالی = پیش‌فرض سراسری" value={value} onChange={(e) => setValue(e.target.value)} />
              <span className="hint">بین ۰ تا ۵۰. فقط روی پرداخت‌های بعدی اثر دارد.</span>
            </div>
            <button
              className="btn"
              onClick={async () => {
                const v = value.trim() === "" ? null : Number(value.replace("٫", "."));
                if (v !== null && (!Number.isFinite(v) || v < 0 || v > 50)) return toast.error("عدد بین ۰ تا ۵۰ وارد کنید");
                await patch(commission.id, { commission_percent: v }, "کمیسیون ذخیره شد");
                setCommission(null);
              }}
            >
              ذخیره
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export default function AdminBusinesses() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
