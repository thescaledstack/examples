create table if not exists orders (
  id bigserial primary key,
  user_id text not null,
  total numeric(12,2) not null,
  created_at timestamptz not null default now()
);
