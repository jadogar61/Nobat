-- ───────────── نسخه‌ی ۳: پیامک یادآوری نیم‌ساعت قبل از نوبت ─────────────
alter table businesses   add column if not exists reminder_enabled boolean not null default true;
alter table businesses   add column if not exists reminder_text    text check (char_length(reminder_text) <= 300);
alter table appointments add column if not exists reminder_sent_at timestamptz;
create index if not exists appointments_reminder_idx on appointments (starts_at) where status = 'confirmed' and reminder_sent_at is null;
