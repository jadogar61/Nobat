import { handler } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("admin");
  const { data } = await db()
    .from("reviews")
    .select("id, rating, comment, created_at, business:businesses(name, slug), user:users(name, phone)")
    .order("created_at", { ascending: false })
    .limit(100);
  return { reviews: data ?? [] };
});
