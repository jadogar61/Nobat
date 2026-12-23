// امتیاز و نظر: فقط مشتری‌ای که نوبتش انجام شده می‌تواند نظر بدهد (هر نوبت یک نظر)
import { db } from "./supabase";

const PRIOR = 3.5; // امتیاز فرضی برای کسب‌وکار بدون نظر
const PRIOR_WEIGHT = 3; // معادل سه نظر؛ تا یک نظر ۵ ستاره‌ی تنها، مجموعه را بالاتر از همه نبرد

/** میانگین، تعداد و امتیاز رتبه‌بندی را از روی نظرها دوباره حساب می‌کند */
export async function recomputeRating(businessId: string) {
  const { data } = await db().from("reviews").select("rating").eq("business_id", businessId);
  const list = (data ?? []) as { rating: number }[];
  const count = list.length;
  const sum = list.reduce((a, r) => a + r.rating, 0);
  const avg = count ? sum / count : 0;
  const score = (sum + PRIOR * PRIOR_WEIGHT) / (count + PRIOR_WEIGHT);
  await db()
    .from("businesses")
    .update({ rating_avg: Math.round(avg * 100) / 100, rating_count: count, rating_score: Math.round(score * 1000) / 1000 })
    .eq("id", businessId);
}

/** نوبت انجام‌شده‌ای از این کاربر در این کسب‌وکار که هنوز نظری برایش ثبت نشده */
export async function reviewableAppointment(userId: string, businessId: string): Promise<string | null> {
  const nowIso = new Date().toISOString();
  const { data: appts } = await db()
    .from("appointments")
    .select("id, status, ends_at")
    .eq("business_id", businessId)
    .eq("customer_id", userId)
    .in("status", ["completed", "confirmed"])
    .order("ends_at", { ascending: false })
    .limit(30);
  const done = ((appts ?? []) as { id: string; status: string; ends_at: string }[]).filter((a) => a.status === "completed" || a.ends_at < nowIso);
  if (!done.length) return null;
  const { data: used } = await db().from("reviews").select("appointment_id").in("appointment_id", done.map((a) => a.id));
  const usedIds = new Set(((used ?? []) as { appointment_id: string }[]).map((r) => r.appointment_id));
  return done.find((a) => !usedIds.has(a.id))?.id ?? null;
}
