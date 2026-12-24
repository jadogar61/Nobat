import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { requireOwner } from "@/lib/guards";
import { commissionFor } from "@/lib/booking";
import { cleanIban, isValidIban } from "@/lib/format";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const SELECT = "*, category:categories(id, slug, name, icon, hue, template)";

export const GET = handler(async () => {
  const user = await requireUser();
  const { data } = await db().from("businesses").select(SELECT).eq("owner_id", user.id).order("created_at").limit(1).maybeSingle();
  if (!data) return { business: null };
  return { business: data, commission: await commissionFor(data) };
});

const createSchema = z.object({
  categoryId: z.string().uuid("دسته‌ی شغلی را انتخاب کنید"),
  name: z.string().trim().min(2, "نام مجموعه را وارد کنید").max(80),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(60).optional(),
  address: z.string().trim().max(300).optional(),
  description: z.string().trim().max(1000).optional(),
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  const body = createSchema.parse(await readJson(req));

  const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  if ((count ?? 0) > 0) throw new HttpError(409, "شما قبلاً یک کسب‌وکار ثبت کرده‌اید");

  const { data: cat } = await db().from("categories").select("id, template").eq("id", body.categoryId).eq("is_active", true).maybeSingle();
  if (!cat) throw new HttpError(400, "دسته‌ی شغلی معتبر نیست");

  const tpl = cat.template as { deposit: { type: string; value: number }; cancelHours: number };
  const { data: biz, error } = await db()
    .from("businesses")
    .insert({
      owner_id: user.id,
      category_id: cat.id,
      slug: randomBytes(4).toString("hex"),
      name: body.name,
      phone: body.phone || user.phone,
      city: body.city || null,
      address: body.address || null,
      description: body.description || null,
      cancel_hours: tpl.cancelHours ?? 6,
      // بیعانه تا ثبت شبا غیرفعال می‌ماند؛ صاحب کسب‌وکار در تنظیمات فعالش می‌کند
      deposit_type: "none",
      deposit_value: 0,
    })
    .select("id, slug")
    .single();
  if (error) throw error;

  // یک «پرسنل/ظرفیت» پیش‌فرض + ساعت کاری پیش‌فرض (شنبه تا پنجشنبه ۹ تا ۱۸)
  await db().from("staff").insert({ business_id: biz.id, name: user.name || body.name });
  await db()
    .from("working_hours")
    .insert([0, 1, 2, 3, 4, 5].map((weekday) => ({ business_id: biz.id, staff_id: null, weekday, start_time: "09:00", end_time: "18:00" })));
  if (user.role === "customer") await db().from("users").update({ role: "owner" }).eq("id", user.id);

  return { ok: true, slug: biz.slug };
});

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(1000).nullable(),
    phone: z.string().trim().max(20).nullable(),
    city: z.string().trim().max(60).nullable(),
    address: z.string().trim().max(300).nullable(),
    cover_url: z.union([z.string().url("نشانی تصویر معتبر نیست").startsWith("https://", "نشانی تصویر باید https باشد"), z.literal(""), z.null()]),
    iban: z.string().trim().max(40).nullable(),
    iban_owner_name: z.string().trim().max(80).nullable(),
    deposit_type: z.enum(["none", "fixed", "percent"]),
    deposit_value: z.number().int().min(0).max(1_000_000_000),
    cancel_hours: z.number().int().min(0).max(720),
    refund_policy: z.enum(["refund", "forfeit"]),
    reminder_enabled: z.boolean(),
    reminder_text: z.string().trim().max(300, "متن یادآوری حداکثر ۳۰۰ حرف باشد").nullable(),
  })
  .partial();

export const PATCH = handler(async (req) => {
  const { business } = await requireOwner();
  const body = patchSchema.parse(await readJson(req));
  const update: Record<string, unknown> = { ...body };

  if (body.cover_url === "") update.cover_url = null;
  if (body.reminder_text === "") update.reminder_text = null;
  if (body.iban !== undefined) {
    if (body.iban) {
      const iban = cleanIban(body.iban);
      if (!isValidIban(iban)) throw new HttpError(400, "شماره شبا معتبر نیست (IR و ۲۴ رقم)");
      update.iban = iban;
    } else update.iban = null;
  }

  const finalType = (update.deposit_type ?? business.deposit_type) as string;
  const finalValue = (update.deposit_value ?? business.deposit_value) as number;
  const finalIban = (update.iban !== undefined ? update.iban : business.iban) as string | null;
  if (finalType === "percent" && finalValue > 100) throw new HttpError(400, "درصد بیعانه نمی‌تواند بیشتر از ۱۰۰ باشد");
  if (finalType !== "none" && finalValue > 0 && !finalIban) throw new HttpError(400, "برای دریافت بیعانه ابتدا شماره شبای حساب خود را ثبت کنید");

  const { error } = await db().from("businesses").update(update).eq("id", business.id);
  if (error) throw error;
  return { ok: true };
});
