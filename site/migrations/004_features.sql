-- Избранные репетиторы
create table if not exists favorite_tutors (
  user_id bigint not null references users(id) on delete cascade,
  tutor_user_id bigint not null references tutor_profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, tutor_user_id)
);

-- Сообщения между пользователями
create table if not exists messages (
  id bigserial primary key,
  from_user_id bigint not null references users(id) on delete cascade,
  to_user_id bigint not null references users(id) on delete cascade,
  lesson_id bigint references lessons(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_to_user on messages(to_user_id, created_at desc);
create index if not exists idx_messages_pair on messages(
  least(from_user_id, to_user_id),
  greatest(from_user_id, to_user_id),
  created_at desc
);

-- Напоминания о занятиях (чат-бот)
create table if not exists lesson_reminders (
  lesson_id bigint primary key references lessons(id) on delete cascade,
  sent_at timestamptz not null default now()
);

-- Администратор
alter table users add column if not exists is_admin boolean not null default false;
