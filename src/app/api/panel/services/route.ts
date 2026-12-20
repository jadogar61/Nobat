import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { cleanAttributes } from "@/lib/schemas";
import { db } from "@/lib/supabase";
import type { Template } from "@/data/categories";

export const dynamic = "force-dynamic";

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

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const { data } = await db().from("services").select("*").eq("business_id", business.id).order("sort").order("created_at");
  return { services: data ?? [] };
});

export const POST = handler(async (req) => {
  const { business } = await requireOwner();
  const body = serviceSchema.parse(await readJson(req));
  const tpl = business.category.template as Template;
  const { data, error } = await db()
    .from("services")
    .insert({
      business_id: business.id,
      name: body.name,
      description: body.description || null,
      duration_min: body.duration_min,
      price: body.price,
      deposit_type: body.deposit_type ?? null,
      deposit_value: body.deposit_value ?? 0,
      attributes: cleanAttributes(tpl, body.attributes),
      is_active: body.is_active ?? true,
      sort: body.sort ?? 0,
    })
    .select("*")
    .single();
  if (error) throw error;
  return { service: data };
});
