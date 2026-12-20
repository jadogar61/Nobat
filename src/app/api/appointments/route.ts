import { z } from "zod";
import { handler, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { createBooking } from "@/lib/booking";
import { db } from "@/lib/supabase";
import type { AppointmentDTO } from "@/types";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await requireUser();
  const { data } = await db()
    .from("appointments")
    .select(
      "id, status, starts_at, ends_at, price, deposit_amount, extra, business:businesses(name, slug, phone, address, cancel_hours, refund_policy), service:services(name), staff:staff(name), payments(status, amount_toman, refund_amount)",
    )
    .eq("customer_id", user.id)
    .neq("status", "expired")
    .order("starts_at", { ascending: false })
    .limit(100);
  const appointments = (data ?? []).map((a: Record<string, unknown>) => {
    const { payments, ...rest } = a as { payments?: AppointmentDTO["payment"][] } & Record<string, unknown>;
    return { ...rest, payment: payments?.[0] ?? null };
  });
  return { appointments };
});

const schema = z.object({
  slug: z.string().min(1).max(80),
  serviceId: z.string().uuid("خدمت نامعتبر است"),
  staffId: z.union([z.literal("any"), z.string().uuid()]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر است"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "ساعت نامعتبر است"),
  extra: z.record(z.unknown()).default({}),
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  const body = schema.parse(await readJson(req));
  return createBooking({ customer: { id: user.id, phone: user.phone }, ...body });
});
