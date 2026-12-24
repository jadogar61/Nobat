import { z } from "zod";
import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { availableSlots, rescheduleAppointment } from "@/lib/booking";
import { db } from "@/lib/supabase";
import type { Template } from "@/data/categories";

export const dynamic = "force-dynamic";

async function load(id: string, businessId: string) {
  const { data: a } = await db().from("appointments").select("*").eq("id", id).eq("business_id", businessId).maybeSingle();
  if (!a) throw new HttpError(404, "نوبت پیدا نشد");
  if (a.status !== "confirmed") throw new HttpError(400, "فقط نوبت‌های تایید‌شده قابل جابه‌جایی‌اند");
  if (new Date(a.starts_at).getTime() < Date.now()) throw new HttpError(400, "زمان این نوبت گذشته است");
  return a;
}

/** ساعت‌های خالی برای جابه‌جایی: GET ?date=YYYY-MM-DD */
export const GET = handler(async (req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  const a = await load(id, business.id);
  const date = req.nextUrl.searchParams.get("date") ?? "";
  const { data: service } = await db().from("services").select("*").eq("id", a.service_id).maybeSingle();
  if (!service) throw new HttpError(404, "خدمت پیدا نشد");
  const slots = await availableSlots({
    business,
    service,
    template: business.category.template as Template,
    staffId: a.staff_id,
    date,
    excludeId: a.id,
  });
  return { slots: slots.map((s) => s.time), maxDaysAhead: (business.category.template as Template).maxDaysAhead };
});

export const POST = handler(async (req, ctx: Ctx<{ id: string }>) => {
  const { business } = await requireOwner();
  const { id } = await ctx.params;
  const body = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/) }).parse(await readJson(req));
  const a = await load(id, business.id);
  await rescheduleAppointment({ ...a, business }, body.date, body.time);
  return { ok: true };
});
