import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { categorySchema } from "@/lib/api-schemas";

export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const body = categorySchema.partial().parse(await readJson(req));
  const { error } = await db().from("categories").update(body).eq("id", id);
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "این نشانی کوتاه قبلاً استفاده شده است");
    throw error;
  }
  return { ok: true };
});

// دسته‌ی دارای کسب‌وکار حذف نمی‌شود؛ فقط غیرفعال می‌شود
export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).eq("category_id", id);
  if ((count ?? 0) > 0) {
    await db().from("categories").update({ is_active: false }).eq("id", id);
    return { ok: true, deactivated: true };
  }
  await db().from("categories").delete().eq("id", id);
  return { ok: true };
});
