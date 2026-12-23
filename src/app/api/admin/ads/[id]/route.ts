import { z } from "zod";
import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { pathFromUrl, removeImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

// توقف یا ازسرگیری نمایش تبلیغ
export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { status } = z.object({ status: z.enum(["active", "rejected"]) }).parse(await readJson(req));
  const { error } = await db().from("ads").update({ status }).eq("id", id);
  if (error) throw error;
  return { ok: true };
});

export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { data } = await db().from("ads").select("image_url").eq("id", id).maybeSingle();
  if (!data) throw new HttpError(404, "تبلیغ پیدا نشد");
  await db().from("ads").delete().eq("id", id);
  await removeImage(pathFromUrl(data.image_url));
  return { ok: true };
});
