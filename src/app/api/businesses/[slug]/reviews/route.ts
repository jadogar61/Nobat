import { z } from "zod";
import { handler, HttpError, readJson, type Ctx } from "@/lib/http";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { recomputeRating, reviewableAppointment } from "@/lib/reviews";

export const dynamic = "force-dynamic";

async function businessBySlug(slug: string) {
  const { data } = await db().from("businesses").select("id, rating_avg, rating_count").eq("slug", slug).eq("status", "approved").maybeSingle();
  if (!data) throw new HttpError(404, "کسب‌وکار پیدا نشد");
  return data as { id: string; rating_avg: number; rating_count: number };
}

export const GET = handler(async (_req, ctx: Ctx<{ slug: string }>) => {
  const { slug } = await ctx.params;
  const b = await businessBySlug(slug);
  const { data } = await db()
    .from("reviews")
    .select("id, rating, comment, created_at, user:users(name)")
    .eq("business_id", b.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const reviews = ((data ?? []) as unknown as { id: string; rating: number; comment: string | null; created_at: string; user: { name: string | null } | null }[]).map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    // فقط نام کوچک نمایش داده می‌شود
    name: r.user?.name?.trim().split(/\s+/)[0] || "کاربر",
  }));
  const user = await currentUser();
  const canReview = user ? !!(await reviewableAppointment(user.id, b.id)) : false;
  return { avg: Number(b.rating_avg), count: b.rating_count, reviews, loggedIn: !!user, canReview };
});

export const POST = handler(async (req, ctx: Ctx<{ slug: string }>) => {
  const { slug } = await ctx.params;
  const user = await currentUser();
  if (!user) throw new HttpError(401, "برای ثبت نظر وارد شوید");
  const body = z
    .object({ rating: z.number().int().min(1, "امتیاز را انتخاب کنید").max(5), comment: z.string().trim().max(1000, "نظر حداکثر ۱۰۰۰ حرف باشد").optional() })
    .parse(await readJson(req));
  const b = await businessBySlug(slug);
  const appointmentId = await reviewableAppointment(user.id, b.id);
  if (!appointmentId) throw new HttpError(403, "بعد از انجام نوبت می‌توانید نظر بدهید");
  const { error } = await db()
    .from("reviews")
    .insert({ business_id: b.id, user_id: user.id, appointment_id: appointmentId, rating: body.rating, comment: body.comment || null });
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "برای این نوبت قبلاً نظر داده‌اید");
    throw error;
  }
  await recomputeRating(b.id);
  return { ok: true };
});
