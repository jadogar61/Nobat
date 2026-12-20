import { z } from "zod";
import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { cancelAppointment } from "@/lib/booking";
import { db } from "@/lib/supabase";

export const PATCH = handler(async (req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  const { status } = z.object({ status: z.enum(["completed", "no_show", "cancelled"]) }).parse(await readJson(req));

  const { data: a } = await db().from("appointments").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!a) throw new HttpError(404, "نوبت پیدا نشد");

  if (status === "cancelled") {
    if (!["confirmed", "pending_payment"].includes(a.status)) throw new HttpError(400, "این نوبت قابل لغو نیست");
    return cancelAppointment({ ...a, business }, "owner"); // لغو از سمت مجموعه = بازگشت کامل بیعانه
  }
  if (a.status !== "confirmed") throw new HttpError(400, "فقط نوبت‌های تایید‌شده را می‌توان نهایی کرد");
  if (new Date(a.starts_at).getTime() > Date.now() + 60 * 60_000) throw new HttpError(400, "هنوز زمان این نوبت نرسیده است");
  await db().from("appointments").update({ status }).eq("id", id);
  return { ok: true };
});
