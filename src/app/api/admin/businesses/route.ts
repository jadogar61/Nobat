import { handler } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireRole("admin");
  const status = req.nextUrl.searchParams.get("status");
  let q = db()
    .from("businesses")
    .select(
      "id, slug, name, city, phone, iban, iban_owner_name, status, commission_percent, created_at, category:categories(name, icon), owner:users!businesses_owner_id_fkey(name, phone)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return { businesses: data ?? [] };
});
