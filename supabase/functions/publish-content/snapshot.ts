// Builds the public content snapshot (spec §4.1) from contest table rows.
//
// Pure and Deno-free: imported by the publish-content edge function (Deno)
// and by vitest and scripts/snapshot/build-local.ts (Node). No URL imports,
// no Deno or Node APIs; imports only types and the shared serializer.
//
// Output: { 'content/site.json', 'content/contests/{year}.json',
// 'content/countries/{iso}.json', 'content/contests/index.json',
// 'content/countries/index.json', 'content/contests/years.json' } → file
// text. The index files are small
// summaries (keyed by year / by slug) so list pages and slug lookups never
// need the whole snapshot on the client. JSON is deterministic: keys
// sorted at every level, 2-space indent, trailing newline; contests by year,
// entries by ISO, participations by year. Input row order does not matter.
import type {
  ArchiveYears,
  ContestIndex,
  ContestRow,
  CountryIndex,
  ContestSnapshot,
  CountryParticipation,
  CountryRow,
  CountrySnapshot,
  EntryRow,
  EntrySnapshot,
  IndexWinner,
  SiteSnapshot,
} from '../_shared/contestTypes.ts';
import { stableJson } from '../_shared/stableJson.ts';
import { siteContest } from '../_shared/siteYear.ts';

/** The shared serializer, re-exported for existing importers. */
export { stableJson };

export type SnapshotInput = {
  contests: ContestRow[];
  countries: CountryRow[];
  entries: EntryRow[];
  /** ISO timestamp written to site.json; passed in so output is reproducible. */
  generated_at: string;
  /**
   * CMS drafts from cms_documents (076), by doc_id; data is the {en, el}
   * document, unvalidated. publish_input() always sends it; optional so
   * contest-only callers and fixtures need not. Not read by
   * buildSnapshotFiles.
   */
  cms_documents?: CmsDocumentRow[];
  /**
   * cms_media rows (077) referenced by those drafts, plus their 800 w
   * variants. Optional like cms_documents; read by publishMedia (media.ts),
   * never by buildSnapshotFiles.
   */
  media?: MediaRow[];
  /**
   * site_settings.room_creation_open (113), read by publish-content after
   * publish_input and written to site.json. Absent: closed.
   */
  room_creation_open?: boolean;
};

/** One publish_input().cms_documents row. */
export type CmsDocumentRow = {
  doc_id: string;
  doc_type: string;
  data: { en: unknown; el: unknown };
  /** The draft's version (086): end_publish stamps exactly this one as published. */
  updated_at?: string;
};

/**
 * One publish_input().media row. storage_path is the bare object name in the
 * cms-media bucket (<uuid>.webp, <uuid>-800.webp, <uuid>.mp4, <uuid>.vtt);
 * a variant has variant_of = its image's id.
 */
export type MediaRow = {
  id: string;
  kind: 'image' | 'video' | 'captions';
  storage_path: string;
  mime: string;
  bytes: number;
  sha256: string;
  published_path: string | null;
  variant_of: string | null;
  width: number | null;
  height: number | null;
  /** 088: the default alt text per locale, used where an image block leaves its own empty. */
  alt?: { en?: string; el?: string } | null;
};

/** A country page is indexable from this many non-cancelled participations (mirrors src/lib/seo/dynamicPages.ts, which Deno cannot import). */
export const COUNTRY_INDEXABLE_MIN = 3;

/** The first contest with a semi-final. */
export const FIRST_SEMI_YEAR = 2004;

const byIso = (a: { iso: string }, b: { iso: string }) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0);

/**
 * The site's featured contest (siteContest: the newest one) plus its facts
 * (`current`).
 */
function siteSnapshot(
  contests: ContestRow[],
  countries: Map<string, CountryRow>,
  entriesByYear: Map<number, EntryRow[]>,
  generated_at: string,
  room_creation_open: boolean,
): SiteSnapshot {
  if (contests.length === 0) throw new Error('buildSnapshotFiles: no contests');
  const pick = siteContest(contests);
  const entries = entriesByYear.get(pick.year) ?? [];
  const host = pick.host_iso ? countries.get(pick.host_iso) : undefined;
  return {
    current_year: pick.year,
    live_stage: pick.stage,
    current: {
      year: pick.year,
      city: pick.city,
      city_slug: pick.city_slug,
      city_el: pick.city_el ?? null,
      city_in_el: pick.city_in_el ?? null,
      dates: { semi1: pick.semi1_date, semi2: pick.semi2_date, final: pick.final_date },
      stage: pick.stage,
      host: host ? { iso: host.iso, name_en: host.name_en, name_el: host.name_el } : null,
      entry_count: entries.length,
      finalist_count: entries.filter((e) => e.in_final).length,
      announced_count: entries.filter((e) => (e.artist ?? '').trim() !== '' && (e.song ?? '').trim() !== '').length,
    },
    generated_at,
    room_creation_open,
  };
}

export function buildSnapshotFiles(input: SnapshotInput): Record<string, string> {
  const countries = new Map<string, CountryRow>();
  for (const c of input.countries) {
    if (countries.has(c.iso)) throw new Error(`buildSnapshotFiles: duplicate country ${c.iso}`);
    countries.set(c.iso, c);
  }
  const contests = new Map<number, ContestRow>();
  for (const c of input.contests) {
    if (contests.has(c.year)) throw new Error(`buildSnapshotFiles: duplicate contest ${c.year}`);
    contests.set(c.year, c);
  }

  const entriesByYear = new Map<number, EntryRow[]>();
  const entriesByIso = new Map<string, EntryRow[]>();
  const seen = new Set<string>();
  for (const e of input.entries) {
    if (!contests.has(e.year)) throw new Error(`buildSnapshotFiles: entry ${e.year}/${e.iso} has no contest ${e.year}`);
    if (!countries.has(e.iso)) throw new Error(`buildSnapshotFiles: entry ${e.year}/${e.iso} has unknown country ${e.iso}`);
    const key = `${e.year}/${e.iso}`;
    if (seen.has(key)) throw new Error(`buildSnapshotFiles: duplicate entry ${key}`);
    seen.add(key);
    entriesByYear.set(e.year, [...(entriesByYear.get(e.year) ?? []), e]);
    entriesByIso.set(e.iso, [...(entriesByIso.get(e.iso) ?? []), e]);
  }

  // C1: from 2004 every contest has semi-finals. A completed year whose
  // entries carry no semi assignment is missing data (production 2026 before
  // migration 075), and publishing it would state that nobody ran in a semi.
  for (const c of contests.values()) {
    if (c.year < FIRST_SEMI_YEAR || c.cancelled || (c.stage !== 'finalized' && c.stage !== 'archived')) continue;
    const ys = entriesByYear.get(c.year) ?? [];
    if (ys.length > 0 && !ys.some((e) => e.semi !== null)) {
      throw new Error(`buildSnapshotFiles: contest ${c.year} (${c.stage}) has ${ys.length} entries but no semi-final assignments`);
    }
  }

  const files: Record<string, string> = {};
  const contestIndex: ContestIndex = {};
  const countryIndex: CountryIndex = {};

  for (const c of [...contests.values()].sort((a, b) => a.year - b.year)) {
    const entries: EntrySnapshot[] = [...(entriesByYear.get(c.year) ?? [])].sort(byIso).map((e) => {
      const co = countries.get(e.iso)!;
      return { ...e, name_en: co.name_en, name_el: co.name_el, country_slug: co.slug };
    });
    const snapshot: ContestSnapshot = {
      year: c.year,
      city: c.city,
      city_slug: c.city_slug,
      city_el: c.city_el ?? null,
      city_in_el: c.city_in_el ?? null,
      host_iso: c.host_iso,
      dates: { semi1: c.semi1_date, semi2: c.semi2_date, final: c.final_date },
      stage: c.stage,
      indexable: c.indexable,
      cancelled: c.cancelled,
      entries,
    };
    files[`content/contests/${c.year}.json`] = stableJson(snapshot);

    const first: IndexWinner[] = c.cancelled
      ? []
      : entries.filter((e) => e.final_place === 1).map((e) => ({
          iso: e.iso,
          name_en: e.name_en,
          name_el: e.name_el,
          artist: e.artist,
          song: e.song,
          points: e.total_points,
        }));
    contestIndex[String(c.year)] = {
      city: c.city,
      city_slug: c.city_slug,
      city_el: c.city_el ?? null,
      city_in_el: c.city_in_el ?? null,
      host_iso: c.host_iso,
      stage: c.stage,
      indexable: c.indexable,
      cancelled: c.cancelled,
      final_date: c.final_date,
      winner: first[0] ?? null,
      co_winners: first.slice(1),
    };
  }
  files['content/contests/index.json'] = stableJson(contestIndex);
  const years: ArchiveYears = {
    years: [...contests.values()]
      .filter((c) => c.stage === 'archived')
      .sort((a, b) => a.year - b.year)
      .map((c) => ({ year: c.year, city_slug: c.city_slug })),
  };
  files['content/contests/years.json'] = stableJson(years);

  for (const co of [...countries.values()].sort(byIso)) {
    const participations: CountryParticipation[] = [...(entriesByIso.get(co.iso) ?? [])]
      .sort((a, b) => a.year - b.year)
      .map((e) => ({
        year: e.year,
        city_slug: contests.get(e.year)!.city_slug,
        cancelled: contests.get(e.year)!.cancelled,
        final_place: e.final_place,
        semi: e.semi,
        semi_place: e.semi_place,
        semi_points: e.semi_points,
        qualified: e.qualified,
        artist: e.artist,
        song: e.song,
        points: e.total_points,
      }));
    const snapshot: CountrySnapshot = {
      iso: co.iso,
      slug: co.slug,
      name_en: co.name_en,
      name_el: co.name_el,
      related_iso: co.related_iso,
      participations,
    };
    files[`content/countries/${co.iso}.json`] = stableJson(snapshot);

    if (participations.length > 0) {
      const counted = participations.filter((p) => !p.cancelled);
      // Wins and best place: completed contests (finalized or archived), the same rule as /winners and the country pages.
      const places = counted
        .filter((p) => ['finalized', 'archived'].includes(contests.get(p.year)!.stage))
        .map((p) => p.final_place)
        .filter((n): n is number => n !== null);
      countryIndex[co.slug] = {
        iso: co.iso,
        name_en: co.name_en,
        name_el: co.name_el,
        participations: counted.length,
        wins: places.filter((n) => n === 1).length,
        best_place: places.length ? Math.min(...places) : null,
        indexable: counted.length >= COUNTRY_INDEXABLE_MIN,
      };
    }
  }
  files['content/countries/index.json'] = stableJson(countryIndex);

  files['content/site.json'] = stableJson(siteSnapshot(input.contests, countries, entriesByYear, input.generated_at, input.room_creation_open === true));
  return files;
}
