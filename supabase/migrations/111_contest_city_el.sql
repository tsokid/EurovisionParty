-- 111: the Greek city name lives with the contest, editable in the admin
-- (roadmap backlog: "Greek city names in the CMS, not in hubCopy.ts"; needed
-- for the next host city). Until now src/pages/contest/content/hubCopy.ts held
-- a fixed list (CITY_EL) of the 47 host cities.
--
-- * contests.city_el: the city in Greek («Μπουργκάς»);
--   contests.city_in_el: "in the city" with its article («στο Μπουργκάς»).
--   Both optional: without them the site shows the English name
--   («στο Burgas»), as it did for a city missing from the old list.
-- * Backfilled from the old list (all 47 cities, by city_slug).
-- * update_contest accepts both keys (Contests → details form).
-- * publish_input passes both to the publish (content/contests/{year}.json
--   and site.json, publish-content's snapshot.ts).
-- Rollback: supabase/rollbacks/111_contest_city_el_rollback.sql.

alter table public.contests
  add column if not exists city_el text,
  add column if not exists city_in_el text;

alter table public.contests drop constraint if exists contests_city_el_check;
alter table public.contests add constraint contests_city_el_check
  check ((city_el is null or btrim(city_el) <> '') and (city_in_el is null or btrim(city_in_el) <> ''));

update public.contests c
   set city_el = v.name_el, city_in_el = v.in_el
  from (values
  ('amsterdam', 'Άμστερνταμ', 'στο Άμστερνταμ'),
  ('athens', 'Αθήνα', 'στην Αθήνα'),
  ('baku', 'Μπακού', 'στο Μπακού'),
  ('basel', 'Βασιλεία', 'στη Βασιλεία'),
  ('belgrade', 'Βελιγράδι', 'στο Βελιγράδι'),
  ('bergen', 'Μπέργκεν', 'στο Μπέργκεν'),
  ('birmingham', 'Μπέρμιγχαμ', 'στο Μπέρμιγχαμ'),
  ('brighton', 'Μπράιτον', 'στο Μπράιτον'),
  ('brussels', 'Βρυξέλλες', 'στις Βρυξέλλες'),
  ('burgas', 'Μπουργκάς', 'στο Μπουργκάς'),
  ('cannes', 'Κάννες', 'στις Κάννες'),
  ('copenhagen', 'Κοπεγχάγη', 'στην Κοπεγχάγη'),
  ('dublin', 'Δουβλίνο', 'στο Δουβλίνο'),
  ('dusseldorf', 'Ντίσελντορφ', 'στο Ντίσελντορφ'),
  ('edinburgh', 'Εδιμβούργο', 'στο Εδιμβούργο'),
  ('frankfurt', 'Φρανκφούρτη', 'στη Φρανκφούρτη'),
  ('gothenburg', 'Γκέτεμποργκ', 'στο Γκέτεμποργκ'),
  ('harrogate', 'Χάρογκεϊτ', 'στο Χάρογκεϊτ'),
  ('helsinki', 'Ελσίνκι', 'στο Ελσίνκι'),
  ('hilversum', 'Χίλβερσουμ', 'στο Χίλβερσουμ'),
  ('istanbul', 'Κωνσταντινούπολη', 'στην Κωνσταντινούπολη'),
  ('jerusalem', 'Ιερουσαλήμ', 'στην Ιερουσαλήμ'),
  ('kyiv', 'Κίεβο', 'στο Κίεβο'),
  ('lausanne', 'Λωζάνη', 'στη Λωζάνη'),
  ('lisbon', 'Λισαβόνα', 'στη Λισαβόνα'),
  ('liverpool', 'Λίβερπουλ', 'στο Λίβερπουλ'),
  ('london', 'Λονδίνο', 'στο Λονδίνο'),
  ('lugano', 'Λουγκάνο', 'στο Λουγκάνο'),
  ('luxembourg-city', 'Πόλη του Λουξεμβούργου', 'στην Πόλη του Λουξεμβούργου'),
  ('madrid', 'Μαδρίτη', 'στη Μαδρίτη'),
  ('malmo', 'Μάλμε', 'στο Μάλμε'),
  ('millstreet', 'Μίλστριτ', 'στο Μίλστριτ'),
  ('moscow', 'Μόσχα', 'στη Μόσχα'),
  ('munich', 'Μόναχο', 'στο Μόναχο'),
  ('naples', 'Νάπολη', 'στη Νάπολη'),
  ('oslo', 'Όσλο', 'στο Όσλο'),
  ('paris', 'Παρίσι', 'στο Παρίσι'),
  ('riga', 'Ρίγα', 'στη Ρίγα'),
  ('rome', 'Ρώμη', 'στη Ρώμη'),
  ('rotterdam', 'Ρότερνταμ', 'στο Ρότερνταμ'),
  ('stockholm', 'Στοκχόλμη', 'στη Στοκχόλμη'),
  ('tallinn', 'Ταλίν', 'στο Ταλίν'),
  ('tel-aviv', 'Τελ Αβίβ', 'στο Τελ Αβίβ'),
  ('the-hague', 'Χάγη', 'στη Χάγη'),
  ('turin', 'Τορίνο', 'στο Τορίνο'),
  ('vienna', 'Βιέννη', 'στη Βιέννη'),
  ('zagreb', 'Ζάγκρεμπ', 'στο Ζάγκρεμπ')
  ) as v(slug, name_el, in_el)
 where c.city_slug = v.slug
   and c.city_el is null;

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
    if v_key not in ('city', 'city_slug', 'city_el', 'city_in_el', 'host_iso', 'semi1_date', 'semi2_date', 'final_date', 'indexable') then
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
         city_el    = v_row.city_el,
         city_in_el = v_row.city_in_el,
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
               'year', c.year, 'host_iso', c.host_iso, 'city', c.city, 'city_slug', c.city_slug, 'city_el', c.city_el, 'city_in_el', c.city_in_el,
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
