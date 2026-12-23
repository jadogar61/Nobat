import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { getSubSettings, isActive, startSubscriptionPayment } from "@/lib/subscription";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const s = await getSubSettings();
  return {
    required: s.required,
    plans: s.plans.filter((p) => p.price > 0),
    endsAt: (business.subscription_ends_at as string | null) ?? null,
    active: isActive(business.subscription_ends_at),
    status: business.status as string,
  };
});

export const POST = handler(async (req) => {
  const { user, business } = await requireOwner();
  const { months } = z.object({ months: z.number().int().min(1).max(12) }).parse(await readJson(req));
  return startSubscriptionPayment(business, months, user.phone);
});
