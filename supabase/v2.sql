-- ───────────── نسخه‌ی ۲: امتیاز و نظر، آلبوم نمونه‌کار، تبلیغات ─────────────
-- همه‌ی دستورها قابل اجرای دوباره هستند.

-- امتیاز کسب‌وکارها (میانگین، تعداد و امتیاز رتبه‌بندی با پیش‌فرض ۳٫۵)
alter table businesses add column if not exists rating_avg   numeric(3, 2) not null default 0;
alter table businesses add column if not exists rating_count int           not null default 0;
alter table businesses add column if not exists rating_score numeric(4, 3) not null default 3.5;
create index if not exists businesses_rank_idx on businesses (status, rating_score desc);

-- نظرها: هر نوبت فقط یک نظر
create table if not exists reviews (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references businesses (id) on delete cascade,
  user_id        uuid not null references users (id) on delete cascade,
  appointment_id uuid not null unique references appointments (id) on delete cascade,
  rating         int  not null check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  created_at     timestamptz not null default now()
);
create index if not exists reviews_business_idx on reviews (business_id, created_at desc);
alter table reviews enable row level security;
grant all on reviews to service_role;

-- آلبوم نمونه‌کار (برای شغل‌هایی که مدیر فعال کند)
alter table categories add column if not exists portfolio boolean not null default false;
update categories set portfolio = true where group_name in ('زیبایی و مراقبت', 'خودرو', 'خدمات منزل', 'عکاسی و خلاقیت');

create table if not exists portfolio_items (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  image_url   text not null,
  path        text,
  caption     text check (char_length(caption) <= 200),
  sort        int  not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists portfolio_business_idx on portfolio_items (business_id, sort, created_at);
alter table portfolio_items enable row level security;
grant all on portfolio_items to service_role;

-- محل ذخیره‌ی عکس‌ها (عمومی برای نمایش؛ آپلود فقط از سرور)
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;

-- تبلیغات
create table if not exists ads (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid references businesses (id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 80),
  text        text check (char_length(text) <= 200),
  image_url   text,
  link_url    text,
  city        text,
  category_id uuid references categories (id) on delete set null,
  status      text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'expired')),
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_by  uuid references users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists ads_active_idx on ads (status, ends_at);
alter table ads enable row level security;
grant all on ads to service_role;

create table if not exists ad_payments (
  id           uuid primary key default gen_random_uuid(),
  ad_id        uuid not null references ads (id) on delete cascade,
  business_id  uuid references businesses (id) on delete set null,
  days         int  not null check (days > 0),
  amount_toman int  not null check (amount_toman > 0),
  gateway      text not null default 'zarinpal' check (gateway in ('zarinpal', 'mock')),
  authority    text not null unique,
  ref_id       text,
  card_pan     text,
  status       text not null default 'initiated' check (status in ('initiated', 'paid', 'failed')),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
alter table ad_payments enable row level security;
grant all on ad_payments to service_role;
