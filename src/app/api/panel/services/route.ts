import { serviceSchema } from "@/lib/api-schemas";
import { handler, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { cleanAttributes } from "@/lib/schemas";
import { db } from "@/lib/supabase";
import type { Template } from "@/data/categories";

export const dynamic = "force-dynamic";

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
