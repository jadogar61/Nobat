import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const { data } = await db().from("settings").select("value").eq("key", "commission_percent").maybeSingle();
  return { commission_percent: Number(data?.value ?? process.env.DEFAULT_COMMISSION_PERCENT ?? 5) };
});

export const PUT = handler(async (req) => {
  await requireRole("admin");
  const { commission_percent } = z.object({ commission_percent: z.number().min(0).max(50, "حداکثر کمیسیون ۵۰٪ است") }).parse(await readJson(req));
  await db().from("settings").upsert({ key: "commission_percent", value: commission_percent });
  return { ok: true };
});
