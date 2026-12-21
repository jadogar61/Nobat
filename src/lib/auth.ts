import { createHmac, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "./supabase";
import { HttpError } from "./http";
import { sendOtpSms } from "./sms";

const COOKIE = "ny_session";
const MAX_AGE = 60 * 60 * 24 * 60; // ۶۰ روز

export type Role = "customer" | "owner" | "admin";
export type SessionUser = { id: string; phone: string; name: string | null; role: Role };

function secretString(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET باید حداقل ۳۲ کاراکتر باشد");
  return "dev-only-secret-dev-only-secret-dev-only";
}
const jwtKey = () => new TextEncoder().encode(secretString());
const hashCode = (phone: string, code: string) => createHmac("sha256", secretString()).update(`${phone}:${code}`).digest("hex");

// ───────────── OTP ─────────────
/** کد را می‌سازد و پیامک می‌کند. در حالت توسعه کد را هم برمی‌گرداند. */
export async function issueOtp(phone: string): Promise<string | undefined> {
  const { data: last } = await db()
    .from("otps")
    .select("created_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && Date.now() - new Date(last.created_at).getTime() < 60_000) {
    throw new HttpError(429, "لطفاً یک دقیقه صبر کنید و دوباره تلاش کنید");
  }
  const code = String(randomInt(100000, 1000000));
  const { error } = await db()
    .from("otps")
    .insert({ phone, code_hash: hashCode(phone, code), expires_at: new Date(Date.now() + 5 * 60_000).toISOString() });
  if (error) throw error;
  await sendOtpSms(phone, code);
  // کد آزمایشی فقط وقتی در صفحه نشان داده می‌شود که پیامک واقعی خاموش باشد و SHOW_DEV_OTP=1 (یا حالت توسعه) باشد
  const dev = (process.env.SMS_MODE ?? "console") !== "kavenegar" && (process.env.NODE_ENV !== "production" || process.env.SHOW_DEV_OTP === "1");
  return dev ? code : undefined;
}

export async function verifyOtp(phone: string, code: string): Promise<void> {
  const { data: row } = await db()
    .from("otps")
    .select("id, code_hash, attempts")
    .eq("phone", phone)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row) throw new HttpError(400, "کد منقضی شده است؛ دوباره درخواست کد کنید");
  if (row.attempts >= 5) throw new HttpError(429, "تعداد تلاش‌ها زیاد بود؛ کد جدید بگیرید");
  await db().from("otps").update({ attempts: row.attempts + 1 }).eq("id", row.id);
  if (row.code_hash !== hashCode(phone, code)) throw new HttpError(400, "کد واردشده اشتباه است");
  await db().from("otps").delete().eq("phone", phone);
}

// ───────────── نشست ─────────────
export async function startSession(user: { id: string; role: Role }): Promise<void> {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(jwtKey());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** کاربر فعلی (نقش از دیتابیس خوانده می‌شود تا تغییر نقش فوری اعمال شود) */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwtKey());
    if (!payload.sub) return null;
    const { data } = await db().from("users").select("id, phone, name, role").eq("id", payload.sub).maybeSingle();
    return (data as SessionUser | null) ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "ابتدا وارد حساب خود شوید");
  return u;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const u = await requireUser();
  if (!roles.includes(u.role)) throw new HttpError(403, "به این بخش دسترسی ندارید");
  return u;
}
