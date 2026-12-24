-- ───────────── نسخه‌ی ۴: اعتبار پیامک یادآوری (پیش‌پرداخت) ─────────────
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
