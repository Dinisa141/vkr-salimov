-- 001_init.sql

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('student', 'parent', 'tutor');
  end if;
end$$;

create table if not exists users (
  id bigserial primary key,
  email text not null unique,
  password_hash text not null,
  role user_role not null,
  name text,
  city text,
  created_at timestamptz not null default now()
);

create table if not exists session (
  sid varchar not null primary key,
  sess json not null,
  expire timestamptz not null
);

create index if not exists idx_session_expire on session(expire);

create table if not exists student_profiles (
  user_id bigint primary key references users(id) on delete cascade,
  goals text,
  preferred_format text check (preferred_format in ('online','offline','any')) default 'any',
  preferred_city text,
  preferred_subjects text[] default '{}'
);

create table if not exists parent_profiles (
  user_id bigint primary key references users(id) on delete cascade
);

create table if not exists children (
  id bigserial primary key,
  parent_user_id bigint not null references users(id) on delete cascade,
  name text not null,
  birth_year int
);

create table if not exists tutor_profiles (
  user_id bigint primary key references users(id) on delete cascade,
  full_name text not null,
  experience_years int not null default 0,
  formats text not null check (formats in ('online','offline','both')) default 'online',
  about text,
  about_full text,
  price int not null default 1000,
  rating numeric(2,1) not null default 0,
  city text
);

create table if not exists tutor_subjects (
  tutor_user_id bigint not null references tutor_profiles(user_id) on delete cascade,
  subject text not null,
  primary key (tutor_user_id, subject)
);

create table if not exists reviews (
  id bigserial primary key,
  tutor_user_id bigint not null references tutor_profiles(user_id) on delete cascade,
  author_name text not null,
  rating int not null check (rating between 1 and 5),
  text text not null,
  created_at timestamptz not null default now()
);

-- Availability slots: 1-hour slots
do $$
begin
  if not exists (select 1 from pg_type where typname = 'slot_status') then
    create type slot_status as enum ('free','busy');
  end if;
end$$;

create table if not exists availability_slots (
  id bigserial primary key,
  tutor_user_id bigint not null references tutor_profiles(user_id) on delete cascade,
  start_ts timestamptz not null,
  end_ts timestamptz not null,
  status slot_status not null default 'free',
  unique (tutor_user_id, start_ts)
);

do $$
begin
  if not exists (select 1 from pg_type where typname = 'lesson_status') then
    create type lesson_status as enum ('booked','cancelled');
  end if;
end$$;

create table if not exists lessons (
  id bigserial primary key,
  tutor_user_id bigint not null references tutor_profiles(user_id) on delete cascade,
  student_user_id bigint references users(id) on delete set null,
  child_id bigint references children(id) on delete set null,
  slot_id bigint references availability_slots(id) on delete set null,
  start_ts timestamptz not null,
  end_ts timestamptz not null,
  status lesson_status not null default 'booked',
  cancel_reason text,
  created_at timestamptz not null default now()
);

