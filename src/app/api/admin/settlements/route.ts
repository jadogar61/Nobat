import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { computeBalances } from "@/lib/settlement";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireRole("admin");
  const biz = req.nextUrl.searchParams.get("business");
  if (biz) {
    const { data } = await db().from("settlements").select("id, amount_toman, ref, note, paid_at").eq("business_id", biz).order("paid_at", { ascending: false }).limit(100);
    return { history: data ?? [] };
  }
  return { balances: await computeBalances() };
});

export const POST = handler(async (req) => {
  await requireRole("admin");
  const body = z
    .object({
      business_id: z.string().uuid(),
      amount_toman: z.number().int().positive(),
      ref: z.string().trim().max(80).optional(),
      note: z.string().trim().max(200).optional(),
    })
    .parse(await readJson(req));
  const [bal] = await computeBalances(body.business_id);
  if (!bal || body.amount_toman > bal.owed) throw new HttpError(400, "مبلغ از بدهی فعلی بیشتر است");
  const { error } = await db().from("settlements").insert({ business_id: body.business_id, amount_toman: body.amount_toman, ref: body.ref || null, note: body.note || null });
  if (error) throw error;
  return { ok: true };
});
