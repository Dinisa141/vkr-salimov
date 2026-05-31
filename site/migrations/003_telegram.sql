alter table users add column if not exists telegram_id bigint unique;

create index if not exists idx_users_telegram_id on users(telegram_id) where telegram_id is not null;
