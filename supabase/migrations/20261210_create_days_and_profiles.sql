-- Applied to the Skip Supabase project on 10 December 2026. Kept here as the record of the database set-up.

-- One row per logged day per user. A deleted day is kept as a tombstone so other devices learn about the deletion.
create table public.days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  entry jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- One row per user: app settings and the moment they consented to storing their log.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.days enable row level security;
alter table public.profiles enable row level security;

-- Each signed-in user can read and change only their own rows.
create policy "Users read own days" on public.days for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own days" on public.days for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own days" on public.days for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own days" on public.days for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete own profile" on public.profiles for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.days from anon;
revoke all on public.profiles from anon;

-- Lets a signed-in user delete their own account. Deleting the auth user removes their days and
-- profile through the cascades above. Supabase's linter flags this function because it runs with
-- elevated rights; that is intended, and it can only ever delete the caller's own account.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.delete_account() from public;
revoke all on function public.delete_account() from anon;
grant execute on function public.delete_account() to authenticated;
