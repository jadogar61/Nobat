import { z } from "zod";
import { handler, HttpError, readJson } from "@/lib/http";
import { normalizePhone, toLatinDigits } from "@/lib/format";
import { startSession, verifyOtp, type Role } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const POST = handler(async (req) => {
  const body = z
    .object({ phone: z.string().max(30), code: z.string().max(10), name: z.string().trim().max(60).optional() })
    .parse(await readJson(req));
  const phone = normalizePhone(body.phone);
  if (!phone) throw new HttpError(400, "شماره موبایل معتبر نیست");
  await verifyOtp(phone, toLatinDigits(body.code).trim());

  let { data: user } = await db().from("users").select("id, phone, name, role").eq("phone", phone).maybeSingle();
  if (!user) {
    const { data, error } = await db()
      .from("users")
      .insert({ phone, name: body.name || null })
      .select("id, phone, name, role")
      .single();
    if (error) throw error;
    user = data;
  } else if (!user.name && body.name) {
    await db().from("users").update({ name: body.name }).eq("id", user.id);
    user.name = body.name;
  }

  // ادمین‌های تعریف‌شده در env
  const admins = (process.env.ADMIN_PHONES ?? "").split(",").map((s) => normalizePhone(s.trim()));
  if (admins.includes(phone) && user!.role !== "admin") {
    await db().from("users").update({ role: "admin" }).eq("id", user!.id);
    user!.role = "admin";
  }

  await startSession({ id: user!.id, role: user!.role as Role });
  return { ok: true, user: { id: user!.id, phone: user!.phone, name: user!.name, role: user!.role } };
});
