import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { cancelAppointment } from "@/lib/booking";
import { db } from "@/lib/supabase";

export const POST = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { data: a } = await db()
    .from("appointments")
    .select("*, business:businesses(cancel_hours, refund_policy)")
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (!a) throw new HttpError(404, "نوبت پیدا نشد");
  if (!["confirmed", "pending_payment"].includes(a.status)) throw new HttpError(400, "این نوبت قابل لغو نیست");
  if (new Date(a.starts_at).getTime() < Date.now()) throw new HttpError(400, "زمان این نوبت گذشته است");
  return cancelAppointment(a, "customer");
});
