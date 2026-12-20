import { handler, HttpError, type Ctx } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

// بعد از انجام بازگشت وجه در پنل زرین‌پال، ادمین اینجا آن را «انجام‌شده» علامت می‌زند
export const POST = handler(async (_req, ctx: Ctx<{ id: string }>) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { data, error } = await db()
    .from("payments")
    .update({ status: "refunded", refunded_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "refund_pending")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(400, "این پرداخت در انتظار بازگشت نیست");
  return { ok: true };
});
