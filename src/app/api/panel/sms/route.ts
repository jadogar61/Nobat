import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { getSmsUnitPrice, packsFor, startSmsPayment } from "@/lib/sms-credit";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const unit = await getSmsUnitPrice();
  return { unitPrice: unit, credits: Number(business.sms_credits ?? 0), packs: packsFor(unit) };
});

export const POST = handler(async (req) => {
  const { user, business } = await requireOwner();
  const { count } = z.object({ count: z.number().int().min(1).max(100000) }).parse(await readJson(req));
  return startSmsPayment(business, count, user.phone);
});
