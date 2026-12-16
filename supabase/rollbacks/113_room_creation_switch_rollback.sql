-- Rollback of 113_room_creation_switch.sql: rooms open to everyone again.
drop trigger if exists rooms_creation_gate on public.rooms;
drop function if exists public.rooms_creation_gate();
drop function if exists public.set_room_creation_open(boolean);
drop table if exists public.site_settings;
