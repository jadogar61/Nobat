import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { removeImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  const { data } = await db().from("portfolio_items").select("id, path").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!data) throw new HttpError(404, "عکس پیدا نشد");
  await db().from("portfolio_items").delete().eq("id", id);
  await removeImage(data.path);
  return { ok: true };
});
