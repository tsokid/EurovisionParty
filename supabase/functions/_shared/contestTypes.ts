// Contest data shapes (spec §4.1, §5).
//
// *Row types mirror the Supabase tables (migration 070) as the publish-content
// edge function reads them. *Snapshot types are the committed JSON under
// content/, which the public site reads at build time. This file is
// type-only and Deno-free. It lives under supabase/functions/ so the edge
// functions import nothing from outside that folder (the deploy bundler only
// sees supabase/functions/**); src/content/contests/types.ts re-exports it
// for the site, scripts and tests.

export type ContestStage = 'upcoming' | 'current' | 'finalized' | 'archived';

/** public.contests, minus the bookkeeping timestamps. */
export type ContestRow = {
  year: number;
  host_iso: string | null;
  city: string;
  city_slug: string;
  /** The city in Greek («Μπουργκάς»); null or absent: the English name is shown (111). */
  city_el?: string | null;
  /** "In the city" in Greek, with its article («στο Μπουργκάς») (111). */
  city_in_el?: string | null;
  semi1_date: string | null;
  semi2_date: string | null;
  final_date: string | null;
  stage: ContestStage;
  indexable: boolean;
  cancelled: boolean;
};

/** public.countries. */
export type CountryRow = {
  iso: string;
  name_en: string;
  name_el: string;
  slug: string;
  related_iso: string[];
};

/** public.contest_entries, minus updated_at. */
export type EntryRow = {
  year: number;
  iso: string;
  artist: string | null;
  song: string | null;
  language: string | null;
  semi: 1 | 2 | null;
  semi_running_order: number | null;
  semi_place: number | null;
  semi_points: number | null;
  qualified: boolean | null;
  in_final: boolean;
  final_running_order: number | null;
  final_place: number | null;
  total_points: number | null;
  jury_points: number | null;
  televote_points: number | null;
  source: string | null;
};

/** One entry of a contest, with its country's names. */
export type EntrySnapshot = EntryRow & {
  name_en: string;
  name_el: string;
  country_slug: string;
};

/** content/contests/{year}.json. Entries are sorted by ISO. */
export type ContestSnapshot = {
  year: number;
  city: string;
  city_slug: string;
  /** The city in Greek («Μπουργκάς»); null or absent: the English name is shown (111). */
  city_el?: string | null;
  /** "In the city" in Greek, with its article («στο Μπουργκάς») (111). */
  city_in_el?: string | null;
  host_iso: string | null;
  dates: { semi1: string | null; semi2: string | null; final: string | null };
  stage: ContestStage;
  indexable: boolean;
  cancelled: boolean;
  entries: EntrySnapshot[];
};

/**
 * One year a country took part in. `points` is the grand-final total,
 * `semi_points` the semi-final total (non-qualifiers have only that).
 * `cancelled` is the contest's flag (2020: selected, never performed).
 */
export type CountryParticipation = {
  year: number;
  city_slug: string;
  cancelled: boolean;
  final_place: number | null;
  semi: 1 | 2 | null;
  semi_place: number | null;
  semi_points: number | null;
  qualified: boolean | null;
  artist: string | null;
  song: string | null;
  points: number | null;
};

/** content/countries/{iso}.json. Participations are sorted by year. */
export type CountrySnapshot = {
  iso: string;
  slug: string;
  name_en: string;
  name_el: string;
  related_iso: string[];
  participations: CountryParticipation[];
};

/**
 * The live contest's yearly facts, inlined in site.json so the guide pages,
 * nav and game UI never need the 20 KB contest file.
 */
export type SiteCurrentContest = {
  year: number;
  city: string;
  city_slug: string;
  /** The city in Greek («Μπουργκάς»); null or absent: the English name is shown (111). */
  city_el?: string | null;
  /** "In the city" in Greek, with its article («στο Μπουργκάς») (111). */
  city_in_el?: string | null;
  dates: { semi1: string | null; semi2: string | null; final: string | null };
  stage: ContestStage;
  /** Host country (its names come from the countries table); null when unknown. */
  host: { iso: string; name_en: string; name_el: string } | null;
  /** Competing countries. */
  entry_count: number;
  /** Countries in the grand final (0 until known). */
  finalist_count: number;
  /**
   * Entries whose artist and song are both known. 0: the line-up is not
   * announced yet (pages say so and list every country that ever competed).
   * Optional for snapshots written before it existed.
   */
  announced_count?: number;
};

/** content/site.json. */
export type SiteSnapshot = {
  /** The featured contest: the newest one, whatever its stage; see siteYear.ts. */
  current_year: number;
  /** That contest's stage. */
  live_stage: ContestStage;
  /** That contest's facts (same contest as current_year). */
  current: SiteCurrentContest;
  generated_at: string;
  /** Players can create rooms (113, admin switch). Absent in older snapshots: closed. */
  room_creation_open?: boolean;
};

/** A contest winner as listed in content/contests/index.json. */
export type IndexWinner = {
  iso: string;
  name_en: string;
  name_el: string;
  artist: string | null;
  song: string | null;
  /** Grand-final total; null where the result was never published (1956). */
  points: number | null;
};

/** One row of content/contests/index.json. */
export type ContestIndexEntry = {
  city: string;
  city_slug: string;
  /** The city in Greek («Μπουργκάς»); null or absent: the English name is shown (111). */
  city_el?: string | null;
  /** "In the city" in Greek, with its article («στο Μπουργκάς») (111). */
  city_in_el?: string | null;
  host_iso: string | null;
  stage: ContestStage;
  indexable: boolean;
  cancelled: boolean;
  final_date: string | null;
  /** First place (lowest ISO on a shared first place); null when cancelled or not decided. */
  winner: IndexWinner | null;
  /** The other countries sharing first place (1969), by ISO; usually empty. */
  co_winners: IndexWinner[];
};

/** content/contests/index.json, keyed by year. */
export type ContestIndex = Record<string, ContestIndexEntry>;

/**
 * content/contests/years.json: the archived years (the ones with an archive
 * page) and their city slug, oldest first. Small enough for the archive
 * pages' slug check and prev/next links.
 */
export type ArchiveYears = { years: Array<{ year: number; city_slug: string }> };

/**
 * One row of content/countries/index.json. Counts skip cancelled contests (2020);
 * wins and best_place count completed contests (stage finalized or archived), like /winners.
 */
export type CountryIndexEntry = {
  iso: string;
  name_en: string;
  name_el: string;
  participations: number;
  wins: number;
  best_place: number | null;
  /** Same rule as dynamicPages.isCountryIndexable. */
  indexable: boolean;
};

/** content/countries/index.json, keyed by slug; only countries with a page (≥ 1 participation). */
export type CountryIndex = Record<string, CountryIndexEntry>;
