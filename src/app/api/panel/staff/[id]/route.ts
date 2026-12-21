import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { assertOwned, requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";
import { setStaffServices, staffSchema } from "@/lib/api-schemas";

async function ensureAnotherActive(businessId: string, staffId: string) {
  const { count } = await db()
    .from("staff")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("is_active", true)
    .neq("id", staffId);
  if ((count ?? 0) < 1) throw new HttpError(400, "حداقل یک مورد فعال باید باقی بماند");
}

export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  await assertOwned("staff", id, business.id);
  const { serviceIds, ...body } = staffSchema.partial().parse(await readJson(req));
  if (body.is_active === false) await ensureAnotherActive(business.id, id);
  if (Object.keys(body).length) {
    const { error } = await db().from("staff").update(body).eq("id", id);
    if (error) throw error;
  }
  if (serviceIds) await setStaffServices(business.id, id, serviceIds);
  return { ok: true };
});

export const DELETE = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  await assertOwned("staff", id, business.id);
  await ensureAnotherActive(business.id, id);
  await db().from("staff").update({ is_active: false }).eq("id", id);
  return { ok: true };
});
