import { db } from "./supabase";
import { HttpError } from "./http";
import { requireRole, type SessionUser } from "./auth";
import type { Template } from "@/data/categories";

export type OwnerBusiness = Record<string, any> & { id: string; category: { slug: string; name: string; template: Template; portfolio?: boolean } };

/** صاحب کسب‌وکار (یا ادمین دارای کسب‌وکار) و مغازه‌ی خودش */
export async function requireOwner(): Promise<{ user: SessionUser; business: OwnerBusiness }> {
  const user = await requireRole("owner", "admin");
  const { data } = await db()
    .from("businesses")
    .select("*, category:categories(id, slug, name, icon, hue, template, portfolio)")
    .eq("owner_id", user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!data) throw new HttpError(404, "هنوز کسب‌وکاری ثبت نکرده‌اید");
  return { user, business: data as OwnerBusiness };
}

/** اطمینان از اینکه رکورد متعلق به همین کسب‌وکار است */
export async function assertOwned(table: "services" | "staff" | "appointments" | "time_off", id: string, businessId: string) {
  const { data } = await db().from(table).select("id").eq("id", id).eq("business_id", businessId).maybeSingle();
  if (!data) throw new HttpError(404, "مورد پیدا نشد");
}
