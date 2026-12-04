-- Rollback of 112: no hand-over (hosts already moved stay where they are).
drop trigger if exists trg_hand_over_host on public.players;
drop function if exists public.hand_over_host();
