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
