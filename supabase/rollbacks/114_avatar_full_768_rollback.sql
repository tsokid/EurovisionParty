-- Rollback 114: back to 512px-only names. Fails while a row uses a -768 file
-- (replace those pictures first, or keep 114).
alter table public.avatars drop constraint if exists avatars_full_path_check;
alter table public.avatars add constraint avatars_full_path_check
  check (full_path ~ '^(/avatars/[A-Za-z0-9._-]+\.webp(\?v=[a-z0-9]+)?|[a-z0-9][a-z0-9-]*-512\.webp)$');
