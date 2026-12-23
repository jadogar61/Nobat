"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { toFaDigits } from "@/lib/format";
import { useFetch } from "./hooks";
import { useToast } from "./Providers";
import { Spinner } from "./ui";

type Data = {
  avg: number;
  count: number;
  reviews: { id: string; rating: number; comment: string | null; created_at: string; name: string }[];
  loggedIn: boolean;
  canReview: boolean;
};

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);
const day = (iso: string) => new Date(iso).toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });

export function Reviews({ slug }: { slug: string }) {
  const { data, loading, reload } = useFetch<Data>(`/api/businesses/${slug}/reviews`);
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading || !data) return null;

  return (
    <section style={{ marginTop: 28 }} aria-label="نظرات مشتریان">
      <h2 style={{ fontSize: 24 }}>نظرات مشتریان</h2>
      {data.count > 0 ? (
        <p className="mute" style={{ marginTop: 4 }}>
          <span style={{ color: "var(--saffron, #f0a329)" }} aria-hidden>★</span> <b className="num">{Number(data.avg).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}</b> از ۵ · {toFaDigits(data.count)} نظر
        </p>
      ) : (
        <p className="mute" style={{ marginTop: 4 }}>هنوز نظری ثبت نشده است.</p>
      )}

      {data.canReview && (
        <form
          className="card stack"
          style={{ marginTop: 12, maxWidth: 520 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api(`/api/businesses/${slug}/reviews`, { method: "POST", json: { rating, comment: comment || undefined } });
              toast.ok("نظر شما ثبت شد");
              setRating(0);
              setComment("");
              reload();
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <b>نوبت شما انجام شده؛ نظرتان را بنویسید</b>
          <div className="row" role="radiogroup" aria-label="امتیاز" style={{ gap: 4 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ستاره`} className="btn sm ghost" style={{ fontSize: 24, padding: "2px 6px", color: n <= rating ? "var(--saffron, #f0a329)" : undefined }} onClick={() => setRating(n)}>
                {n <= rating ? "★" : "☆"}
              </button>
            ))}
          </div>
          <textarea className="input" rows={3} maxLength={1000} placeholder="تجربه‌ی شما (اختیاری)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button className="btn" style={{ justifySelf: "start" }} disabled={busy || rating < 1}>
            {busy ? <Spinner /> : "ثبت نظر"}
          </button>
        </form>
      )}
      {!data.loggedIn && data.count > 0 && (
        <p className="mute" style={{ marginTop: 8, fontSize: 13 }}>
          برای ثبت نظر، <Link href={`/login?next=/b/${slug}`} style={{ color: "var(--brand-ink)", fontWeight: 600 }}>وارد شوید</Link>. فقط مشتریانی که نوبتشان انجام شده نظر می‌دهند.
        </p>
      )}

      <div className="stack" style={{ marginTop: 12, gap: 10, maxWidth: 640 }}>
        {data.reviews.map((r) => (
          <div key={r.id} className="card" style={{ padding: 14 }}>
            <div className="row between">
              <b>{r.name}</b>
              <span className="mute" style={{ fontSize: 12.5 }}>{day(r.created_at)}</span>
            </div>
            <div style={{ color: "var(--saffron, #f0a329)", letterSpacing: 2 }} aria-label={`${r.rating} از ۵`}>{stars(r.rating)}</div>
            {r.comment && <p style={{ marginTop: 6 }}>{r.comment}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
