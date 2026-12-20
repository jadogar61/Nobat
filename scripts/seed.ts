// اجرا:  npm run seed
// دسته‌هایی که قبلاً وجود دارند دست نمی‌خورند (تغییرات ادمین حفظ می‌شود).
import { createClient } from "@supabase/supabase-js";
import { CATEGORY_SEEDS } from "../src/data/categories.ts";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY را در .env.local بگذارید.");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });
const rows = CATEGORY_SEEDS.map((c) => ({
  slug: c.slug,
  name: c.name,
  icon: c.icon,
  hue: c.hue,
  group_name: c.group,
  sort: c.sort,
  template: c.template,
}));

const { error, count } = await db
  .from("categories")
  .upsert(rows, { onConflict: "slug", ignoreDuplicates: true, count: "exact" });

if (error) {
  console.error("خطا:", error.message);
  process.exit(1);
}
console.log(`✓ ${count ?? rows.length} دسته‌ی جدید اضافه شد (از ${rows.length} دسته‌ی پیش‌فرض).`);
