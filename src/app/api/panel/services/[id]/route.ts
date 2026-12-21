import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { assertOwned, requireOwner } from "@/lib/guards";
import { cleanAttributes } from "@/lib/schemas";
import { db } from "@/lib/supabase";
import type { Template } from "@/data/categories";
import { serviceSchema } from "@/lib/api-schemas";

export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  await assertOwned("services", id, business.id);
  const body = serviceSchema.partial().parse(await readJson(req));
  const update: Record<string, unknown> = { ...body };
  if (body.attributes) update.attributes = cleanAttributes(business.category.template as Template, body.attributes);
  if (body.deposit_type === null) update.deposit_value = 0;
  if (body.deposit_type === "percent" && (body.deposit_value ?? 0) > 100) throw new HttpError(400, "درصد بیعانه نمی‌تواند بیشتر از ۱۰۰ باشد");
  const { error } = await db().from("services").update(update).eq("id", id);
  if (error) throw error;
  return { ok: true };
});

// حذف نرم: نوبت‌های قبلی سالم می‌مانند
export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  await assertOwned("services", id, business.id);
  await db().from("services").update({ is_active: false }).eq("id", id);
  return { ok: true };
});
