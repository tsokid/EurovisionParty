-- 112: the host leaves the lobby → the room gets a new host (owner's
-- choice, 4 Dec 2026). Before, only the host could start the party
-- (advance_room_phase), and the owner's phase buttons (set_game_phase) do
-- not move lobby rooms, so a room whose host left the lobby was stuck.
--
-- When the host's status leaves 'active' ('away': the tab closed, or
-- 'exited') while the room is still in the lobby, the active player who has
-- waited longest (joined_at, then id) becomes the host: players.is_host
-- moves, and rooms.host_id / host_name follow, so every rule keyed on the
-- room's host (advance_room_phase, players_guard_client_write's is_host on
-- a rejoin, the tie-break host) agrees. With nobody else active, nothing
-- changes. After the lobby the host keeps the role: the owner drives the
-- phases, and the tie-break screens already fall back to the guests.
-- A returning former host is an ordinary player.
--
-- SECURITY DEFINER: clients may not change is_host
-- (players_guard_client_write); inside the definer it lets the change pass.
-- The trigger fires only on a change of status, so its own is_host updates
-- do not fire it again.
-- Rollback: supabase/rollbacks/112_host_hand_over_rollback.sql.

create or replace function public.hand_over_host()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_next public.players%rowtype;
begin
  if not exists (select 1 from public.rooms where id = new.room_id and phase = 'lobby') then
    return null;
  end if;
  select * into v_next
    from public.players
   where room_id = new.room_id and id <> new.id and status = 'active'
   order by joined_at, id
   limit 1;
  if v_next.id is null then
    return null;
  end if;
  update public.players set is_host = false where id = new.id;
  update public.players set is_host = true where id = v_next.id;
  update public.rooms set host_id = v_next.user_id, host_name = v_next.name where id = new.room_id;
  return null;
end $$;

revoke execute on function public.hand_over_host() from public, anon, authenticated;

drop trigger if exists trg_hand_over_host on public.players;
create trigger trg_hand_over_host
  after update of status on public.players
  for each row
  when (old.is_host and old.status = 'active' and new.status <> 'active')
  execute function public.hand_over_host();
