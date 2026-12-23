import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { recomputeRating } from "@/lib/reviews";

export const dynamic = "force-dynamic";

// حذف نظر نامناسب توسط مدیر؛ امتیاز مجموعه دوباره حساب می‌شود
export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { data } = await db().from("reviews").select("business_id").eq("id", id).maybeSingle();
  if (!data) throw new HttpError(404, "نظر پیدا نشد");
  await db().from("reviews").delete().eq("id", id);
  await recomputeRating(data.business_id);
  return { ok: true };
});
