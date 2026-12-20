import { z } from "zod";
import { handler, readJson, type Ctx } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

const schema = z
  .object({
    status: z.enum(["pending", "approved", "suspended"]),
    commission_percent: z.number().min(0, "کمیسیون منفی نباشد").max(50, "حداکثر کمیسیون ۵۰٪ است").nullable(),
  })
  .partial();

export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const body = schema.parse(await readJson(req));
  const { error } = await db().from("businesses").update(body).eq("id", id);
  if (error) throw error;
  return { ok: true };
});
