import { handler, type Ctx } from "@/lib/http";
import { assertOwned, requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";

export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  await assertOwned("time_off", id, business.id);
  await db().from("time_off").delete().eq("id", id);
  return { ok: true };
});
