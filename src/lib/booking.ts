// هسته‌ی رزرو: ساعت‌های خالی، ثبت نوبت، پرداخت و تسهیم، لغو و اعلان‌ها
import { db } from "./supabase";
import { HttpError, appUrl } from "./http";
import { getPublicConfig } from "./config";
import { computeSlots, toMs, type Slot } from "./slots";
import { computeDeposit, computeRefund, resolveRule, splitPayment } from "./money";
import { requestPayment, verifyPayment, type Gateway } from "./gateway";
import { sendSms } from "./sms";
import { getSubSettings } from "./subscription";
import { addDays, isoDate, longDate, timeFa, todayISO } from "./jalali";
import type { Template } from "@/data/categories";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const HOLD_MINUTES = 10;

// ───────────── کمیسیون ─────────────
export async function commissionFor(business: Row): Promise<number> {
  if (business.commission_percent !== null && business.commission_percent !== undefined) {
    return Number(business.commission_percent);
  }
  const { data } = await db().from("settings").select("value").eq("key", "commission_percent").maybeSingle();
  const v = Number(data?.value ?? process.env.DEFAULT_COMMISSION_PERCENT ?? 5);
  return Number.isFinite(v) ? v : 5;
}

// ───────────── بارگذاری ─────────────
export async function loadBookable(slug: string, serviceId: string) {
  let bq = db()
    .from("businesses")
    .select("*, category:categories(slug, name, template)")
    .eq("slug", slug)
    .eq("status", "approved");
  if ((await getSubSettings()).required) bq = bq.gt("subscription_ends_at", new Date().toISOString());
  const { data: business } = await bq.maybeSingle();
  if (!business) throw new HttpError(404, "کسب‌وکار پیدا نشد");
  const { data: service } = await db()
    .from("services")
    .select("*")
    .eq("id", serviceId)
    .eq("business_id", business.id)
    .eq("is_active", true)
    .maybeSingle();
  if (!service) throw new HttpError(404, "این خدمت دیگر موجود نیست");
  return { business, service, template: business.category.template as Template };
}

/** پرسنلی که می‌توانند این خدمت را انجام دهند (اگر اتصالی تعریف نشده، همه‌ی فعال‌ها) */
export async function eligibleStaff(businessId: string, serviceId: string): Promise<{ id: string; name: string }[]> {
  const [{ data: staff }, { data: links }] = await Promise.all([
    db().from("staff").select("id, name").eq("business_id", businessId).eq("is_active", true).order("created_at"),
    db().from("staff_services").select("staff_id").eq("service_id", serviceId),
  ]);
  const active = staff ?? [];
  const linked = new Set((links ?? []).map((l) => l.staff_id));
  const filtered = active.filter((s) => linked.has(s.id));
  return filtered.length ? filtered : active;
}

// ───────────── ساعت‌های خالی ─────────────
export async function availableSlots(o: {
  business: Row;
  service: Row;
  template: Template;
  staffId: string; // "any" یا شناسه
  date: string;
  excludeId?: string; // نوبتی که در حال جابه‌جایی است و نباید خودش مانع شود
}): Promise<Slot[]> {
  const { business, service, template, staffId, date } = o;
  const today = todayISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > addDays(today, template.maxDaysAhead)) return [];

  let staff = await eligibleStaff(business.id, service.id);
  if (staffId !== "any") staff = staff.filter((s) => s.id === staffId);
  if (!staff.length) return [];

  const dayStart = new Date(`${date}T00:00:00+03:30`).toISOString();
  const dayEnd = new Date(`${date}T23:59:59+03:30`).toISOString();
  const [hours, appts, off] = await Promise.all([
    db().from("working_hours").select("staff_id, weekday, start_time, end_time").eq("business_id", business.id),
    db()
      .from("appointments")
      .select("id, staff_id, starts_at, ends_at, status, hold_expires_at")
      .eq("business_id", business.id)
      .in("status", ["pending_payment", "confirmed"])
      .lt("starts_at", dayEnd)
      .gt("ends_at", dayStart),
    db().from("time_off").select("staff_id, starts_at, ends_at").eq("business_id", business.id).lt("starts_at", dayEnd).gt("ends_at", dayStart),
  ]);

  const now = Date.now();
  const busy = (appts.data ?? [])
    .filter((a) => !(o.excludeId && a.id === o.excludeId))
    .filter((a) => a.status === "confirmed" || (a.hold_expires_at && new Date(a.hold_expires_at).getTime() > now))
    .map((a) => ({ staff_id: a.staff_id as string, start: new Date(a.starts_at).getTime(), end: new Date(a.ends_at).getTime() }));
  const timeOff = (off.data ?? []).map((t) => ({ staff_id: t.staff_id as string | null, start: new Date(t.starts_at).getTime(), end: new Date(t.ends_at).getTime() }));

  return computeSlots({
    date,
    durationMin: service.duration_min,
    stepMin: template.slotStep,
    leadMin: template.leadMinutes,
    nowMs: now,
    staff,
    hours: hours.data ?? [],
    busy,
    timeOff,
  });
}

// ───────────── اعتبارسنجی فیلدهای رزرو (طبق قالب شغل) ─────────────
function cleanExtra(tpl: Template, extra: Record<string, unknown>) {
  const out: Record<string, string | number | boolean> = {};
  for (const f of tpl.bookingFields) {
    const v = extra[f.key];
    if (v === undefined || v === null || v === "") {
      if (f.required) throw new HttpError(400, `«${f.label}» الزامی است`);
      continue;
    }
    if (f.type === "number") {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 1000) throw new HttpError(400, `«${f.label}» معتبر نیست`);
      out[f.key] = n;
    } else if (f.type === "boolean") {
      out[f.key] = Boolean(v);
    } else {
      const s = String(v).trim().slice(0, 1000);
      if (f.type === "select" && f.options && !f.options.includes(s)) throw new HttpError(400, `«${f.label}» معتبر نیست`);
      out[f.key] = s;
    }
  }
  return out;
}

// ───────────── ثبت نوبت + شروع پرداخت ─────────────
export async function createBooking(input: {
  customer: { id: string; phone: string };
  slug: string;
  serviceId: string;
  staffId: string;
  date: string;
  time: string;
  extra: Record<string, unknown>;
}) {
  const { business, service, template } = await loadBookable(input.slug, input.serviceId);
  const extra = cleanExtra(template, input.extra);

  // جلوگیری از اشغال ساعت‌ها با نگه‌داشتن‌های متعدد
  const { count: holds } = await db()
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", input.customer.id)
    .eq("status", "pending_payment")
    .gt("hold_expires_at", new Date().toISOString());
  if ((holds ?? 0) >= 3) throw new HttpError(429, "چند نوبت در انتظار پرداخت دارید؛ ابتدا آن‌ها را نهایی کنید");

  const slots = await availableSlots({ business, service, template, staffId: input.staffId, date: input.date });
  const slot = slots.find((s) => s.time === input.time);
  if (!slot) throw new HttpError(409, "این ساعت دیگر خالی نیست؛ لطفاً ساعت دیگری انتخاب کنید");
  const staffId = slot.staffIds[Math.floor(Math.random() * slot.staffIds.length)];

  const startMs = toMs(input.date, input.time);
  const endMs = startMs + service.duration_min * 60_000;
  const deposit = computeDeposit(service.price, resolveRule(business, service));
  if (deposit > 0 && !business.iban) throw new HttpError(400, "این کسب‌وکار هنوز اطلاعات بانکی ثبت نکرده و فعلاً امکان پرداخت بیعانه ندارد");

  const { data, error } = await db().rpc("create_appointment", {
    p_business: business.id,
    p_service: service.id,
    p_staff: staffId,
    p_customer: input.customer.id,
    p_starts: new Date(startMs).toISOString(),
    p_ends: new Date(endMs).toISOString(),
    p_price: service.price,
    p_deposit: deposit,
    p_extra: extra,
    p_note: typeof extra.notes === "string" ? extra.notes : null,
    p_hold_minutes: HOLD_MINUTES,
  });
  if (error) {
    if (error.code === "23P01") throw new HttpError(409, "همین الان کسی این ساعت را رزرو کرد؛ ساعت دیگری انتخاب کنید");
    throw error;
  }
  const appt = data as Row;

  if (deposit === 0) {
    await notifyConfirmed(appt.id);
    return { appointmentId: appt.id as string, status: "confirmed" as const, paymentUrl: null };
  }

  const pct = await commissionFor(business);
  const { platform, business: bizShare } = splitPayment(deposit, pct);
  try {
    const gw = await requestPayment({
      amountToman: deposit,
      description: `بیعانه‌ی نوبت ${business.name}`,
      callbackUrl: `${appUrl()}/api/payment/callback`,
      mobile: input.customer.phone,
      wages: bizShare > 0 ? [{ iban: business.iban, amountToman: bizShare, description: `سهم ${business.name}` }] : [],
    });
    const { error: payErr } = await db().from("payments").insert({
      appointment_id: appt.id,
      business_id: business.id,
      gateway: gw.gateway,
      authority: gw.authority,
      amount_toman: deposit,
      commission_percent: pct,
      platform_share: platform,
      business_share: bizShare,
    });
    if (payErr) throw payErr;
    return { appointmentId: appt.id as string, status: "pending_payment" as const, paymentUrl: gw.url };
  } catch (e) {
    console.error("[payment request]", e);
    await db().from("appointments").update({ status: "cancelled", cancel_reason: "gateway_error", hold_expires_at: null }).eq("id", appt.id);
    throw new HttpError(502, "اتصال به درگاه پرداخت برقرار نشد؛ کمی بعد دوباره تلاش کنید");
  }
}

// ───────────── نهایی‌کردن پرداخت ─────────────
export type FinalizeResult = { ok: boolean; appointmentId?: string; reason?: "not_found" | "failed" | "slot_taken" };

export async function finalizePayment(authority: string, gatewayOk: boolean): Promise<FinalizeResult> {
  const { data: pay } = await db().from("payments").select("*").eq("authority", authority).maybeSingle();
  if (!pay) return { ok: false, reason: "not_found" };
  if (pay.status === "paid" || pay.status === "refund_pending" || pay.status === "refunded") {
    return { ok: pay.status === "paid", appointmentId: pay.appointment_id, reason: pay.status === "paid" ? undefined : "slot_taken" };
  }

  const fail = async () => {
    await db().from("payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "initiated");
    await db()
      .from("appointments")
      .update({ status: "cancelled", cancel_reason: "payment_failed", hold_expires_at: null })
      .eq("id", pay.appointment_id)
      .eq("status", "pending_payment");
    return { ok: false, appointmentId: pay.appointment_id as string, reason: "failed" as const };
  };

  if (!gatewayOk) return fail();
  const v = await verifyPayment(authority, pay.amount_toman, pay.gateway as Gateway);
  if (!v.ok) return fail();

  const paidAt = new Date().toISOString();
  const { data: updated, error } = await db()
    .from("appointments")
    .update({ status: "confirmed", hold_expires_at: null })
    .eq("id", pay.appointment_id)
    .in("status", ["pending_payment", "expired"])
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    // پول گرفته شده ولی نوبت دیگر قابل تایید نیست (مهلت تمام شده و ساعت پر شده) → بازگشت وجه
    await db()
      .from("payments")
      .update({ status: "refund_pending", ref_id: v.refId, card_pan: v.cardPan, paid_at: paidAt, refund_amount: pay.amount_toman })
      .eq("id", pay.id);
    return { ok: false, appointmentId: pay.appointment_id, reason: "slot_taken" };
  }

  await db().from("payments").update({ status: "paid", ref_id: v.refId, card_pan: v.cardPan, paid_at: paidAt }).eq("id", pay.id);
  await notifyConfirmed(pay.appointment_id);
  return { ok: true, appointmentId: pay.appointment_id };
}

// ───────────── لغو ─────────────
/** a باید با business (شامل cancel_hours و refund_policy) بارگذاری شده باشد */
export async function cancelAppointment(a: Row, by: "customer" | "owner"): Promise<{ refund: number }> {
  const { data: pay } = await db().from("payments").select("*").eq("appointment_id", a.id).eq("status", "paid").maybeSingle();
  let refund = 0;
  if (pay) {
    refund =
      by === "owner"
        ? pay.amount_toman
        : computeRefund({
            startsAtMs: new Date(a.starts_at).getTime(),
            nowMs: Date.now(),
            cancelHours: a.business.cancel_hours,
            policy: a.business.refund_policy,
            paid: pay.amount_toman,
          });
    if (refund > 0) await db().from("payments").update({ status: "refund_pending", refund_amount: refund }).eq("id", pay.id);
  }
  await db()
    .from("appointments")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: by, hold_expires_at: null })
    .eq("id", a.id);
  await notifyCancelled(a.id, by, refund);
  return { refund };
}

// ───────────── اعلان‌ها (هیچ‌وقت جریان اصلی را خراب نمی‌کنند) ─────────────
async function loadForNotify(id: string) {
  const { data } = await db()
    .from("appointments")
    .select("id, starts_at, business:businesses(name, owner_id), service:services(name), customer:users!appointments_customer_id_fkey(phone, name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const a = data as unknown as {
    starts_at: string;
    business: { name: string; owner_id: string };
    service: { name: string };
    customer: { phone: string; name: string | null };
  };
  const { data: owner } = await db().from("users").select("phone").eq("id", a.business.owner_id).maybeSingle();
  const when = `${longDate(isoDate(a.starts_at))} ساعت ${timeFa(a.starts_at)}`;
  return { a, ownerPhone: owner?.phone as string | undefined, when };
}

async function notifyConfirmed(id: string) {
  try {
    const n = await loadForNotify(id);
    if (!n) return;
    await sendSms(n.a.customer.phone, `نوبت شما در ${n.a.business.name} برای ${n.when} تایید شد. — ${(await getPublicConfig()).name}`);
    if (n.ownerPhone) await sendSms(n.ownerPhone, `نوبت جدید: ${n.a.customer.name ?? n.a.customer.phone} | ${n.a.service.name} | ${n.when}`);
  } catch (e) {
    console.error("[notify]", e);
  }
}

async function notifyCancelled(id: string, by: "customer" | "owner", refund: number) {
  try {
    const n = await loadForNotify(id);
    if (!n) return;
    if (by === "owner") {
      const extra = refund > 0 ? ` بیعانه‌ی شما (${refund.toLocaleString("fa-IR")} تومان) بازگردانده می‌شود.` : "";
      await sendSms(n.a.customer.phone, `نوبت شما در ${n.a.business.name} برای ${n.when} توسط مجموعه لغو شد.${extra}`);
    } else if (n.ownerPhone) {
      await sendSms(n.ownerPhone, `لغو نوبت: ${n.a.customer.name ?? n.a.customer.phone} | ${n.a.service.name} | ${n.when}`);
    }
  } catch (e) {
    console.error("[notify]", e);
  }
}


// ───────────── جابه‌جایی نوبت توسط مجموعه ─────────────
/** زمان نوبت را عوض می‌کند (همان پرسنل و همان خدمت). بیعانه‌ی پرداخت‌شده سر جایش می‌ماند. */
export async function rescheduleAppointment(a: Row, date: string, time: string): Promise<void> {
  const { data: service } = await db().from("services").select("*").eq("id", a.service_id).maybeSingle();
  if (!service) throw new HttpError(404, "خدمت پیدا نشد");
  const template = a.business.category.template as Template;
  const slots = await availableSlots({ business: a.business, service, template, staffId: a.staff_id, date, excludeId: a.id });
  if (!slots.some((s) => s.time === time)) throw new HttpError(409, "این ساعت خالی نیست؛ ساعت دیگری انتخاب کنید");

  const startMs = toMs(date, time);
  const endMs = startMs + service.duration_min * 60_000;
  const { error } = await db()
    .from("appointments")
    .update({ starts_at: new Date(startMs).toISOString(), ends_at: new Date(endMs).toISOString(), reminder_sent_at: null })
    .eq("id", a.id)
    .eq("status", "confirmed");
  if (error) {
    if (error.code === "23P01") throw new HttpError(409, "این ساعت همین الان رزرو شد؛ ساعت دیگری انتخاب کنید");
    throw error;
  }
  await notifyRescheduled(a.id);
}

async function notifyRescheduled(id: string) {
  try {
    const n = await loadForNotify(id);
    if (!n) return;
    await sendSms(n.a.customer.phone, `زمان نوبت شما در ${n.a.business.name} توسط مجموعه به ${n.when} تغییر کرد. در صورت عدم تطابق با مجموعه تماس بگیرید.`);
  } catch (e) {
    console.error("[notify]", e);
  }
}
