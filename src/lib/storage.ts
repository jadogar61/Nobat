// ذخیره‌ی عکس نمونه‌کار و تبلیغ در Supabase Storage (باکت عمومی «media»)
import { randomUUID } from "node:crypto";
import { db } from "./supabase";
import { HttpError } from "./http";

const BUCKET = "media";
const MAX_BYTES = 3 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadImage(file: File, folder: string): Promise<{ url: string; path: string }> {
  const ext = TYPES[file.type];
  if (!ext) throw new HttpError(400, "فقط عکس JPG، PNG یا WebP قابل قبول است");
  if (file.size > MAX_BYTES) throw new HttpError(400, "حجم عکس حداکثر ۳ مگابایت باشد");
  const path = `${folder}/${randomUUID()}.${ext}`;
  const { error } = await db().storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) {
    console.error("[storage]", error);
    throw new HttpError(500, "ذخیره‌ی عکس ناموفق بود");
  }
  return { url: db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl, path };
}

export async function removeImage(path: string | null | undefined) {
  if (!path) return;
  await db().storage.from(BUCKET).remove([path]).catch(() => null);
}

/** مسیر فایل داخل باکت را از آدرس عمومی بیرون می‌کشد (برای حذف) */
export function pathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const i = url.indexOf(`/${BUCKET}/`);
  return i >= 0 ? decodeURIComponent(url.slice(i + BUCKET.length + 2).split("?")[0]) : null;
}
