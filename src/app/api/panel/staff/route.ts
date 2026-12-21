import { setStaffServices, staffSchema } from "@/lib/api-schemas";
import { handler, HttpError, readJson } from "@/lib/http";
import { requireOwner } from "@/lib/guards";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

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
