import { handler } from "@/lib/http";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await currentUser();
  if (!user) return { user: null };
  const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  return { user: { ...user, hasBusiness: (count ?? 0) > 0 } };
});
