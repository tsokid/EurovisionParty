-- 114: the big avatar file may be 768px (admin uploads from now on) as well
-- as 512px (the shipped collection and earlier uploads). Only the file-name
-- rule on avatars.full_path changes; no row is touched.
alter table public.avatars drop constraint if exists avatars_full_path_check;
alter table public.avatars add constraint avatars_full_path_check
  check (full_path ~ '^(/avatars/[A-Za-z0-9._-]+\.webp(\?v=[a-z0-9]+)?|[a-z0-9][a-z0-9-]*-(512|768)\.webp)$');
