import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** عیب‌یابی اتصال: فقط وجود متغیرها و پیام خطا را نشان می‌دهد، نه مقدارشان را. */
export async function GET() {
  const env = {
    SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    SESSION_SECRET: Boolean(process.env.SESSION_SECRET),
  };
  let host = "";
  try {
    host = new URL(process.env.SUPABASE_URL ?? "").host;
  } catch {
    host = "نامعتبر";
  }
  const t0 = Date.now();
  try {
    const { error, count } = await db().from("categories").select("id", { count: "exact", head: true });
    return NextResponse.json({ env, host, ms: Date.now() - t0, ok: !error, categories: count, error: error?.message ?? null });
  } catch (e) {
    return NextResponse.json({ env, host, ms: Date.now() - t0, ok: false, error: (e as Error).message });
  }
}
