-- نوبت‌یار — اسکیمای پایگاه داده (PostgreSQL / Supabase)
-- در SQL Editor سوپابیس یک‌بار اجرا کنید.
-- نکته: همه‌ی دسترسی‌ها از سمت سرور و با service-role انجام می‌شود؛
-- RLS فعال است و هیچ policy ی برای anon تعریف نشده، پس کلاینت مستقیم به جدول‌ها دسترسی ندارد.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ───────────── تنظیمات سراسری ─────────────
create table if not exists settings (
  key   text primary key,
  value jsonb not null
);
insert into settings (key, value) values ('commission_percent', '5') on conflict do nothing;

-- ───────────── کاربران و OTP ─────────────
create table if not exists users (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null unique,
  name       text,
  role       text not null default 'customer' check (role in ('customer', 'owner', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists otps (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null,
  code_hash  text not null,
  expires_at timestamptz not null,
  attempts   int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists otps_phone_idx on otps (phone, created_at desc);

-- ───────────── دسته‌های شغلی (هر دسته «قالب» خودش را دارد) ─────────────
create table if not exists categories (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  name       text not null,
  icon       text not null default '✨',
  hue        int  not null default 250,
  group_name text not null default 'سایر',
  sort       int  not null default 0,
  is_active  boolean not null default true,
  template   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ───────────── کسب‌وکارها ─────────────
create table if not exists businesses (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references users (id) on delete restrict,
  category_id        uuid not null references categories (id) on delete restrict,
  slug               text not null unique,
  name               text not null,
  description        text,
  phone              text,
  city               text,
  address            text,
  lat                double precision,
  lng                double precision,
  cover_url          text,
  logo_url           text,
  iban               text,
  iban_owner_name    text,
  status             text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  commission_percent numeric(5, 2),                       -- null = استفاده از کمیسیون سراسری
  deposit_type       text not null default 'none' check (deposit_type in ('none', 'fixed', 'percent')),
  deposit_value      int  not null default 0 check (deposit_value >= 0),
  cancel_hours       int  not null default 6 check (cancel_hours >= 0),
  refund_policy      text not null default 'refund' check (refund_policy in ('refund', 'forfeit')),
  created_at         timestamptz not null default now()
);
create index if not exists businesses_category_idx on businesses (category_id, status);
create index if not exists businesses_owner_idx on businesses (owner_id);

-- ───────────── خدمات و پرسنل ─────────────
create table if not exists services (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references businesses (id) on delete cascade,
  name          text not null,
  description   text,
  duration_min  int  not null check (duration_min between 5 and 720),
  price         int  not null default 0 check (price >= 0),   -- تومان
  deposit_type  text check (deposit_type in ('none', 'fixed', 'percent')), -- null = ارث‌بری از کسب‌وکار
  deposit_value int  not null default 0 check (deposit_value >= 0),
  attributes    jsonb not null default '{}'::jsonb,           -- فیلدهای اختصاصی قالب شغل
  is_active     boolean not null default true,
  sort          int not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists services_business_idx on services (business_id);

create table if not exists staff (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name        text not null,
  title       text,
  avatar_url  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists staff_business_idx on staff (business_id);

create table if not exists staff_services (
  staff_id   uuid not null references staff (id) on delete cascade,
  service_id uuid not null references services (id) on delete cascade,
  primary key (staff_id, service_id)
);

-- ───────────── ساعات کاری و تعطیلی ─────────────
-- weekday: 0=شنبه ... 6=جمعه ؛ staff_id خالی = ساعات کل مجموعه
create table if not exists working_hours (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  staff_id    uuid references staff (id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),
  start_time  time not null,
  end_time    time not null,
  check (end_time > start_time)
);
create index if not exists working_hours_business_idx on working_hours (business_id);

create table if not exists time_off (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  staff_id    uuid references staff (id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  reason      text,
  check (ends_at > starts_at)
);
create index if not exists time_off_business_idx on time_off (business_id, starts_at);

-- ───────────── نوبت‌ها ─────────────
create table if not exists appointments (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references businesses (id) on delete cascade,
  service_id      uuid not null references services (id) on delete restrict,
  staff_id        uuid not null references staff (id) on delete restrict,
  customer_id     uuid not null references users (id) on delete restrict,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  status          text not null default 'pending_payment'
                  check (status in ('pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired')),
  price           int not null default 0,
  deposit_amount  int not null default 0,
  extra           jsonb not null default '{}'::jsonb,         -- پاسخ فیلدهای رزرو (طبق قالب)
  customer_note   text,
  hold_expires_at timestamptz,
  cancel_reason   text,
  cancelled_at    timestamptz,
  created_at      timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists appointments_business_time_idx on appointments (business_id, starts_at);
create index if not exists appointments_customer_idx on appointments (customer_id, starts_at desc);

-- جلوگیری قطعی از رزرو هم‌زمان: یک پرسنل در یک بازه فقط یک نوبت فعال دارد
alter table appointments drop constraint if exists appointments_no_overlap;
alter table appointments add constraint appointments_no_overlap
  exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending_payment', 'confirmed'));

-- ───────────── پرداخت‌ها (با سهم پلتفرم و کسب‌وکار) ─────────────
create table if not exists payments (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null references appointments (id) on delete cascade,
  business_id     uuid not null references businesses (id) on delete restrict,
  gateway         text not null default 'zarinpal' check (gateway in ('zarinpal', 'mock')),
  authority       text not null unique,
  ref_id          text,
  card_pan        text,
  amount_toman    int not null check (amount_toman > 0),
  commission_percent numeric(5, 2) not null default 0,
  platform_share  int not null default 0,
  business_share  int not null default 0,
  status          text not null default 'initiated'
                  check (status in ('initiated', 'paid', 'failed', 'refund_pending', 'refunded')),
  refund_amount   int not null default 0,
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  refunded_at     timestamptz
);
create index if not exists payments_business_idx on payments (business_id, created_at desc);
create index if not exists payments_status_idx on payments (status);

-- ───────────── رزرو اتمیک ─────────────
-- نگهدارنده‌های منقضی را آزاد می‌کند و نوبت را درج می‌کند.
-- در صورت تداخل، خطای 23P01 برمی‌گردد.
create or replace function create_appointment(
  p_business uuid, p_service uuid, p_staff uuid, p_customer uuid,
  p_starts timestamptz, p_ends timestamptz,
  p_price int, p_deposit int,
  p_extra jsonb, p_note text, p_hold_minutes int
) returns appointments
language plpgsql
set search_path = public
as $$
declare
  r appointments;
begin
  update appointments
     set status = 'expired'
   where status = 'pending_payment' and hold_expires_at < now();

  insert into appointments (
    business_id, service_id, staff_id, customer_id, starts_at, ends_at,
    price, deposit_amount, extra, customer_note, status, hold_expires_at
  ) values (
    p_business, p_service, p_staff, p_customer, p_starts, p_ends,
    p_price, p_deposit, coalesce(p_extra, '{}'::jsonb), p_note,
    case when p_deposit > 0 then 'pending_payment' else 'confirmed' end,
    case when p_deposit > 0 then now() + make_interval(mins => p_hold_minutes) else null end
  ) returning * into r;

  return r;
end;
$$;

-- فقط سرور (service_role) اجازه‌ی صدا زدن تابع رزرو را دارد
revoke all on function create_appointment(uuid, uuid, uuid, uuid, timestamptz, timestamptz, int, int, jsonb, text, int) from public, anon, authenticated;
grant execute on function create_appointment(uuid, uuid, uuid, uuid, timestamptz, timestamptz, int, int, jsonb, text, int) to service_role;

-- ───────────── امنیت: RLS روشن، بدون policy ─────────────
alter table settings        enable row level security;
alter table users           enable row level security;
alter table otps            enable row level security;
alter table categories      enable row level security;
alter table businesses      enable row level security;
alter table services        enable row level security;
alter table staff           enable row level security;
alter table staff_services  enable row level security;
alter table working_hours   enable row level security;
alter table time_off        enable row level security;
alter table appointments    enable row level security;
alter table payments        enable row level security;

-- ───────────── اشتراک کسب‌وکارها ─────────────
alter table businesses add column if not exists subscription_ends_at timestamptz;

create table if not exists subscription_payments (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses (id) on delete cascade,
  plan_months  int  not null check (plan_months in (1, 3, 6, 12)),
  amount_toman int  not null check (amount_toman > 0),
  gateway      text not null default 'zarinpal' check (gateway in ('zarinpal', 'mock')),
  authority    text not null unique,
  ref_id       text,
  card_pan     text,
  status       text not null default 'initiated' check (status in ('initiated', 'paid', 'failed')),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
create index if not exists subscription_payments_business_idx on subscription_payments (business_id, created_at desc);
alter table subscription_payments enable row level security;
grant all on subscription_payments to service_role;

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

alter table businesses   add column if not exists reminder_enabled boolean not null default true;
alter table businesses   add column if not exists reminder_text    text check (char_length(reminder_text) <= 300);
alter table appointments add column if not exists reminder_sent_at timestamptz;
create index if not exists appointments_reminder_idx on appointments (starts_at) where status = 'confirmed' and reminder_sent_at is null;

alter table businesses add column if not exists sms_credits int not null default 0 check (sms_credits >= 0);

create table if not exists sms_payments (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses (id) on delete cascade,
  sms_count    int  not null check (sms_count > 0),
  amount_toman int  not null check (amount_toman > 0),
  gateway      text not null default 'zarinpal' check (gateway in ('zarinpal', 'mock')),
  authority    text not null unique,
  ref_id       text,
  card_pan     text,
  status       text not null default 'initiated' check (status in ('initiated', 'paid', 'failed')),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
alter table sms_payments enable row level security;
grant all on sms_payments to service_role;

-- کم کردن یک پیامک از اعتبار (اتمی؛ اگر اعتبار نبود false)
create or replace function take_sms_credit(p_business uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update businesses set sms_credits = sms_credits - 1 where id = p_business and sms_credits > 0 returning true into ok;
  return coalesce(ok, false);
end $$;

-- اضافه کردن اعتبار بعد از پرداخت موفق
create or replace function add_sms_credits(p_business uuid, p_count int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update businesses set sms_credits = sms_credits + p_count where id = p_business;
end $$;

revoke all on function take_sms_credit(uuid) from public, anon, authenticated;
revoke all on function add_sms_credits(uuid, int) from public, anon, authenticated;
grant execute on function take_sms_credit(uuid) to service_role;
grant execute on function add_sms_credits(uuid, int) to service_role;
-- نوبت تو — نسخه ۵: عکس‌های محیط کار (گالری). لوگو، کاور، lat و lng از قبل وجود دارند.
alter table businesses add column if not exists photos jsonb not null default '[]'::jsonb;
-- نوبت تو — نسخه ۶: اجازه‌ی درگاه bitpay در جدول‌های پرداخت
do $$
declare t text; c record;
begin
  foreach t in array array['payments','subscription_payments','ad_payments','sms_payments'] loop
    for c in
      select conname from pg_constraint
      where conrelid = format('public.%I', t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%gateway%'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (gateway in (''zarinpal'',''mock'',''bitpay''))', t, t || '_gateway_check');
  end loop;
end $$;
-- نوبت تو — نسخه ۷: ثبت واریزهای تسویه به صاحبان کسب‌وکار
create table if not exists settlements (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses (id) on delete restrict,
  amount_toman int not null check (amount_toman > 0),
  ref          text,
  note         text,
  paid_at      timestamptz not null default now()
);
create index if not exists settlements_business_idx on settlements (business_id, paid_at desc);
alter table settlements enable row level security;
grant all on settlements to service_role;
