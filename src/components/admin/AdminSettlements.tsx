"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { formatToman } from "@/lib/format";
import { dateTimeFa } from "@/lib/jalali";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Sheet, Spinner } from "../ui";

type B = {
  business_id: string;
  name: string;
  iban: string | null;
  iban_owner_name: string | null;
  earned: number;
  settled: number;
  owed: number;
  upcoming: number;
  pendingRefund: number;
};
type H = { id: string; amount_toman: number; ref: string | null; note: string | null; paid_at: string };

function PaySheet({ b, onClose, onDone }: { b: B; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const hist = useFetch<{ history: H[] }>(`/api/admin/settlements?business=${b.business_id}`);
  const [amount, setAmount] = useState(String(Math.max(0, b.owed)));
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api("/api/admin/settlements", { method: "POST", json: { business_id: b.business_id, amount_toman: Number(amount), ref: ref || undefined } });
      toast.ok("واریز ثبت شد");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={`واریز به ${b.name}`} onClose={onClose}>
      <div className="stack">
        <div className="card flat">
          <div>صاحب حساب: <b>{b.iban_owner_name || "—"}</b></div>
          <div className="ltr num" style={{ wordBreak: "break-all" }}>{b.iban || "شبا ثبت نشده"}</div>
          {b.iban && (
            <button className="btn sm soft" style={{ marginTop: 8 }} onClick={() => navigator.clipboard?.writeText(b.iban!).then(() => toast.ok("شبا کپی شد"))}>
              کپی شبا
            </button>
          )}
        </div>
        <p className="hint">ابتدا مبلغ را از بانک واریز کنید، بعد اینجا ثبت کنید. بدهی فعلی: <b>{formatToman(b.owed)}</b></p>
        <div className="field">
          <label htmlFor="am">مبلغ واریزی (تومان)</label>
          <input id="am" className="input num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="field">
          <label htmlFor="rf">شماره‌ی پیگیری بانکی (اختیاری)</label>
          <input id="rf" className="input" value={ref} onChange={(e) => setRef(e.target.value)} />
        </div>
        <button className="btn" disabled={busy || !Number(amount) || Number(amount) > b.owed} onClick={save}>
          {busy ? <Spinner /> : "ثبت واریز انجام‌شد"}
        </button>
        {(hist.data?.history ?? []).length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <b>واریزهای قبلی</b>
            {hist.data!.history.map((h) => (
              <div key={h.id} className="row between" style={{ fontSize: 14 }}>
                <span>{dateTimeFa(h.paid_at)}{h.ref ? ` · ${h.ref}` : ""}</span>
                <b>{formatToman(h.amount_toman)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default function AdminSettlements() {
  const { data, error, loading, reload } = useFetch<{ balances: B[] }>("/api/admin/settlements");
  const [sel, setSel] = useState<B | null>(null);
  const rows = data?.balances ?? [];
  const total = rows.reduce((s, r) => s + Math.max(0, r.owed), 0);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <h1 style={{ fontSize: 32 }}>تسویه با کسب‌وکارها</h1>
      <p className="notice info">
        «قابل پرداخت» سهم نوبت‌های برگزارشده منهای واریزهای قبلی است. سهم نوبت‌های آینده بعد از زمان نوبت قابل پرداخت می‌شود. پول اشتراک، تبلیغ و پیامک کاملاً مال پلتفرم است و در این صفحه نمی‌آید.
      </p>
      <div className="card flat">مجموع قابل پرداخت الان: <b>{formatToman(total)}</b></div>

      {loading ? <Loading /> : error ? <ErrorBox text={error} onRetry={reload} /> : rows.length === 0 ? (
        <div className="card flat"><Empty icon="🧾" title="هنوز پرداختی ثبت نشده است" /></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>کسب‌وکار</th><th>قابل پرداخت</th><th>واریز شده</th><th>موعد نرسیده</th><th>در انتظار بازگشت</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.business_id}>
                  <td><b>{r.name}</b>{!r.iban && <div className="mute" style={{ fontSize: 12 }}>شبا ثبت نشده</div>}</td>
                  <td><b>{formatToman(Math.max(0, r.owed))}</b></td>
                  <td>{formatToman(r.settled)}</td>
                  <td>{formatToman(r.upcoming)}</td>
                  <td>{formatToman(r.pendingRefund)}</td>
                  <td><button className="btn sm" disabled={r.owed <= 0} onClick={() => setSel(r)}>واریز</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel && <PaySheet b={sel} onClose={() => setSel(null)} onDone={() => { setSel(null); reload(); }} />}
    </div>
  );
}
