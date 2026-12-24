"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { useFetch } from "../hooks";
import { useToast } from "../Providers";
import { Spinner } from "../ui";

type Data = { cover_url: string | null; logo_url: string | null; photos: { url: string }[] };
type Kind = "cover" | "logo" | "photo";

/** عکس را قبل از آپلود کوچک می‌کند تا روی اینترنت گوشی سریع باشد */
async function shrink(file: File, max: number): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (blob) return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } catch {}
  return file;
}

/* eslint-disable @next/next/no-img-element */
export default function PanelPlace() {
  const { data, reload } = useFetch<Data>("/api/panel/photos");
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const kindRef = useRef<Kind>("photo");
  const [busy, setBusy] = useState(false);

  function pick(kind: Kind) {
    kindRef.current = kind;
    input.current?.click();
  }

  async function upload(f: File) {
    setBusy(true);
    try {
      const kind = kindRef.current;
      const small = await shrink(f, kind === "logo" ? 512 : 1280);
      const fd = new FormData();
      fd.set("file", small);
      fd.set("kind", kind);
      const res = await fetch("/api/panel/photos", { method: "POST", body: fd, credentials: "same-origin" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j as { error?: string }).error ?? "آپلود ناموفق بود");
      toast.ok("عکس ذخیره شد");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(kind: Kind, url?: string) {
    if (!confirm("این عکس حذف شود؟")) return;
    try {
      await api(`/api/panel/photos?kind=${kind}${url ? `&url=${encodeURIComponent(url)}` : ""}`, { method: "DELETE" });
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />

      <div className="row wrap-r" style={{ gap: 16, alignItems: "flex-start" }}>
        <div className="stack" style={{ gap: 6 }}>
          <b>لوگو</b>
          {data?.logo_url ? <img src={data.logo_url} alt="لوگو" style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 16 }} /> : <span className="hint">بدون لوگو</span>}
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn sm soft" disabled={busy} onClick={() => pick("logo")}>{busy && kindRef.current === "logo" ? <Spinner /> : "انتخاب لوگو"}</button>
            {data?.logo_url && <button type="button" className="btn sm danger" onClick={() => remove("logo")}>حذف</button>}
          </div>
        </div>
        <div className="stack grow" style={{ gap: 6, minWidth: 200 }}>
          <b>عکس کاور (بالای صفحه‌ی شما)</b>
          {data?.cover_url ? <img src={data.cover_url} alt="کاور" style={{ width: "100%", maxHeight: 150, objectFit: "cover", borderRadius: 12 }} /> : <span className="hint">بدون کاور</span>}
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn sm soft" disabled={busy} onClick={() => pick("cover")}>{busy && kindRef.current === "cover" ? <Spinner /> : "انتخاب کاور"}</button>
            {data?.cover_url && <button type="button" className="btn sm danger" onClick={() => remove("cover")}>حذف</button>}
          </div>
        </div>
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <b>عکس‌های محیط کار (تا ۸ عکس)</b>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))" }}>
          {(data?.photos ?? []).map((p) => (
            <div key={p.url} style={{ position: "relative" }}>
              <img src={p.url} alt="محیط کار" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 10 }} />
              <button type="button" className="btn sm danger" style={{ position: "absolute", top: 4, insetInlineEnd: 4, padding: "2px 8px" }} aria-label="حذف عکس" onClick={() => remove("photo", p.url)}>✕</button>
            </div>
          ))}
        </div>
        <button type="button" className="btn soft" style={{ justifySelf: "start" }} disabled={busy || (data?.photos.length ?? 0) >= 8} onClick={() => pick("photo")}>
          {busy && kindRef.current === "photo" ? <Spinner /> : "افزودن عکس محیط"}
        </button>
      </div>
    </div>
  );
}
