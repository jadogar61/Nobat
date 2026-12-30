import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** کلاینت سمت سرور با service-role. هرگز در کد کلاینت import نشود. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY تنظیم نشده‌اند");
    const bad = /[^\x21-\x7e]/;
    if (bad.test(key.trim()))
      throw new Error("SUPABASE_SERVICE_ROLE_KEY ناقص یا غلط است (حرف غیرانگلیسی یا ...). کلید واقعی را کامل از Supabase کپی کنید");
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url.trim()))
      throw new Error("SUPABASE_URL درست نیست؛ باید مثل https://xxxx.supabase.co باشد");
    client = createClient(url.trim().replace(/\/$/, ""), key.trim(), { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
