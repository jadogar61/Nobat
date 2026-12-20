import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { data } = await db()
    .from("appointments")
    .select(
      "id, status, starts_at, ends_at, price, deposit_amount, extra, business:businesses(name, slug, phone, address, cancel_hours, refund_policy), service:services(name), staff:staff(name), payments(status, amount_toman, refund_amount)",
    )
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (!data) throw new HttpError(404, "نوبت پیدا نشد");
  const { payments, ...rest } = data as unknown as { payments?: unknown[] } & Record<string, unknown>;
  return { appointment: { ...rest, payment: payments?.[0] ?? null } };
});
