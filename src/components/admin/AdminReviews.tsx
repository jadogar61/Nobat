"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading } from "../ui";

type R = { id: string; rating: number; comment: string | null; created_at: string; business: { name: string; slug: string } | null; user: { name: string | null; phone: string } | null };

export default function AdminReviews() {
  const { data, error, loading, reload } = useFetch<{ reviews: R[] }>("/api/admin/reviews");
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox text={error ?? "خطا"} onRetry={reload} />;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <h1 style={{ fontSize: 32 }}>نظرها</h1>
      {data.reviews.length === 0 && <Empty icon="💬" title="هنوز نظری ثبت نشده" text="نظرهای مشتریان اینجا دیده می‌شود و می‌توانید نظر نامناسب را حذف کنید." />}
      {data.reviews.map((r) => (
        <div key={r.id} className="card stack" style={{ gap: 6 }}>
          <div className="row between wrap-r">
            <b>{r.business?.name ?? "—"}</b>
            <span className="mute" style={{ fontSize: 13 }}>{r.user?.name || "کاربر"} · <span className="ltr num">{r.user?.phone}</span></span>
          </div>
          <div style={{ color: "var(--saffron, #f0a329)" }}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
          {r.comment && <p>{r.comment}</p>}
          <button
            className="btn sm danger"
            style={{ justifySelf: "start" }}
            disabled={busy === r.id}
            onClick={async () => {
              if (!confirm("این نظر حذف شود؟")) return;
              setBusy(r.id);
              try {
                await api(`/api/admin/reviews/${r.id}`, { method: "DELETE" });
                toast.ok("نظر حذف شد");
                reload();
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setBusy(null);
              }
            }}
          >
            حذف نظر
          </button>
        </div>
      ))}
    </div>
  );
}
