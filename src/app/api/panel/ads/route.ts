import { z } from "zod";
import { handler, HttpError } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { getAdPlans, startAdPayment } from "@/lib/ads";
import { removeImage, pathFromUrl, uploadImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const { data } = await db()
    .from("ads")
    .select("id, title, text, image_url, status, starts_at, ends_at, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const plans = (await getAdPlans()).filter((p) => p.price > 0);
  return { plans, ads: data ?? [] };
});

const schema = z.object({
  title: z.string().trim().min(2, "عنوان را بنویسید").max(80, "عنوان حداکثر ۸۰ حرف باشد"),
  text: z.string().trim().max(200, "متن حداکثر ۲۰۰ حرف باشد").optional(),
  days: z.coerce.number().int().refine((d) => [7, 14, 30].includes(d), "مدت تبلیغ معتبر نیست"),
});

// ساخت تبلیغ و رفتن به درگاه؛ بعد از پرداخت موفق تبلیغ خودکار فعال می‌شود
export const POST = handler(async (req) => {
  const { user, business } = await requireOwner();
  const form = await req.formData().catch(() => null);
  if (!form) throw new HttpError(400, "درخواست معتبر نیست");
  const body = schema.parse({ title: form.get("title"), text: String(form.get("text") ?? "") || undefined, days: form.get("days") });

  const { count } = await db().from("ads").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "pending");
  if ((count ?? 0) >= 5) throw new HttpError(400, "چند تبلیغ پرداخت‌نشده دارید؛ اول آن‌ها را پرداخت یا حذف کنید");

  const file = form.get("file");
  let image: { url: string; path: string } | null = null;
  if (file instanceof File && file.size > 0) image = await uploadImage(file, `ads/${business.id}`);

  const { data: ad, error } = await db()
    .from("ads")
    .insert({ business_id: business.id, title: body.title, text: body.text ?? null, image_url: image?.url ?? null, city: business.city ?? null, created_by: user.id })
    .select("id")
    .single();
  if (error) {
    await removeImage(image?.path);
    throw error;
  }
  try {
    return await startAdPayment(business, ad.id, body.days, user.phone);
  } catch (e) {
    await db().from("ads").delete().eq("id", ad.id);
    await removeImage(pathFromUrl(image?.url));
    throw e;
  }
});
