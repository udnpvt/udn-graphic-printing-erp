-- UDN Graphic & Printing ERP - Supabase cloud foundation
-- Run this once in a NEW Supabase project's SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.erp_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id)
);

alter table public.erp_snapshots enable row level security;
grant select, insert, update, delete on public.erp_snapshots to authenticated;

create policy "erp_snapshots_select_own"
on public.erp_snapshots for select to authenticated
using (auth.uid() = owner_id);

create policy "erp_snapshots_insert_own"
on public.erp_snapshots for insert to authenticated
with check (auth.uid() = owner_id);

create policy "erp_snapshots_update_own"
on public.erp_snapshots for update to authenticated
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "erp_snapshots_delete_own"
on public.erp_snapshots for delete to authenticated
using (auth.uid() = owner_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_erp_snapshots_updated_at on public.erp_snapshots;
create trigger set_erp_snapshots_updated_at
before update on public.erp_snapshots
for each row execute function public.set_updated_at();

-- Enable Realtime for PC/phone synchronization.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'erp_snapshots'
  ) then
    alter publication supabase_realtime add table public.erp_snapshots;
  end if;
end $$;
