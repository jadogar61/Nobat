// اجرا: npm test   (Node 22+)
import assert from "node:assert/strict";
import { computeSlots, iranWeekday, hhmm, toMs } from "../src/lib/slots.ts";
import { computeDeposit, splitPayment, computeRefund } from "../src/lib/money.ts";
import { normalizePhone, isValidIban, toFaDigits } from "../src/lib/format.ts";
import { addDays, longDate, dayNum } from "../src/lib/jalali.ts";
import { CATEGORY_SEEDS } from "../src/data/categories.ts";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("✓", name);
};

// ── روز هفته (شنبه = 0) ──
t("iranWeekday: شنبه ۲۸ آذر ۱۴۰۵", () => {
  assert.equal(iranWeekday("2026-12-19"), 0); // Saturday
  assert.equal(iranWeekday("2026-12-20"), 1); // Sunday
  assert.equal(iranWeekday("2026-12-25"), 6); // Friday
});

// ── ساعت تهران ──
t("hhmm/toMs رفت‌وبرگشت", () => {
  assert.equal(hhmm(toMs("2026-12-19", "09:30")), "09:30");
  assert.equal(hhmm(toMs("2026-12-19", "23:45")), "23:45");
});

// ── ساعت‌های خالی ──
const NOW_FAR_PAST = new Date("2026-01-01T00:00:00Z").getTime();
const hours = [{ staff_id: null, weekday: 0, start_time: "09:00:00", end_time: "12:00:00" }];

t("slots: پنجره‌ی ۹ تا ۱۲ با نوبت ۶۰ دقیقه‌ای و گام ۳۰", () => {
  const s = computeSlots({ date: "2026-12-19", durationMin: 60, stepMin: 30, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }], hours, busy: [], timeOff: [] });
  assert.deepEqual(s.map((x) => x.time), ["09:00", "09:30", "10:00", "10:30", "11:00"]);
});

t("slots: نوبت موجود ساعت‌های هم‌پوشان را حذف می‌کند", () => {
  const busy = [{ staff_id: "a", start: toMs("2026-12-19", "10:00"), end: toMs("2026-12-19", "11:00") }];
  const s = computeSlots({ date: "2026-12-19", durationMin: 60, stepMin: 30, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }], hours, busy, timeOff: [] });
  assert.deepEqual(s.map((x) => x.time), ["09:00", "11:00"]);
});

t("slots: با دو پرسنل، ساعت وقتی پر است که هر دو پر باشند", () => {
  const busy = [{ staff_id: "a", start: toMs("2026-12-19", "09:00"), end: toMs("2026-12-19", "10:00") }];
  const s = computeSlots({ date: "2026-12-19", durationMin: 60, stepMin: 60, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }, { id: "b" }], hours, busy, timeOff: [] });
  const nine = s.find((x) => x.time === "09:00")!;
  assert.deepEqual(nine.staffIds, ["b"]);
  assert.deepEqual(s.find((x) => x.time === "10:00")!.staffIds.sort(), ["a", "b"]);
});

t("slots: حداقل فاصله تا نوبت (leadMin) و گذشته", () => {
  const now = toMs("2026-12-19", "09:40");
  const s = computeSlots({ date: "2026-12-19", durationMin: 30, stepMin: 30, leadMin: 60, nowMs: now, staff: [{ id: "a" }], hours, busy: [], timeOff: [] });
  assert.equal(s[0].time, "11:00"); // اولین ساعتِ ≥ ۱۰:۴۰
});

t("slots: تعطیلی (time off) و روز بسته", () => {
  const off = [{ staff_id: null, start: toMs("2026-12-19", "09:00"), end: toMs("2026-12-19", "12:00") }];
  const closed = computeSlots({ date: "2026-12-19", durationMin: 30, stepMin: 30, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }], hours, busy: [], timeOff: off });
  assert.equal(closed.length, 0);
  const sunday = computeSlots({ date: "2026-12-20", durationMin: 30, stepMin: 30, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }], hours, busy: [], timeOff: [] });
  assert.equal(sunday.length, 0);
});

t("slots: ساعت اختصاصی پرسنل جای ساعت کل مجموعه را می‌گیرد", () => {
  const h = [...hours, { staff_id: "b", weekday: 0, start_time: "14:00:00", end_time: "15:00:00" }];
  const s = computeSlots({ date: "2026-12-19", durationMin: 60, stepMin: 60, leadMin: 0, nowMs: NOW_FAR_PAST, staff: [{ id: "a" }, { id: "b" }], hours: h, busy: [], timeOff: [] });
  assert.deepEqual(s.find((x) => x.time === "14:00")!.staffIds, ["b"]);
  assert.deepEqual(s.find((x) => x.time === "09:00")!.staffIds, ["a"]);
});

// ── بیعانه و تسهیم ──
t("deposit: ثابت، درصدی، سقف و حداقل درگاه", () => {
  assert.equal(computeDeposit(400000, { type: "none", value: 0 }), 0);
  assert.equal(computeDeposit(400000, { type: "fixed", value: 50000 }), 50000);
  assert.equal(computeDeposit(400000, { type: "percent", value: 20 }), 80000);
  assert.equal(computeDeposit(30000, { type: "fixed", value: 50000 }), 30000); // سقف = قیمت
  assert.equal(computeDeposit(1500, { type: "percent", value: 10 }), 1000); // حداقل درگاه
  assert.equal(computeDeposit(0, { type: "fixed", value: 50000 }), 0);
});

t("split: مجموع سهم‌ها برابر مبلغ است", () => {
  for (const [amt, pct] of [[80000, 5], [123457, 7.5], [1000, 33], [50000, 0], [50000, 100]]) {
    const { platform, business } = splitPayment(amt, pct);
    assert.equal(platform + business, amt);
  }
  assert.deepEqual(splitPayment(80000, 5), { platform: 4000, business: 76000 });
});

t("refund: قبل/بعد از مهلت لغو و سیاست سوختن", () => {
  const now = toMs("2026-12-19", "08:00");
  const base = { nowMs: now, cancelHours: 6, policy: "refund" as const, paid: 50000 };
  assert.equal(computeRefund({ ...base, startsAtMs: toMs("2026-12-19", "15:00") }), 50000);
  assert.equal(computeRefund({ ...base, startsAtMs: toMs("2026-12-19", "13:00") }), 0);
  assert.equal(computeRefund({ ...base, policy: "forfeit", startsAtMs: toMs("2026-12-20", "10:00") }), 0);
});

// ── فرمت ──
t("normalizePhone", () => {
  assert.equal(normalizePhone("09123456789"), "09123456789");
  assert.equal(normalizePhone("۰۹۱۲۳۴۵۶۷۸۹"), "09123456789");
  assert.equal(normalizePhone("+98 912 345 6789"), "09123456789");
  assert.equal(normalizePhone("9123456789"), "09123456789");
  assert.equal(normalizePhone("0212345678"), null);
});

t("isValidIban با شبای ساخته‌شده", () => {
  const bban = "0629600000001003242000"; // ۲۲ رقم
  const body = bban + "1827" + "00"; // IR = 18 27
  let rem = 0;
  for (const ch of body) rem = (rem * 10 + Number(ch)) % 97;
  const check = String(98 - rem).padStart(2, "0");
  const iban = `IR${check}${bban}`;
  assert.equal(isValidIban(iban), true);
  assert.equal(isValidIban(iban.replace(/.$/, "9")), false);
  assert.equal(isValidIban("IR123"), false);
});

t("toFaDigits", () => assert.equal(toFaDigits("0912"), "۰۹۱۲"));

// ── تاریخ شمسی ──
t("jalali: ۲۸ آذر ۱۴۰۵ و addDays", () => {
  assert.equal(addDays("2026-12-19", 1), "2026-12-20");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.ok(longDate("2026-12-19").includes("آذر"), longDate("2026-12-19"));
  assert.equal(dayNum("2026-12-19"), "۲۸");
});

// ── داده‌ی دسته‌ها ──
t("categories: یکتا بودن slug و کامل بودن قالب‌ها", () => {
  const slugs = new Set(CATEGORY_SEEDS.map((c) => c.slug));
  assert.equal(slugs.size, CATEGORY_SEEDS.length);
  assert.ok(CATEGORY_SEEDS.length >= 60, `تعداد دسته‌ها: ${CATEGORY_SEEDS.length}`);
  for (const c of CATEGORY_SEEDS) {
    assert.match(c.slug, /^[a-z0-9-]+$/, c.slug);
    assert.ok(c.template.slotStep >= 5 && c.template.defaultDuration > 0, c.slug);
    for (const f of [...c.template.bookingFields, ...c.template.serviceFields]) {
      if (f.type === "select") assert.ok(f.options && f.options.length > 1, `${c.slug}.${f.key}`);
    }
    for (const s of c.template.suggestedServices) assert.ok(s.duration >= 5 && s.price >= 0, `${c.slug}: ${s.name}`);
  }
});

console.log(`\n${passed} تست موفق`);
