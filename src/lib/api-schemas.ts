import { z } from "zod";
import { HttpError } from "@/lib/http";
import { templateSchema } from "@/lib/schemas";
import { db } from "@/lib/supabase";

// طرح‌ها و کمک‌تابع‌های مشترک API (فایل route در Next فقط اجازه‌ی خروجی‌های متد HTTP دارد)

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/, "نشانی کوتاه فقط حروف کوچک انگلیسی، عدد و - باشد"),
  name: z.string().trim().min(2, "نام دسته را وارد کنید").max(60),
  icon: z.string().trim().min(1).max(8),
  hue: z.number().int().min(0).max(360),
  group_name: z.string().trim().min(1).max(40),
  sort: z.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
  portfolio: z.boolean().optional(),
  template: templateSchema,
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "نام خدمت را وارد کنید").max(80),
  description: z.string().trim().max(500).nullish(),
  duration_min: z.number().int().min(5, "حداقل ۵ دقیقه").max(720),
  price: z.number().int().min(0).max(1_000_000_000),
  deposit_type: z.enum(["none", "fixed", "percent"]).nullish(),
  deposit_value: z.number().int().min(0).max(1_000_000_000).optional(),
  attributes: z.record(z.unknown()).optional(),
  is_active: z.boolean().optional(),
  sort: z.number().int().optional(),
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, "نام را وارد کنید").max(60),
  title: z.string().trim().max(60).nullish(),
  is_active: z.boolean().optional(),
  serviceIds: z.array(z.string().uuid()).max(100).optional(),
});

export async function setStaffServices(businessId: string, staffId: string, serviceIds: string[]) {
  const { data: valid } = await db().from("services").select("id").eq("business_id", businessId).in("id", serviceIds.length ? serviceIds : ["00000000-0000-0000-0000-000000000000"]);
  await db().from("staff_services").delete().eq("staff_id", staffId);
  const rows = (valid ?? []).map((s) => ({ staff_id: staffId, service_id: s.id }));
  if (rows.length) {
    const { error } = await db().from("staff_services").insert(rows);
    if (error) throw new HttpError(500, "ذخیره‌ی خدمات پرسنل ناموفق بود");
  }
}
