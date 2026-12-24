-- نوبت تو — نسخه ۵: عکس‌های محیط کار (گالری). لوگو، کاور، lat و lng از قبل وجود دارند.
alter table businesses add column if not exists photos jsonb not null default '[]'::jsonb;
