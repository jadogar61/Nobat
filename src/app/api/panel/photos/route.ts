import { z } from "zod";
import { handler, HttpError } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { pathFromUrl, removeImage, uploadImage } from "@/lib/storage";

export const dynamic = "force-dynamic";
const MAX_PHOTOS = 8;

type Photo = { url: string };

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const b = business as unknown as { cover_url: string | null; logo_url: string | null; photos: Photo[] | null };
  return { cover_url: b.cover_url, logo_url: b.logo_url, photos: b.photos ?? [] };
});

export const POST = handler(async (req) => {
  const { business } = await requireOwner();
  const b = business as unknown as { cover_url: string | null; logo_url: string | null; photos: Photo[] | null };
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = z.enum(["cover", "logo", "photo"]).parse(form?.get("kind"));
  if (!(file instanceof File)) throw new HttpError(400, "عکسی انتخاب نشده است");

  const photos = b.photos ?? [];
  if (kind === "photo" && photos.length >= MAX_PHOTOS) throw new HttpError(400, `حداکثر ${MAX_PHOTOS} عکس محیط می‌توانید داشته باشید`);

  const up = await uploadImage(file, `place/${business.id}`);
  if (kind === "cover") {
    await removeImage(pathFromUrl(b.cover_url));
    await db().from("businesses").update({ cover_url: up.url }).eq("id", business.id);
  } else if (kind === "logo") {
    await removeImage(pathFromUrl(b.logo_url));
    await db().from("businesses").update({ logo_url: up.url }).eq("id", business.id);
  } else {
    await db().from("businesses").update({ photos: [...photos, { url: up.url }] }).eq("id", business.id);
  }
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const { business } = await requireOwner();
  const b = business as unknown as { cover_url: string | null; logo_url: string | null; photos: Photo[] | null };
  const u = new URL(req.url);
  const kind = z.enum(["cover", "logo", "photo"]).parse(u.searchParams.get("kind"));
  if (kind === "cover") {
    await removeImage(pathFromUrl(b.cover_url));
    await db().from("businesses").update({ cover_url: null }).eq("id", business.id);
  } else if (kind === "logo") {
    await removeImage(pathFromUrl(b.logo_url));
    await db().from("businesses").update({ logo_url: null }).eq("id", business.id);
  } else {
    const url = u.searchParams.get("url") ?? "";
    const photos = b.photos ?? [];
    if (!photos.some((p) => p.url === url)) throw new HttpError(404, "عکس پیدا نشد");
    await removeImage(pathFromUrl(url));
    await db().from("businesses").update({ photos: photos.filter((p) => p.url !== url) }).eq("id", business.id);
  }
  return { ok: true };
});
