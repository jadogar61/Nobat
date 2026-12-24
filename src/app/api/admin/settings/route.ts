import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { getSubSettings } from "@/lib/subscription";
import { getPublicConfig, resetConfigCache } from "@/lib/config";
import { getAdPlans } from "@/lib/ads";
import { getSmsUnitPrice } from "@/lib/sms-credit";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const { data } = await db().from("settings").select("value").eq("key", "commission_percent").maybeSingle();
  const sub = await getSubSettings();
  resetConfigCache();
  const cfg = await getPublicConfig();
  return {
    app_name: cfg.name,
    support_phone: cfg.supportPhone,
    cities: cfg.cities,
    commission_percent: Number(data?.value ?? process.env.DEFAULT_COMMISSION_PERCENT ?? 5),
    subscription_required: sub.required,
    sms_unit_price: await getSmsUnitPrice(),
    ad_prices: Object.fromEntries((await getAdPlans()).map((p) => [String(p.days), p.price])),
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
      ad_prices: z.object({ "7": price, "14": price, "30": price }).optional(),
      sms_unit_price: price.optional(),
      app_name: z.string().trim().min(2, "نام برنامه کوتاه است").max(30).optional(),
      support_phone: z.string().trim().max(20).regex(/^[0-9+\-\s]*$/, "شماره‌ی پشتیبانی معتبر نیست").optional(),
      cities: z.array(z.string().trim().min(2).max(40)).max(300).optional(),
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
  if (body.ad_prices) await db().from("settings").upsert({ key: "ad_prices", value: body.ad_prices });
  if (body.sms_unit_price !== undefined) await db().from("settings").upsert({ key: "sms_unit_price", value: body.sms_unit_price });
  if (body.app_name !== undefined) await db().from("settings").upsert({ key: "app_name", value: body.app_name });
  if (body.support_phone !== undefined) await db().from("settings").upsert({ key: "support_phone", value: body.support_phone });
  if (body.cities !== undefined) await db().from("settings").upsert({ key: "cities", value: [...new Set(body.cities)] });
  resetConfigCache();
  return { ok: true };
});
