begin;

create schema if not exists nexus_private;
revoke all on schema nexus_private from public, anon, authenticated;
grant usage on schema nexus_private to service_role;

create table if not exists nexus_private.records (
  id text not null,
  kind text not null,
  position bigint not null,
  payload jsonb not null,
  primary key (kind, id)
) partition by list (kind);

create table if not exists nexus_private.finance partition of nexus_private.records
  for values in ('Account', 'Income', 'Expense', 'Budget', 'Saving', 'Investment',
                 'Watchlist', 'Asset', 'Debt', 'Bill', 'Subscription', 'Wishlist');
create table if not exists nexus_private.productivity partition of nexus_private.records
  for values in ('Task', 'Project', 'Inbox', 'Reminder', 'Focus', 'Travel');
create table if not exists nexus_private.calendar partition of nexus_private.records
  for values in ('Event', 'Appointment', 'Block', 'Birthday');
create table if not exists nexus_private.notes partition of nexus_private.records
  for values in ('Note', 'Document', 'Personal file');
create table if not exists nexus_private.automations partition of nexus_private.records
  for values in ('Rule');
create table if not exists nexus_private.other_records partition of nexus_private.records default;
alter table nexus_private.records enable row level security;
revoke all on nexus_private.records from public, anon, authenticated;
grant select, insert, update, delete on nexus_private.records to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('nexus-attachments', 'nexus-attachments', false, 3000000)
on conflict (id) do nothing;

create or replace function public.nexus_read_workspace()
returns jsonb language sql stable set search_path = ''
as $$
  select case when payload ? 'records' then payload else
    payload || jsonb_build_object('records', coalesce(
      (select jsonb_agg(payload order by position) from nexus_private.records),
      '[]'::jsonb
    )) end
  from public.nexus where id = 'workspace';
$$;

create or replace function public.nexus_save_workspace(expected integer, snapshot jsonb)
returns integer language plpgsql set search_path = ''
as $$
declare
  next_revision integer := expected + 1;
  metadata jsonb := (snapshot - 'records') || jsonb_build_object('version', next_revision);
begin
  if expected = 0 then
    insert into public.nexus (id, revision, payload)
    values ('workspace', next_revision, metadata)
    on conflict (id) do nothing;
  else
    update public.nexus set revision = next_revision, payload = metadata
    where id = 'workspace' and revision = expected;
  end if;
  if not found then return null; end if;

  insert into nexus_private.records as existing (id, kind, position, payload)
  select record->>'id', record->>'kind', position, record
    from jsonb_array_elements(snapshot->'records') with ordinality as records(record, position)
  on conflict (kind, id) do update
    set position = excluded.position, payload = excluded.payload
    where (existing.kind, existing.position, existing.payload)
      is distinct from (excluded.kind, excluded.position, excluded.payload);

  delete from nexus_private.records r where not exists (
    select 1 from jsonb_array_elements(snapshot->'records') entry
    where entry->>'id' = r.id and entry->>'kind' = r.kind
  );
  return next_revision;
end;
$$;

revoke all on function public.nexus_read_workspace() from public, anon, authenticated;
revoke all on function public.nexus_save_workspace(integer, jsonb) from public, anon, authenticated;
grant execute on function public.nexus_read_workspace() to service_role;
grant execute on function public.nexus_save_workspace(integer, jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
