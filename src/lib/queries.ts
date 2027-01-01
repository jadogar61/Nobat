// خواندن داده‌های عمومی (برای صفحه‌های سروری و API های عمومی)
import { db } from "./supabase";
import { ttl } from "./cache";
import { getSubSettings } from "./subscription";
import type { BusinessCard, BusinessPublic, CategoryDTO, ServiceDTO, StaffDTO } from "@/types";

const CAT_COLS = "id, slug, name, icon, hue, group_name, template";
const BIZ_PUBLIC =
  "id, slug, name, description, phone, city, address, cover_url, logo_url, lat, lng, photos, deposit_type, deposit_value, cancel_hours, refund_policy, rating_avg, rating_count";

export function getCategories(city?: string): Promise<CategoryDTO[]> {
  return ttl(`cats:${city ?? ""}`, 20_000, () => loadCategories(city));
}

async function loadCategories(city?: string): Promise<CategoryDTO[]> {
  const { required } = await getSubSettings();
  let bizQ = db().from("businesses").select("category_id").eq("status", "approved");
  if (required) bizQ = bizQ.gt("subscription_ends_at", new Date().toISOString());
  if (city) bizQ = bizQ.ilike("city", `%${city.replace(/[%,()]/g, " ").trim()}%`);
  const [{ data: cats, error: catErr }, { data: biz }] = await Promise.all([
    db().from("categories").select(CAT_COLS).eq("is_active", true).order("sort"),
    bizQ,
  ]);
  if (catErr) throw catErr; // خطای دیتابیس نباید به‌صورت «دسته‌ای نیست» دیده شود
  const counts = new Map<string, number>();
  for (const b of biz ?? []) counts.set(b.category_id, (counts.get(b.category_id) ?? 0) + 1);
  return (cats ?? []).map((c) => ({ ...(c as CategoryDTO), count: counts.get(c.id) ?? 0 }));
}

export async function getCategoryBySlug(slug: string): Promise<CategoryDTO | null> {
  const { data } = await db().from("categories").select(CAT_COLS).eq("slug", slug).eq("is_active", true).maybeSingle();
  return (data as CategoryDTO | null) ?? null;
}

export function listBusinesses(opts: { categoryId?: string; q?: string; city?: string }): Promise<BusinessCard[]> {
  return ttl(`biz:${opts.categoryId ?? ""}:${opts.city ?? ""}:${(opts.q ?? "").trim().toLowerCase()}`, 15_000, () => loadBusinesses(opts));
}

async function loadBusinesses(opts: { categoryId?: string; q?: string; city?: string }): Promise<BusinessCard[]> {
  let query = db()
    .from("businesses")
    .select("id, slug, name, description, city, address, cover_url, logo_url, rating_avg, rating_count, category:categories(id, slug, name, icon, hue)")
    .eq("status", "approved")
    .order("rating_score", { ascending: false })
    .order("rating_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);
  if ((await getSubSettings()).required) query = query.gt("subscription_ends_at", new Date().toISOString());
  if (opts.categoryId) query = query.eq("category_id", opts.categoryId);
  const term = opts.q ? opts.q.replace(/[%,()*]/g, " ").trim() : "";
  if (term) {
    // نام مجموعه، نام فرد (صاحب یا پرسنل) یا نام شغل
    const [{ data: st }, { data: ow }, { data: cats }] = await Promise.all([
      db().from("staff").select("business_id").ilike("name", `%${term}%`).eq("is_active", true).limit(50),
      db().from("users").select("id").ilike("name", `%${term}%`).limit(50),
      db().from("categories").select("id").ilike("name", `%${term}%`).limit(20),
    ]);
    const parts = [`name.ilike.%${term}%`];
    const bizIds = [...new Set((st ?? []).map((s: { business_id: string }) => s.business_id))];
    const ownerIds = (ow ?? []).map((u: { id: string }) => u.id);
    const catIds = (cats ?? []).map((c: { id: string }) => c.id);
    if (bizIds.length) parts.push(`id.in.(${bizIds.join(",")})`);
    if (ownerIds.length) parts.push(`owner_id.in.(${ownerIds.join(",")})`);
    if (catIds.length) parts.push(`category_id.in.(${catIds.join(",")})`);
    query = query.or(parts.join(","));
  }
  if (opts.city) query = query.ilike("city", `%${opts.city.replace(/[%,()]/g, " ").trim()}%`);
  const { data } = await query;
  const rows = (data ?? []) as unknown as (Omit<BusinessCard, "fromPrice"> & { category: BusinessCard["category"] })[];
  if (!rows.length) return [];

  const { data: svc } = await db()
    .from("services")
    .select("business_id, price")
    .in("business_id", rows.map((r) => r.id))
    .eq("is_active", true);
  const min = new Map<string, number>();
  for (const s of svc ?? []) min.set(s.business_id, Math.min(min.get(s.business_id) ?? Infinity, s.price));
  return rows.map((r) => ({ ...r, fromPrice: min.has(r.id) ? (min.get(r.id) as number) : null }));
}

export function getBusinessPublic(slug: string): Promise<BusinessPublic | null> {
  return ttl(`bizpub:${slug}`, 15_000, () => loadBusinessPublic(slug));
}

async function loadBusinessPublic(slug: string): Promise<BusinessPublic | null> {
  let bq = db()
    .from("businesses")
    .select(`${BIZ_PUBLIC}, category:categories(${CAT_COLS})`)
    .eq("slug", slug)
    .eq("status", "approved");
  if ((await getSubSettings()).required) bq = bq.gt("subscription_ends_at", new Date().toISOString());
  const { data: b } = await bq.maybeSingle();
  if (!b) return null;

  const [{ data: services }, { data: staff }, { data: hours }, { data: portfolio }] = await Promise.all([
    db()
      .from("services")
      .select("id, name, description, duration_min, price, deposit_type, deposit_value, attributes, sort")
      .eq("business_id", b.id)
      .eq("is_active", true)
      .order("sort")
      .order("created_at"),
    db().from("staff").select("id, name, title, staff_services(service_id)").eq("business_id", b.id).eq("is_active", true).order("created_at"),
    db().from("working_hours").select("staff_id, weekday, start_time, end_time").eq("business_id", b.id).is("staff_id", null).order("weekday"),
    db().from("portfolio_items").select("id, image_url, caption").eq("business_id", b.id).order("sort").order("created_at", { ascending: false }).limit(30),
  ]);

  const staffDto: StaffDTO[] = (staff ?? []).map((s: { id: string; name: string; title: string | null; staff_services: { service_id: string }[] }) => ({
    id: s.id,
    name: s.name,
    title: s.title,
    serviceIds: (s.staff_services ?? []).map((x) => x.service_id),
  }));

  return {
    ...(b as unknown as Omit<BusinessPublic, "services" | "staff" | "hours">),
    services: (services ?? []) as ServiceDTO[],
    staff: staffDto,
    hours: hours ?? [],
    portfolio: (portfolio ?? []) as { id: string; image_url: string; caption: string | null }[],
  };
}
