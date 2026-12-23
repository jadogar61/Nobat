"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Empty, ErrorBox, Loading, Spinner } from "../ui";

type Item = { id: string; image_url: string; caption: string | null };

/** عکس را قبل از آپلود کوچک می‌کند (حداکثر ۱۲۸۰ پیکسل) تا آپلود روی اینترنت گوشی سریع باشد */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (blob) return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } catch {}
  return file;
}

export default function PanelPortfolio() {
  const { data, error, loading, reload } = useFetch<{ enabled: boolean; items: Item[] }>("/api/panel/portfolio");
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox text={error ?? "خطا"} onRetry={reload} />;
  if (!data.enabled) return <Empty icon="🖼️" title="آلبوم برای شغل شما فعال نیست" text="مدیریت برای بعضی شغل‌ها آلبوم نمونه‌کار را فعال می‌کند." />;

  async function upload(f: File) {
    setBusy(true);
    try {
      const small = await shrink(f);
      const fd = new FormData();
      fd.set("file", small);
      fd.set("caption", caption);
      const res = await fetch("/api/panel/portfolio", { method: "POST", body: fd, credentials: "same-origin" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error ?? "آپلود ناموفق بود");
      toast.ok("عکس اضافه شد");
      setCaption("");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="stack" style={{ gap: 18, maxWidth: 760 }}>
      <h1 style={{ fontSize: 32 }}>آلبوم نمونه‌کار</h1>
      <div className="card stack">
        <div className="field">
          <label htmlFor="cap">توضیح کوتاه عکس (اختیاری)</label>
          <input id="cap" className="input" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <button className="btn" style={{ justifySelf: "start" }} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Spinner /> : "انتخاب و افزودن عکس"}
        </button>
      </div>

      {data.items.length === 0 ? (
        <Empty icon="🖼️" title="هنوز عکسی اضافه نکرده‌اید" text="نمونه‌کارهای خوب، مشتری را مطمئن‌تر می‌کند." />
      ) : (
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {data.items.map((it) => (
            <figure key={it.id} className="card" style={{ margin: 0, padding: 8 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.image_url} alt={it.caption ?? "نمونه‌کار"} loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8 }} />
              {it.caption && <figcaption className="mute" style={{ fontSize: 12.5, marginTop: 4 }}>{it.caption}</figcaption>}
              <button
                className="btn sm danger"
                style={{ marginTop: 6 }}
                onClick={async () => {
                  if (!confirm("این عکس حذف شود؟")) return;
                  try {
                    await api(`/api/panel/portfolio/${it.id}`, { method: "DELETE" });
                    reload();
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                حذف
              </button>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
