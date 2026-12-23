import { handler, HttpError } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { uploadImage } from "@/lib/storage";

export const dynamic = "force-dynamic";
const MAX_ITEMS = 30;

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const { data } = await db()
    .from("portfolio_items")
    .select("id, image_url, caption")
    .eq("business_id", business.id)
    .order("sort")
    .order("created_at", { ascending: false });
  return { enabled: !!business.category.portfolio, items: data ?? [] };
});

export const POST = handler(async (req) => {
  const { business } = await requireOwner();
  if (!business.category.portfolio) throw new HttpError(403, "آلبوم نمونه‌کار برای این شغل فعال نیست");
  const { count } = await db().from("portfolio_items").select("id", { count: "exact", head: true }).eq("business_id", business.id);
  if ((count ?? 0) >= MAX_ITEMS) throw new HttpError(400, `حداکثر ${MAX_ITEMS} عکس می‌توانید داشته باشید`);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "عکسی انتخاب نشده است");
  const caption = String(form?.get("caption") ?? "").trim().slice(0, 200);

  const up = await uploadImage(file, `portfolio/${business.id}`);
  const { data, error } = await db()
    .from("portfolio_items")
    .insert({ business_id: business.id, image_url: up.url, path: up.path, caption: caption || null })
    .select("id, image_url, caption")
    .single();
  if (error) throw error;
  return { item: data };
});
