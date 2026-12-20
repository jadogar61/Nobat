import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { templateSchema } from "@/lib/schemas";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/, "نشانی کوتاه فقط حروف کوچک انگلیسی، عدد و - باشد"),
  name: z.string().trim().min(2, "نام دسته را وارد کنید").max(60),
  icon: z.string().trim().min(1).max(8),
  hue: z.number().int().min(0).max(360),
  group_name: z.string().trim().min(1).max(40),
  sort: z.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
  template: templateSchema,
});

export const GET = handler(async () => {
  await requireRole("admin");
  const [{ data: cats }, { data: biz }] = await Promise.all([
    db().from("categories").select("*").order("sort"),
    db().from("businesses").select("category_id"),
  ]);
  const counts = new Map<string, number>();
  for (const b of biz ?? []) counts.set(b.category_id, (counts.get(b.category_id) ?? 0) + 1);
  return { categories: (cats ?? []).map((c) => ({ ...c, count: counts.get(c.id) ?? 0 })) };
});

export const POST = handler(async (req) => {
  await requireRole("admin");
  const body = categorySchema.parse(await readJson(req));
  const { data, error } = await db().from("categories").insert(body).select("*").single();
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "این نشانی کوتاه قبلاً استفاده شده است");
    throw error;
  }
  return { category: data };
});
