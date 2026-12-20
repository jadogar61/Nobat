import { handler, HttpError, type Ctx } from "@/lib/http";
import { availableSlots, loadBookable } from "@/lib/booking";

export const dynamic = "force-dynamic";

export const GET = handler(async (req, ctx: Ctx<{ slug: string }>) => {
  const { slug } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const serviceId = sp.get("serviceId");
  const date = sp.get("date");
  if (!serviceId || !date) throw new HttpError(400, "خدمت و تاریخ را مشخص کنید");
  const { business, service, template } = await loadBookable(slug, serviceId);
  const slots = await availableSlots({ business, service, template, staffId: sp.get("staffId") ?? "any", date });
  return { slots: slots.map((s) => ({ time: s.time, count: s.staffIds.length })) };
});
