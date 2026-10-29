-- Public CV rows for the editor API. Shared project: this file only creates
-- public.cv_data. It does not change any other table, policy, extension, or
-- config. Writes are service-role only (RLS bypass). anon/authenticated can
-- select published rows.

create table if not exists public.cv_data (
  lang text primary key check (lang in ('pt', 'en')),
  data jsonb not null,
  published boolean default true,
  updated_at timestamptz default now()
);

alter table public.cv_data enable row level security;

revoke all on table public.cv_data from anon, authenticated;
grant select on table public.cv_data to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'cv_data'
      and policyname = 'cv_data_select_published'
  ) then
    create policy cv_data_select_published
      on public.cv_data
      for select
      to anon, authenticated
      using (published);
  end if;
end
$$;

create or replace function public.cv_set_cv_data_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'cv_set_cv_data_updated_at'
      and tgrelid = 'public.cv_data'::regclass
  ) then
    create trigger cv_set_cv_data_updated_at
      before update on public.cv_data
      for each row
      execute function public.cv_set_cv_data_updated_at();
  end if;
end
$$;
