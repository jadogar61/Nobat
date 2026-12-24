// پیامک یادآوری ۳۰ دقیقه قبل از نوبت؛ متن را صاحب کسب‌وکار تعیین می‌کند
import { db } from "./supabase";
import { sendSms } from "./sms";
import { timeFa } from "./jalali";
import { getSmsUnitPrice } from "./sms-credit";

export { DEFAULT_REMINDER } from "./reminder-text";
import { DEFAULT_REMINDER } from "./reminder-text";
const LEAD_MS = 30 * 60_000;

/** جای‌گذاری {name} نام مشتری، {time} ساعت، {service} خدمت و {business} نام مجموعه */
export function renderReminder(tpl: string | null | undefined, v: { name: string; time: string; service: string; business: string }) {
  return (tpl?.trim() || DEFAULT_REMINDER)
    .replaceAll("{name}", v.name)
    .replaceAll("{time}", v.time)
    .replaceAll("{service}", v.service)
    .replaceAll("{business}", v.business);
}

type Due = {
  id: string;
  business_id: string;
  starts_at: string;
  created_at: string;
  business: { name: string; reminder_enabled: boolean; reminder_text: string | null; sms_credits: number } | null;
  service: { name: string } | null;
  customer: { phone: string; name: string | null } | null;
};

/** نوبت‌های تاییدشده‌ای که کمتر از ۳۰ دقیقه به شروعشان مانده و هنوز یادآوری نگرفته‌اند */
export async function sendDueReminders(): Promise<number> {
  const now = Date.now();
  const { data, error } = await db()
    .from("appointments")
    .select("id, business_id, starts_at, created_at, business:businesses(name, reminder_enabled, reminder_text, sms_credits), service:services(name), customer:users!appointments_customer_id_fkey(phone, name)")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .gt("starts_at", new Date(now).toISOString())
    .lte("starts_at", new Date(now + LEAD_MS).toISOString())
    .limit(200);
  if (error) {
    console.error("[reminders]", error.message);
    return 0;
  }
  const unit = await getSmsUnitPrice(); // صفر = رایگان
  let sent = 0;
  for (const a of (data ?? []) as unknown as Due[]) {
    if (!a.business?.reminder_enabled || !a.customer?.phone) continue;
    // بدون اعتبار پیامکی ارسال نمی‌شود؛ اگر تا قبل از شروع نوبت اعتبار بخرند، همچنان ارسال می‌شود
    if (unit > 0 && Number(a.business.sms_credits ?? 0) < 1) continue;
    // نوبتی که کمتر از ۳۰ دقیقه مانده به شروعش گرفته شده، یادآوری لازم ندارد
    const lateBooking = new Date(a.created_at).getTime() > new Date(a.starts_at).getTime() - LEAD_MS;
    // فقط یک اجرا حق ارسال دارد (جلوگیری از پیامک تکراری وقتی چند فرایند هم‌زمان کار می‌کنند)
    const { data: claimed } = await db()
      .from("appointments")
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq("id", a.id)
      .is("reminder_sent_at", null)
      .select("id")
      .maybeSingle();
    if (!claimed || lateBooking) continue;
    if (unit > 0) {
      const { data: ok } = await db().rpc("take_sms_credit", { p_business: a.business_id });
      if (!ok) {
        await db().from("appointments").update({ reminder_sent_at: null }).eq("id", a.id);
        continue;
      }
    }
    await sendSms(
      a.customer.phone,
      renderReminder(a.business.reminder_text, {
        name: a.customer.name?.trim() || "عزیز",
        time: timeFa(a.starts_at),
        service: a.service?.name ?? "",
        business: a.business.name,
      }),
    );
    sent++;
  }
  return sent;
}
