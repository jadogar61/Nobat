import { handler } from "@/lib/http";
import { getCategories } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = handler(async () => ({ categories: await getCategories() }));
