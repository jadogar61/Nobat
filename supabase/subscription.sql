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
