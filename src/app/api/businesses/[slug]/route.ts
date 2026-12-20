import { handler, HttpError, type Ctx } from "@/lib/http";
import { getBusinessPublic } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = handler(async (_req, ctx: Ctx<{ slug: string }>) => {
  const { slug } = await ctx.params;
  const business = await getBusinessPublic(slug);
  if (!business) throw new HttpError(404, "کسب‌وکار پیدا نشد");
  return { business };
});
