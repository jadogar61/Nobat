// دسته‌های شغلی + «قالب» هر شغل.
// قالب تعیین می‌کند هر شغل چه برچسب‌هایی، چه فیلدهایی، چه قوانینی و چه خدمات پیشنهادی داشته باشد.
// این فایل عمداً بدون import است تا اسکریپت seed هم بتواند مستقیم اجرایش کند.

export type FieldType = "text" | "textarea" | "select" | "number" | "boolean";
export type Field = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  placeholder?: string;
};
export type DepositRule = { type: "none" | "fixed" | "percent"; value: number };

export type Template = {
  serviceLabel: string; // «خدمت» / «نوع ویزیت» / «کلاس» ...
  staffLabel: string; // «آرایشگر» / «پزشک» / «میز» ...
  // none: مشتری انتخاب نمی‌کند (سیستم خودش آزاد را برمی‌دارد؛ تعداد پرسنل = ظرفیت هم‌زمان)
  staffMode: "none" | "optional" | "required";
  allowAnyStaff: boolean;
  slotStep: number; // فاصله‌ی شروع نوبت‌ها (دقیقه)
  defaultDuration: number;
  leadMinutes: number; // حداقل فاصله تا نوبت
  maxDaysAhead: number;
  cancelHours: number;
  deposit: DepositRule; // پیشنهاد اولیه (صاحب کسب‌وکار تغییر می‌دهد)
  serviceFields: Field[]; // فیلدهای اختصاصی هر خدمت
  bookingFields: Field[]; // فیلدهایی که مشتری موقع رزرو پر می‌کند
  suggestedServices: { name: string; duration: number; price: number }[];
  customerNote?: string;
};

export type CategorySeed = {
  slug: string;
  name: string;
  icon: string;
  hue: number;
  group: string;
  sort: number;
  template: Template;
};

const NOTES: Field = { key: "notes", label: "توضیحات (اختیاری)", type: "textarea" };

const BASE: Template = {
  serviceLabel: "خدمت",
  staffLabel: "متخصص",
  staffMode: "optional",
  allowAnyStaff: true,
  slotStep: 15,
  defaultDuration: 30,
  leadMinutes: 60,
  maxDaysAhead: 30,
  cancelHours: 6,
  deposit: { type: "percent", value: 20 },
  serviceFields: [],
  bookingFields: [NOTES],
  suggestedServices: [],
};

const LEVEL: Field = { key: "level", label: "سطح شما", type: "select", options: ["مبتدی", "متوسط", "پیشرفته"], required: true };

const P = {
  beauty: {
    ...BASE,
    defaultDuration: 45,
    serviceFields: [{ key: "for", label: "مناسب برای", type: "select", options: ["آقایان", "بانوان", "هر دو"] }],
    bookingFields: [{ key: "notes", label: "مدل یا خواسته‌ی شما (اختیاری)", type: "textarea", placeholder: "مثلاً توضیح مدل یا رنگ دلخواه" }],
  } as Template,
  health: {
    ...BASE,
    serviceLabel: "نوع ویزیت",
    staffLabel: "پزشک",
    staffMode: "required",
    allowAnyStaff: false,
    defaultDuration: 15,
    cancelHours: 12,
    deposit: { type: "fixed", value: 100000 },
    bookingFields: [
      { key: "reason", label: "علت مراجعه", type: "textarea", required: true },
      { key: "visit", label: "نوع مراجعه", type: "select", options: ["اولین مراجعه", "مراجعه مجدد"], required: true },
      { key: "insurance", label: "بیمه", type: "select", options: ["ندارم", "تامین اجتماعی", "سلامت", "نیروهای مسلح", "خدمات درمانی", "تکمیلی / سایر"] },
    ],
    customerNote: "لطفاً ۱۰ دقیقه زودتر مراجعه کنید و مدارک و آزمایش‌های قبلی را همراه داشته باشید.",
  } as Template,
  pet: {
    ...BASE,
    staffLabel: "دامپزشک / گرومر",
    bookingFields: [
      { key: "pet_type", label: "نوع حیوان", type: "select", options: ["سگ", "گربه", "پرنده", "سایر"], required: true },
      { key: "pet_name", label: "نام حیوان", type: "text" },
      NOTES,
    ],
  } as Template,
  car: {
    ...BASE,
    staffLabel: "جایگاه",
    staffMode: "none",
    slotStep: 30,
    defaultDuration: 60,
    deposit: { type: "fixed", value: 100000 },
    bookingFields: [
      { key: "car_model", label: "مدل خودرو", type: "text", required: true, placeholder: "مثلاً پژو ۲۰۶ تیپ ۵" },
      { key: "plate", label: "پلاک (اختیاری)", type: "text" },
      NOTES,
    ],
  } as Template,
  edu: {
    ...BASE,
    serviceLabel: "کلاس / جلسه",
    staffLabel: "مدرس",
    staffMode: "required",
    allowAnyStaff: false,
    slotStep: 30,
    defaultDuration: 60,
    cancelHours: 24,
    deposit: { type: "fixed", value: 200000 },
    bookingFields: [LEVEL, { key: "goal", label: "هدف شما از کلاس", type: "textarea" }],
  } as Template,
  legal: {
    ...BASE,
    serviceLabel: "نوع مشاوره",
    staffLabel: "مشاور",
    staffMode: "required",
    allowAnyStaff: false,
    slotStep: 30,
    cancelHours: 24,
    deposit: { type: "percent", value: 30 },
    bookingFields: [
      { key: "topic", label: "موضوع مشاوره", type: "textarea", required: true },
      { key: "mode", label: "نحوه‌ی جلسه", type: "select", options: ["حضوری", "تلفنی", "آنلاین"], required: true },
    ],
  } as Template,
  home: {
    ...BASE,
    serviceLabel: "نوع خدمت",
    staffLabel: "تکنسین",
    staffMode: "none",
    slotStep: 60,
    defaultDuration: 60,
    leadMinutes: 180,
    cancelHours: 12,
    deposit: { type: "fixed", value: 100000 },
    bookingFields: [{ key: "address", label: "آدرس دقیق", type: "textarea", required: true }, NOTES],
  } as Template,
  sport: {
    ...BASE,
    serviceLabel: "کلاس / جلسه",
    staffLabel: "مربی",
    slotStep: 30,
    defaultDuration: 60,
    bookingFields: [{ ...LEVEL, required: false }, NOTES],
  } as Template,
  creative: {
    ...BASE,
    serviceLabel: "پکیج",
    staffLabel: "هنرمند",
    slotStep: 30,
    defaultDuration: 60,
    cancelHours: 48,
    deposit: { type: "percent", value: 30 },
    bookingFields: [
      { key: "people", label: "تعداد نفرات", type: "number" },
      { key: "concept", label: "ایده یا موضوع", type: "textarea" },
    ],
  } as Template,
  table: {
    ...BASE,
    serviceLabel: "نوع رزرو",
    staffLabel: "میز / سالن",
    slotStep: 30,
    defaultDuration: 90,
    leadMinutes: 30,
    cancelHours: 3,
    deposit: { type: "fixed", value: 50000 },
    bookingFields: [{ key: "guests", label: "تعداد نفرات", type: "number", required: true }, NOTES],
  } as Template,
  general: { ...BASE } as Template,
};

type Preset = keyof typeof P;
const S = (name: string, duration: number, price: number) => ({ name, duration, price });

const list: CategorySeed[] = [];
let n = 0;
function add(group: string, hue: number, preset: Preset, slug: string, name: string, icon: string, over: Partial<Template> = {}) {
  list.push({ slug, name, icon, hue, group, sort: ++n, template: { ...P[preset], ...over } });
}

// ───────────── زیبایی و مراقبت ─────────────
const G1 = "زیبایی و مراقبت";
add(G1, 335, "beauty", "men-barber", "آرایشگاه مردانه", "✂️", {
  staffLabel: "آرایشگر", serviceFields: [], defaultDuration: 30,
  suggestedServices: [S("اصلاح سر", 30, 400000), S("اصلاح سر و صورت", 45, 550000), S("کوتاهی و براشینگ", 45, 600000), S("رنگ مو", 90, 1500000)],
});
add(G1, 335, "beauty", "women-salon", "سالن زنانه", "💇‍♀️", {
  staffLabel: "آرایشگر", serviceFields: [],
  suggestedServices: [S("کوتاهی مو", 45, 800000), S("براشینگ", 40, 600000), S("رنگ ریشه", 90, 2500000), S("مش و هایلایت", 150, 4500000), S("کراتینه", 180, 6000000)],
});
add(G1, 345, "beauty", "bridal-makeup", "آرایش و میکاپ عروس", "👰", {
  staffLabel: "آرتیست", cancelHours: 72, deposit: { type: "percent", value: 30 }, slotStep: 30,
  suggestedServices: [S("میکاپ مهمانی", 90, 3000000), S("میکاپ و شینیون عروس", 240, 15000000), S("تست آرایش", 90, 2000000)],
});
add(G1, 320, "beauty", "nails-lashes", "ناخن و مژه", "💅", {
  staffLabel: "نیل‌آرتیست", serviceFields: [],
  suggestedServices: [S("کاشت ناخن", 120, 2500000), S("ژل‌لاک", 60, 900000), S("لیفت مژه", 60, 1500000), S("اکستنشن مژه", 120, 2800000)],
});
add(G1, 350, "beauty", "skin-care", "پاکسازی پوست و فیشیال", "🧖‍♀️", {
  staffLabel: "کارشناس پوست", serviceFields: [],
  suggestedServices: [S("پاکسازی پوست", 60, 1800000), S("هیدرافیشیال", 75, 3500000), S("میکرونیدلینگ", 60, 4000000)],
});
add(G1, 280, "beauty", "laser", "لیزر موهای زائد", "✨", {
  staffLabel: "اپراتور", serviceFields: [{ key: "area", label: "ناحیه", type: "text" }], deposit: { type: "fixed", value: 200000 },
  suggestedServices: [S("لیزر زیربغل", 15, 600000), S("لیزر پا", 45, 2200000), S("لیزر تمام بدن", 120, 7000000)],
});
add(G1, 10, "beauty", "microblading", "میکروبلیدینگ و تتوی ابرو", "🖊️", {
  staffLabel: "آرتیست", cancelHours: 48, deposit: { type: "fixed", value: 500000 }, serviceFields: [],
  suggestedServices: [S("میکروبلیدینگ ابرو", 120, 8000000), S("لب‌رنگی", 120, 7000000), S("ترمیم و لمس نهایی", 60, 3000000)],
});
add(G1, 20, "beauty", "massage", "ماساژ و ماساژدرمانی", "💆", {
  staffLabel: "ماساژور", serviceFields: [], defaultDuration: 60,
  suggestedServices: [S("ماساژ ریلکسی", 60, 2500000), S("ماساژ سوئدی", 60, 2800000), S("ماساژ ورزشی", 45, 2200000)],
});
add(G1, 175, "table", "spa", "اسپا، سونا و جکوزی", "🧖", {
  serviceLabel: "پکیج", staffLabel: "اتاق", deposit: { type: "percent", value: 30 },
  suggestedServices: [S("سونا و جکوزی ۲ ساعته", 120, 3000000), S("پکیج کامل اسپا", 180, 6500000)],
});
add(G1, 270, "beauty", "tattoo", "تتو و پیرسینگ", "🖋️", {
  staffLabel: "تتوآرتیست", deposit: { type: "fixed", value: 500000 }, cancelHours: 48, serviceFields: [],
  bookingFields: [{ key: "body_part", label: "محل روی بدن", type: "text", required: true }, { key: "notes", label: "ایده یا طرح (اختیاری)", type: "textarea" }],
  suggestedServices: [S("تتوی کوچک", 60, 2500000), S("تتوی متوسط", 180, 8000000), S("پیرسینگ", 30, 1200000)],
});

// ───────────── سلامت و درمان ─────────────
const G2 = "سلامت و درمان";
add(G2, 195, "health", "dentist", "دندانپزشکی", "🦷", {
  staffLabel: "دندانپزشک",
  suggestedServices: [S("ویزیت و مشاوره", 20, 500000), S("جرم‌گیری", 30, 1500000), S("ترمیم (فیلینگ)", 45, 2500000), S("عصب‌کشی", 60, 4500000), S("ویزیت ارتودنسی", 30, 800000)],
});
add(G2, 200, "health", "gp", "پزشک عمومی", "🩺", {
  suggestedServices: [S("ویزیت عمومی", 15, 600000), S("تزریقات و پانسمان", 10, 150000)],
});
add(G2, 210, "health", "dermatology", "متخصص پوست و مو", "🧴", {
  suggestedServices: [S("ویزیت پوست و مو", 15, 1000000), S("تزریق ژل و بوتاکس (مشاوره)", 30, 1500000)],
});
add(G2, 330, "health", "gynecology", "زنان و زایمان", "🤰", {
  suggestedServices: [S("ویزیت زنان", 20, 1100000), S("ویزیت بارداری", 20, 1100000), S("سونوگرافی مطب", 20, 800000)],
});
add(G2, 45, "health", "pediatrics", "کودکان و نوزادان", "👶", {
  suggestedServices: [S("ویزیت کودکان", 15, 900000), S("واکسیناسیون", 10, 300000)],
});
add(G2, 220, "health", "eye", "چشم‌پزشکی و بینایی‌سنجی", "👁️", {
  staffLabel: "چشم‌پزشک / اپتومتریست",
  suggestedServices: [S("معاینه چشم", 20, 900000), S("بینایی‌سنجی", 20, 500000)],
});
add(G2, 165, "health", "physio", "فیزیوتراپی", "🦴", {
  staffLabel: "فیزیوتراپیست", defaultDuration: 45, deposit: { type: "fixed", value: 100000 },
  suggestedServices: [S("جلسه فیزیوتراپی", 45, 1200000), S("کاینزیوتیپ", 30, 800000), S("دردرمانی با سوزن خشک", 30, 1000000)],
});
add(G2, 255, "health", "psychology", "روانشناسی و مشاوره", "🧠", {
  staffLabel: "روانشناس", defaultDuration: 50, slotStep: 30, cancelHours: 24,
  bookingFields: [
    { key: "mode", label: "نحوه‌ی جلسه", type: "select", options: ["حضوری", "آنلاین", "تلفنی"], required: true },
    { key: "visit", label: "نوع مراجعه", type: "select", options: ["اولین جلسه", "جلسه‌ی بعدی"], required: true },
    { key: "reason", label: "موضوع (اختیاری)", type: "textarea" },
  ],
  suggestedServices: [S("جلسه‌ی مشاوره فردی", 50, 1800000), S("مشاوره زوجین", 60, 2400000), S("مشاوره کودک و نوجوان", 50, 1800000)],
});
add(G2, 120, "health", "nutrition", "تغذیه و رژیم‌درمانی", "🥗", {
  staffLabel: "متخصص تغذیه", defaultDuration: 30,
  suggestedServices: [S("ویزیت اول و برنامه‌ریزی", 45, 1200000), S("پیگیری", 20, 600000)],
});
add(G2, 180, "health", "lab", "آزمایشگاه و نمونه‌گیری", "🧪", {
  serviceLabel: "نوع آزمایش", staffLabel: "باجه", staffMode: "none", slotStep: 10, defaultDuration: 10, cancelHours: 2,
  deposit: { type: "none", value: 0 }, customerNote: "برای بعضی آزمایش‌ها ناشتا بودن لازم است؛ لطفاً با آزمایشگاه هماهنگ کنید.",
  bookingFields: [
    { key: "tests", label: "نوع آزمایش‌ها", type: "text", required: true },
    { key: "prescription", label: "نسخه‌ی پزشک دارید؟", type: "select", options: ["بله", "خیر"] },
  ],
  suggestedServices: [S("نمونه‌گیری خون", 10, 0), S("نمونه‌گیری ادرار", 10, 0)],
});
add(G2, 205, "health", "radiology", "رادیولوژی و سونوگرافی", "🩻", {
  serviceLabel: "نوع تصویربرداری", staffLabel: "اتاق", staffMode: "none", slotStep: 15, defaultDuration: 15, cancelHours: 6,
  deposit: { type: "fixed", value: 100000 },
  bookingFields: [
    { key: "exam", label: "نوع تصویربرداری", type: "text", required: true },
    { key: "referral", label: "برگه‌ی ارجاع دارید؟", type: "select", options: ["بله", "خیر"], required: true },
  ],
  suggestedServices: [S("سونوگرافی", 20, 1200000), S("رادیوگرافی", 10, 700000)],
});
add(G2, 150, "health", "speech-therapy", "گفتاردرمانی و کاردرمانی", "🗣️", {
  staffLabel: "درمانگر", defaultDuration: 45, slotStep: 30,
  suggestedServices: [S("جلسه گفتاردرمانی", 45, 1000000), S("جلسه کاردرمانی", 45, 1000000)],
});
add(G2, 100, "health", "traditional-medicine", "طب سنتی و حجامت", "🌿", {
  staffLabel: "طبیب", defaultDuration: 30,
  suggestedServices: [S("ویزیت طب سنتی", 30, 800000), S("حجامت", 45, 1000000)],
});

// ───────────── حیوانات خانگی ─────────────
const G3 = "دامپزشکی و حیوانات خانگی";
add(G3, 28, "pet", "vet", "دامپزشکی", "🐾", {
  staffLabel: "دامپزشک", cancelHours: 6, deposit: { type: "fixed", value: 100000 },
  suggestedServices: [S("معاینه و ویزیت", 20, 700000), S("واکسیناسیون", 15, 600000), S("جراحی و عقیم‌سازی (مشاوره)", 30, 500000)],
});
add(G3, 38, "pet", "pet-grooming", "آرایش و گرومینگ حیوانات", "🐕", {
  staffLabel: "گرومر", defaultDuration: 60, slotStep: 30,
  suggestedServices: [S("شست‌وشو و خشک‌کردن", 60, 800000), S("اصلاح و گرومینگ کامل", 90, 1500000)],
});

// ───────────── خودرو ─────────────
const G4 = "خودرو";
add(G4, 215, "car", "car-wash", "کارواش", "🚿", {
  suggestedServices: [S("روشویی", 30, 300000), S("روشویی و نظافت داخل", 60, 700000), S("بدنه و واکس", 90, 1500000)],
});
add(G4, 225, "car", "mechanic", "تعمیرگاه خودرو", "🔧", {
  serviceLabel: "نوع تعمیر", cancelHours: 12,
  suggestedServices: [S("عیب‌یابی کامپیوتری", 45, 600000), S("سرویس دوره‌ای", 120, 2500000), S("تعمیر ترمز", 90, 1500000)],
});
add(G4, 235, "car", "oil-tire", "تعویض روغن و لاستیک", "🛞", {
  suggestedServices: [S("تعویض روغن و فیلتر", 30, 1200000), S("تعویض لاستیک", 45, 600000), S("بالانس و تنظیم باد", 30, 500000)],
});
add(G4, 245, "car", "detailing", "دتیلینگ، پولیش و نانو", "🚗", {
  slotStep: 60, defaultDuration: 180, cancelHours: 24, deposit: { type: "percent", value: 30 },
  suggestedServices: [S("پولیش بدنه", 240, 6000000), S("نانوسرامیک", 480, 15000000), S("دتیل داخلی", 240, 5000000)],
});
add(G4, 195, "car", "inspection", "معاینه فنی و کارشناسی خودرو", "📋", {
  serviceLabel: "نوع خدمت", deposit: { type: "fixed", value: 100000 },
  suggestedServices: [S("معاینه فنی", 45, 700000), S("کارشناسی خرید خودرو", 60, 1500000)],
});

// ───────────── آموزش ─────────────
const G5 = "آموزش";
add(G5, 262, "edu", "driving-school", "آموزشگاه رانندگی", "🚙", {
  staffLabel: "مربی", bookingFields: [{ key: "stage", label: "مرحله", type: "select", options: ["شروع", "تمرین شهری", "آمادگی آزمون"], required: true }, NOTES],
  suggestedServices: [S("جلسه رانندگی", 60, 800000), S("جلسه شهری", 90, 1200000), S("آمادگی آزمون", 60, 1000000)],
});
add(G5, 160, "edu", "language", "کلاس زبان", "🌍", {
  suggestedServices: [S("جلسه‌ی آزمایشی", 30, 0), S("کلاس خصوصی", 60, 1500000), S("آمادگی آیلتس", 90, 2500000)],
});
add(G5, 290, "edu", "music-lessons", "آموزش موسیقی", "🎵", {
  staffLabel: "استاد", suggestedServices: [S("جلسه خصوصی", 45, 1200000), S("جلسه‌ی آشنایی", 30, 0)],
});
add(G5, 240, "edu", "tutoring", "تدریس خصوصی و مشاوره تحصیلی", "📚", {
  suggestedServices: [S("تدریس خصوصی", 60, 1000000), S("مشاوره تحصیلی", 45, 900000)],
});
add(G5, 300, "edu", "art-class", "کلاس هنر و نقاشی", "🎨", {
  suggestedServices: [S("جلسه‌ی هنر", 90, 800000), S("جلسه خصوصی", 60, 1200000)],
});

// ───────────── مشاوره و حقوقی ─────────────
const G6 = "مشاوره و حقوقی";
add(G6, 42, "legal", "lawyer", "وکیل و مشاوره حقوقی", "⚖️", {
  staffLabel: "وکیل",
  suggestedServices: [S("مشاوره حقوقی", 30, 2000000), S("بررسی پرونده", 60, 4000000)],
});
add(G6, 190, "legal", "translation", "ترجمه رسمی و اسناد", "🌐", {
  staffLabel: "کارشناس", serviceFields: [],
  bookingFields: [{ key: "topic", label: "نوع مدارک", type: "text", required: true }, { key: "mode", label: "نحوه‌ی جلسه", type: "select", options: ["حضوری", "تلفنی"], required: true }],
  suggestedServices: [S("مشاوره ترجمه رسمی", 20, 300000), S("تحویل مدارک", 15, 0)],
});
add(G6, 55, "legal", "accounting", "حسابداری و مشاوره مالیاتی", "🧾", {
  suggestedServices: [S("مشاوره مالیاتی", 45, 1500000), S("جلسه حسابداری", 60, 2000000)],
});
add(G6, 22, "legal", "real-estate", "مشاور املاک", "🏠", {
  serviceLabel: "نوع بازدید", staffLabel: "مشاور",
  suggestedServices: [S("مشاوره خرید و فروش", 30, 0), S("بازدید ملک", 45, 0)],
});
add(G6, 205, "legal", "immigration", "مشاوره مهاجرت و تحصیل", "✈️", {
  suggestedServices: [S("مشاوره اولیه", 30, 1000000), S("بررسی رزومه و پرونده", 60, 3000000)],
});
add(G6, 35, "legal", "business-consulting", "مشاوره کسب‌وکار و برندینگ", "💼", {
  suggestedServices: [S("جلسه استراتژی", 60, 3000000), S("بازبینی برند", 90, 5000000)],
});

// ───────────── خدمات منزل ─────────────
const G7 = "خدمات منزل";
add(G7, 160, "home", "cleaning", "نظافت منزل و محل کار", "🧹", {
  slotStep: 60, defaultDuration: 180,
  suggestedServices: [S("نظافت ۳ ساعته", 180, 2500000), S("نظافت کامل منزل", 360, 5000000)],
});
add(G7, 200, "home", "plumbing", "لوله‌کشی و تاسیسات", "🚰", {
  suggestedServices: [S("بازدید و برآورد", 60, 300000), S("رفع نشتی و تعمیر", 90, 1200000)],
});
add(G7, 50, "home", "electrician", "برق‌کار ساختمان", "💡", {
  suggestedServices: [S("بازدید و عیب‌یابی", 60, 300000), S("تعمیر و تعویض", 90, 1000000)],
});
add(G7, 230, "home", "appliance-repair", "تعمیر لوازم خانگی", "🔌", {
  suggestedServices: [S("بازدید و عیب‌یابی", 60, 400000), S("تعمیر در محل", 90, 1500000)],
});
add(G7, 15, "home", "painter", "نقاشی ساختمان و دکوراسیون", "🖌️", {
  serviceLabel: "نوع کار", suggestedServices: [S("بازدید و برآورد", 60, 0), S("نقاشی یک اتاق", 480, 6000000)],
});
add(G7, 40, "home", "locksmith", "کلیدسازی و قفل", "🔑", {
  leadMinutes: 60, slotStep: 30, suggestedServices: [S("بازگشایی درب", 30, 800000), S("تعویض قفل", 45, 1200000)],
});
add(G7, 130, "home", "garden", "باغبانی و فضای سبز", "🌱", {
  suggestedServices: [S("هرس و مراقبت", 120, 2000000), S("طراحی فضای سبز (بازدید)", 60, 500000)],
});
add(G7, 5, "home", "pest-control", "سمپاشی و دفع آفات", "🐜", {
  suggestedServices: [S("سمپاشی منزل", 90, 2500000), S("سمپاشی محل کار", 120, 4000000)],
});

// ───────────── ورزش ─────────────
const G8 = "ورزش و تناسب اندام";
add(G8, 8, "sport", "gym", "باشگاه و مربی شخصی", "🏋️", {
  suggestedServices: [S("جلسه‌ی آشنایی", 30, 0), S("تمرین با مربی شخصی", 60, 1500000)],
});
add(G8, 195, "sport", "pool", "استخر", "🏊", {
  staffLabel: "خط شنا", staffMode: "optional", slotStep: 60,
  suggestedServices: [S("سانس شنا", 60, 400000), S("کلاس شنا", 60, 900000)],
});
add(G8, 110, "sport", "yoga-pilates", "یوگا و پیلاتس", "🧘", {
  suggestedServices: [S("کلاس گروهی", 60, 500000), S("جلسه خصوصی", 60, 1500000)],
});
add(G8, 140, "table", "sport-court", "رزرو سالن و زمین ورزشی", "⚽", {
  serviceLabel: "نوع سانس", staffLabel: "زمین / سالن", defaultDuration: 60, slotStep: 60,
  bookingFields: [{ key: "players", label: "تعداد نفرات", type: "number" }, NOTES],
  suggestedServices: [S("سانس یک ساعته", 60, 1200000), S("سانس دو ساعته", 120, 2200000)],
});
add(G8, 355, "sport", "martial-arts", "کلاس رزمی و دفاع شخصی", "🥋", {
  suggestedServices: [S("جلسه‌ی آزمایشی", 60, 0), S("کلاس خصوصی", 60, 1200000)],
});

// ───────────── عکاسی و خلاقیت ─────────────
const G9 = "عکاسی و خلاقیت";
add(G9, 300, "creative", "photo-studio", "آتلیه عکاسی", "📸", {
  suggestedServices: [S("عکس پرسنلی", 30, 800000), S("عکس خانوادگی", 90, 3500000), S("آتلیه کودک", 90, 3000000)],
});
add(G9, 310, "creative", "recording-studio", "استودیو ضبط و پادکست", "🎙️", {
  staffLabel: "استودیو", suggestedServices: [S("ضبط ساعتی", 60, 1200000), S("ضبط پادکست", 120, 2200000)],
});
add(G9, 285, "creative", "video-production", "فیلمبرداری و تدوین", "🎬", {
  suggestedServices: [S("جلسه هماهنگی", 30, 0), S("فیلمبرداری نیم‌روز", 240, 8000000)],
});

// ───────────── رزرو و سرگرمی ─────────────
const G10 = "رزرو و سرگرمی";
add(G10, 25, "table", "restaurant", "رستوران و کافه (رزرو میز)", "🍽️", {
  staffLabel: "میز", suggestedServices: [S("رزرو میز", 90, 0), S("رزرو جشن تولد", 150, 0)],
});
add(G10, 265, "table", "escape-room", "اتاق فرار و بازی", "🗝️", {
  staffLabel: "اتاق", defaultDuration: 75, slotStep: 30, deposit: { type: "percent", value: 30 },
  suggestedServices: [S("اتاق فرار ۷۵ دقیقه‌ای", 75, 3000000)],
});
add(G10, 185, "table", "coworking", "فضای کار اشتراکی و اتاق جلسه", "🪑", {
  staffLabel: "اتاق / میز", defaultDuration: 60, slotStep: 30,
  suggestedServices: [S("اتاق جلسه ساعتی", 60, 600000), S("میز اختصاصی روزانه", 480, 800000)],
});

// ───────────── سایر ─────────────
const G11 = "سایر";
add(G11, 70, "general", "tailor", "خیاطی و مزون", "🧵", {
  staffLabel: "خیاط", defaultDuration: 30,
  suggestedServices: [S("اندازه‌گیری و مشاوره", 30, 0), S("پرو لباس", 30, 0)],
});
add(G11, 215, "general", "optician", "عینک‌سازی", "👓", {
  staffLabel: "اپتومتریست", deposit: { type: "none", value: 0 },
  suggestedServices: [S("معاینه و انتخاب فریم", 30, 0), S("تحویل عینک", 15, 0)],
});
add(G11, 90, "general", "e-services", "دفاتر خدمات الکترونیک", "🏢", {
  staffLabel: "باجه", staffMode: "none", defaultDuration: 15, slotStep: 15, deposit: { type: "none", value: 0 },
  suggestedServices: [S("ثبت‌نام و دریافت خدمت", 15, 0)],
});
add(G11, 250, "general", "general", "نوبت‌دهی عمومی (سایر مشاغل)", "📅", {
  staffLabel: "مسئول", suggestedServices: [],
});

export const CATEGORY_SEEDS: CategorySeed[] = list;
