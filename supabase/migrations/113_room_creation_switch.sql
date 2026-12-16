-- 113_room_creation_switch.sql
-- Room creation opens from the admin (owner's request, 16 Dec 2026): until
-- every country has announced its entry, players cannot create rooms; the
-- site shows «Σύντομα» on every create button. Joining existing rooms is
-- unchanged.
--
-- * site_settings: one row, room_creation_open (closed by default).
-- * set_room_creation_open(bool): super admins only.
-- * rooms_creation_gate: before insert on rooms. A signed-in caller
--   (auth.uid() set, the anonymous player accounts included) who is not a
--   super admin cannot create a room while it is closed. This covers the
--   create_room_with_password RPC and a direct insert (rooms_insert policy)
--   alike. Service role and maintenance (no auth.uid()) are not gated.
-- * The site reads the switch from site.json (publish-content), so the home
--   page makes no extra request; the admin switch publishes right after.
-- Rollback: supabase/rollbacks/113_room_creation_switch_rollback.sql.

create table if not exists public.site_settings (
  id                 boolean primary key default true check (id),
  room_creation_open boolean not null default false,
  updated_at         timestamptz not null default now(),
  updated_by         uuid
);
insert into public.site_settings (id) values (true) on conflict (id) do nothing;

alter table public.site_settings enable row level security;
drop policy if exists site_settings_admin_read on public.site_settings;
create policy site_settings_admin_read on public.site_settings
  for select to authenticated using (is_super_admin());
revoke all on public.site_settings from anon;
grant select on public.site_settings to authenticated;

create or replace function public.set_room_creation_open(p_open boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not is_super_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update site_settings
     set room_creation_open = coalesce(p_open, false), updated_at = now(), updated_by = auth.uid()
   where id;
  return coalesce(p_open, false);
end;
$$;
revoke execute on function public.set_room_creation_open(boolean) from public, anon;
grant execute on function public.set_room_creation_open(boolean) to authenticated, service_role;

create or replace function public.rooms_creation_gate()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
     and not coalesce((select room_creation_open from site_settings where id), false)
     and not is_super_admin() then
    raise exception 'room_creation_closed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.rooms_creation_gate() from public, anon, authenticated;

drop trigger if exists rooms_creation_gate on public.rooms;
create trigger rooms_creation_gate before insert on public.rooms
  for each row execute function public.rooms_creation_gate();
