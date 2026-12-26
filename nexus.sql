create table if not exists public.nexus (
  id text primary key,
  payload jsonb not null,
  revision integer not null default 0,
  expires bigint
);
alter table public.nexus enable row level security;
revoke all on public.nexus from public, anon, authenticated;
grant select, insert, update, delete on public.nexus to service_role;
