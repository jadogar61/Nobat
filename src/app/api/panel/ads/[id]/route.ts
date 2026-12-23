import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { pathFromUrl, removeImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  const { data } = await db().from("ads").select("id, image_url").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!data) throw new HttpError(404, "تبلیغ پیدا نشد");
  await db().from("ads").delete().eq("id", id);
  await removeImage(pathFromUrl(data.image_url));
  return { ok: true };
});
