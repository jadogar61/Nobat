import { handler } from "@/lib/http";
import { getCategoryBySlug, listBusinesses } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const sp = req.nextUrl.searchParams;
  const catSlug = sp.get("category");
  const cat = catSlug ? await getCategoryBySlug(catSlug) : null;
  if (catSlug && !cat) return { businesses: [] };
  const businesses = await listBusinesses({ categoryId: cat?.id, q: sp.get("q") ?? undefined, city: sp.get("city") ?? undefined });
  return { businesses };
});
