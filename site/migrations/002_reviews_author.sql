alter table reviews add column if not exists author_user_id bigint references users(id) on delete set null;

create unique index if not exists reviews_tutor_author_uidx
  on reviews (tutor_user_id, author_user_id)
  where author_user_id is not null;
