-- Encrypted backups, one row per user. See docs/design/encrypted-sync.md.
-- Binary values are base64 text. The server never receives the passphrase or the data key unwrapped.
create table public.daymark_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision bigint not null,
  wrapped_key text not null check (length(wrapped_key) <= 128),
  salt text not null check (length(salt) <= 64),
  iterations integer not null check (iterations >= 600000),
  iv text not null check (length(iv) <= 32),
  ciphertext text not null check (length(ciphertext) <= 10000000),
  updated_at timestamptz not null
);

-- The server, not the browser, chooses the revision. It is based on the clock so that
-- a row deleted and created again never repeats a number a device has already seen.
create function public.daymark_backups_stamp() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := (extract(epoch from clock_timestamp()) * 1000000)::bigint;
  if tg_op = 'UPDATE' then
    new.revision := greatest(new.revision, old.revision + 1);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger daymark_backups_stamp
  before insert or update on public.daymark_backups
  for each row execute function public.daymark_backups_stamp();

alter table public.daymark_backups enable row level security;

revoke all on table public.daymark_backups from anon, authenticated;
grant select, insert, update, delete on table public.daymark_backups to authenticated;

create policy "Read own backup" on public.daymark_backups
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own backup" on public.daymark_backups
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Replace own backup" on public.daymark_backups
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own backup" on public.daymark_backups
  for delete to authenticated using ((select auth.uid()) = user_id);
