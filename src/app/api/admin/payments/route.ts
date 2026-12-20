import { handler } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireRole("admin");
  const status = req.nextUrl.searchParams.get("status");
  let q = db()
    .from("payments")
    .select("id, status, gateway, ref_id, amount_toman, commission_percent, platform_share, business_share, refund_amount, created_at, paid_at, business:businesses(name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return { payments: data ?? [] };
});
