import { z } from "zod";
import { handler, HttpError } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { uploadImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const { data } = await db()
    .from("ads")
    .select("id, title, text, image_url, link_url, city, status, starts_at, ends_at, created_at, business:businesses(name)")
    .order("created_at", { ascending: false })
    .limit(100);
  return { ads: data ?? [] };
});

const schema = z.object({
  title: z.string().trim().min(2, "عنوان را بنویسید").max(80),
  text: z.string().trim().max(200).optional(),
  link_url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), "آدرس لینک باید با http یا / شروع شود")
    .optional(),
  city: z.string().trim().max(60).optional(),
  days: z.coerce.number().int().min(1, "مدت را بنویسید").max(365),
});

// تبلیغ ثبت‌شده توسط مدیر: رایگان و بلافاصله فعال
export const POST = handler(async (req) => {
  const user = await requireRole("admin");
  const form = await req.formData().catch(() => null);
  if (!form) throw new HttpError(400, "درخواست معتبر نیست");
  const s = (k: string) => String(form.get(k) ?? "");
  const body = schema.parse({ title: s("title"), text: s("text") || undefined, link_url: s("link_url") || undefined, city: s("city") || undefined, days: s("days") });
  if (!body.link_url) throw new HttpError(400, "لینک مقصد تبلیغ را بنویسید (مثلاً /b/نام-مجموعه یا آدرس سایت)");

  const file = form.get("file");
  const image = file instanceof File && file.size > 0 ? await uploadImage(file, "ads/admin") : null;
  const now = new Date();
  const { error } = await db().from("ads").insert({
    title: body.title,
    text: body.text ?? null,
    image_url: image?.url ?? null,
    link_url: body.link_url,
    city: body.city ?? null,
    status: "active",
    starts_at: now.toISOString(),
    ends_at: new Date(now.getTime() + body.days * 86_400_000).toISOString(),
    created_by: user.id,
  });
  if (error) throw error;
  return { ok: true };
});
