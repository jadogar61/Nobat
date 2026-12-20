import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const staffSchema = z.object({
  name: z.string().trim().min(2, "نام را وارد کنید").max(60),
  title: z.string().trim().max(60).nullish(),
  is_active: z.boolean().optional(),
  serviceIds: z.array(z.string().uuid()).max(100).optional(),
});

export async function setStaffServices(businessId: string, staffId: string, serviceIds: string[]) {
  const { data: valid } = await db().from("services").select("id").eq("business_id", businessId).in("id", serviceIds.length ? serviceIds : ["00000000-0000-0000-0000-000000000000"]);
  await db().from("staff_services").delete().eq("staff_id", staffId);
  const rows = (valid ?? []).map((s) => ({ staff_id: staffId, service_id: s.id }));
  if (rows.length) {
    const { error } = await db().from("staff_services").insert(rows);
    if (error) throw new HttpError(500, "ذخیره‌ی خدمات پرسنل ناموفق بود");
  }
}

export const GET = handler(async () => {
  const { business } = await requireOwner();
  const { data } = await db()
    .from("staff")
    .select("id, name, title, is_active, staff_services(service_id)")
    .eq("business_id", business.id)
    .order("created_at");
  const staff = (data ?? []).map((s: { id: string; name: string; title: string | null; is_active: boolean; staff_services: { service_id: string }[] }) => ({
    id: s.id,
    name: s.name,
    title: s.title,
    is_active: s.is_active,
    serviceIds: (s.staff_services ?? []).map((x) => x.service_id),
  }));
  return { staff };
});

export const POST = handler(async (req) => {
  const { business } = await requireOwner();
  const body = staffSchema.parse(await readJson(req));
  const { data, error } = await db()
    .from("staff")
    .insert({ business_id: business.id, name: body.name, title: body.title || null, is_active: body.is_active ?? true })
    .select("id")
    .single();
  if (error) throw error;
  if (body.serviceIds) await setStaffServices(business.id, data.id, body.serviceIds);
  return { ok: true, id: data.id };
});
