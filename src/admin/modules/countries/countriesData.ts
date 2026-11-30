// The Countries screens' data (spec 2026-11-21 §3: /admin/countries and
// /admin/countries/:iso). The countries table is read-only (names come with
// the history import), so the screens show it and lead to each country's
// editorial doc (country-{iso}), which until now only Pages listed.
import { supabase } from '../../../lib/supabase';
import { editorialDocId } from '../../../../supabase/functions/_shared/cms/pagesIndex';
import { compareText } from '../../../lib/seo/textSort';
import type { CountryIndex } from '../../../content/contests/types';
import { cmsList, fetchPublishedEditorialIds } from '../pages/cmsApi';

/** Whether a country's editorial exists: a draft waiting, published, both, or none. */
export type EditorialState = 'none' | 'draft' | 'published' | 'published + draft';

export interface AdminCountry {
  iso: string;
  name_en: string;
  name_el: string;
  slug: string;
  /** From content/countries/index.json; 0 / null for a country with no page yet. */
  participations: number;
  wins: number;
  bestPlace: number | null;
  /** The public page is indexed (≥ 3 participations, dynamicPages rule). */
  indexable: boolean;
  /** The country has a public page (at least one participation). */
  hasPage: boolean;
  editorial: EditorialState;
}

type CountryRow = { iso: string; name_en: string; name_el: string; slug: string };

/** Combines the sources (pure: tested without the network). Sorted by English name. */
export function combineCountries(
  rows: readonly CountryRow[],
  index: CountryIndex,
  draftIds: ReadonlySet<string>,
  publishedIds: ReadonlySet<string>,
): AdminCountry[] {
  const byIso = new Map(Object.values(index).map((e) => [e.iso, e]));
  return [...rows]
    .sort((a, b) => compareText(a.name_en, b.name_en))
    .map((r) => {
      const e = byIso.get(r.iso);
      const id = editorialDocId('country', r.iso);
      const d = draftIds.has(id);
      const p = publishedIds.has(id);
      return {
        ...r,
        participations: e?.participations ?? 0,
        wins: e?.wins ?? 0,
        bestPlace: e?.best_place ?? null,
        indexable: e?.indexable ?? false,
        hasPage: !!e,
        editorial: p && d ? 'published + draft' : p ? 'published' : d ? 'draft' : 'none',
      };
    });
}

/** The published country index (content/countries/index.json, as the site serves it). */
async function fetchCountryIndex(): Promise<CountryIndex> {
  const res = await fetch('/content/countries/index.json', { cache: 'no-store' });
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) {
    throw new Error(`Could not load the country index (HTTP ${res.status})`);
  }
  return (await res.json()) as CountryIndex;
}

/** Everything the screens show: one query, one RPC and two static files. Throws on failure. */
export async function loadAdminCountries(): Promise<AdminCountry[]> {
  const [rows, index, drafts, published] = await Promise.all([
    supabase.from('countries').select('iso, name_en, name_el, slug'),
    fetchCountryIndex(),
    cmsList(),
    fetchPublishedEditorialIds(),
  ]);
  if (rows.error) throw rows.error;
  return combineCountries(
    (rows.data ?? []) as CountryRow[],
    index,
    // A row already published is not a waiting draft (cms_list's published flag).
    new Set(drafts.filter((d) => !d.published).map((d) => d.doc_id)),
    new Set(published),
  );
}
