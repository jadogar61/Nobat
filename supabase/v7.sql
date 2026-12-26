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
