import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { getSubSettings } from "@/lib/subscription";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const { data } = await db().from("settings").select("value").eq("key", "commission_percent").maybeSingle();
  const sub = await getSubSettings();
  return {
    commission_percent: Number(data?.value ?? process.env.DEFAULT_COMMISSION_PERCENT ?? 5),
    subscription_required: sub.required,
    prices: Object.fromEntries(sub.plans.map((p) => [String(p.months), p.price])),
  };
});

const price = z.number().int().min(0).max(1_000_000_000);

export const PUT = handler(async (req) => {
  await requireRole("admin");
  const body = z
    .object({
      commission_percent: z.number().min(0).max(50, "حداکثر کمیسیون ۵۰٪ است").optional(),
      subscription_required: z.boolean().optional(),
      prices: z.object({ "1": price, "3": price, "6": price, "12": price }).optional(),
    })
    .parse(await readJson(req));
  if (body.commission_percent !== undefined) {
    await db().from("settings").upsert({ key: "commission_percent", value: body.commission_percent });
  }
  if (body.subscription_required !== undefined) {
    await db().from("settings").upsert({ key: "subscription_required", value: body.subscription_required });
  }
  if (body.prices) {
    await db().from("settings").upsert({ key: "subscription_plans", value: body.prices });
  }
  return { ok: true };
});
