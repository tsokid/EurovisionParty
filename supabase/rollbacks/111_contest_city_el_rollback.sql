-- Rollback of 111: the live definitions before it, then the columns.

CREATE OR REPLACE FUNCTION public.update_contest(p_year integer, p_fields jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_key text;
  v_row public.contests;
begin
  if not public.is_super_admin() then
    raise exception 'forbidden';
  end if;

  for v_key in select jsonb_object_keys(p_fields) loop
    if v_key not in ('city', 'city_slug', 'host_iso', 'semi1_date', 'semi2_date', 'final_date', 'indexable') then
      raise exception 'unknown field %', v_key;
    end if;
  end loop;

  select * into v_row from public.contests where year = p_year for update;
  if not found then
    raise exception 'contest % not found', p_year;
  end if;

  -- I3: an archived year's URL (/past-contests/eurovision-{year}-{city_slug})
  -- is published and indexed; its slug never changes.
  if v_row.stage = 'archived' and p_fields ? 'city_slug'
     and (p_fields->>'city_slug') is distinct from v_row.city_slug then
    raise exception 'city_slug of an archived year cannot change';
  end if;

  v_row := jsonb_populate_record(v_row, p_fields);

  update public.contests
     set city       = v_row.city,
         city_slug  = v_row.city_slug,
         host_iso   = v_row.host_iso,
         semi1_date = v_row.semi1_date,
         semi2_date = v_row.semi2_date,
         final_date = v_row.final_date,
         indexable  = v_row.indexable,
         updated_at = now()
   where year = p_year;
end;
$function$;

CREATE OR REPLACE FUNCTION public.publish_input(p_doc_ids text[] DEFAULT NULL::text[], p_skip_site_wide boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_media jsonb := '[]'::jsonb;
  c_site_wide constant text[] := array['site-header', 'site-footer', 'site-settings'];
begin
  if to_regclass('public.cms_media') is not null then
    with drafts as (
      select lower(d.data::text) as t
        from public.cms_documents d
       where (d.published_updated_at is null or d.updated_at > d.published_updated_at)
         and (p_doc_ids is null or d.doc_id = any (p_doc_ids))
         and not (coalesce(p_skip_site_wide, false) and d.doc_id = any (c_site_wide))
    ), referenced as (
      select m.id
        from public.cms_media m
       where exists (select 1 from drafts where strpos(drafts.t, 'cms-media/' || m.id::text) > 0)
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', m.id, 'kind', m.kind, 'storage_path', m.storage_path, 'mime', m.mime,
             'bytes', m.bytes, 'sha256', m.sha256, 'published_path', m.published_path,
             'variant_of', m.variant_of, 'width', m.width, 'height', m.height,
             'alt', m.alt)
           order by m.storage_path), '[]'::jsonb)
      into v_media
      from public.cms_media m
     where m.id in (select id from referenced)
        or m.variant_of in (select id from referenced);
  end if;

  return jsonb_build_object(
    'contests', coalesce((
      select jsonb_agg(jsonb_build_object(
               'year', c.year, 'host_iso', c.host_iso, 'city', c.city, 'city_slug', c.city_slug,
               'semi1_date', c.semi1_date, 'semi2_date', c.semi2_date, 'final_date', c.final_date,
               'stage', c.stage, 'indexable', c.indexable, 'cancelled', c.cancelled)
             order by c.year)
        from public.contests c), '[]'::jsonb),
    'countries', coalesce((
      select jsonb_agg(jsonb_build_object(
               'iso', co.iso, 'name_en', co.name_en, 'name_el', co.name_el,
               'slug', co.slug, 'related_iso', to_jsonb(co.related_iso))
             order by co.iso)
        from public.countries co), '[]'::jsonb),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
               'year', e.year, 'iso', e.iso, 'artist', e.artist, 'song', e.song, 'language', e.language,
               'semi', e.semi, 'semi_running_order', e.semi_running_order, 'semi_place', e.semi_place,
               'semi_points', e.semi_points, 'qualified', e.qualified, 'in_final', e.in_final,
               'final_running_order', e.final_running_order, 'final_place', e.final_place,
               'total_points', e.total_points, 'jury_points', e.jury_points,
               'televote_points', e.televote_points, 'source', e.source)
             order by e.year, e.iso)
        from public.contest_entries e), '[]'::jsonb),
    'generated_at', to_char(
      coalesce(greatest((select max(updated_at) from public.contests),
                        (select max(updated_at) from public.contest_entries)),
               'epoch'::timestamptz) at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'cms_documents', coalesce((
      select jsonb_agg(jsonb_build_object('doc_id', d.doc_id, 'doc_type', d.doc_type, 'data', d.data,
                                          'updated_at', d.updated_at)
             order by d.doc_id)
        from public.cms_documents d
       where (d.published_updated_at is null or d.updated_at > d.published_updated_at)
         and (p_doc_ids is null or d.doc_id = any (p_doc_ids))
         and not (coalesce(p_skip_site_wide, false) and d.doc_id = any (c_site_wide))), '[]'::jsonb),
    'media', v_media
  );
end;
$function$;

alter table public.contests drop constraint if exists contests_city_el_check;
alter table public.contests drop column if exists city_in_el, drop column if exists city_el;
