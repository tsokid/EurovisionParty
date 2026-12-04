// "The year in numbers" on an archive year page: a few facts computed from
// the contest's own results (spec 2026-10-30 §9: facts come from data, never
// written by hand), so every year's page says something of its own beyond
// the tables. Label/value pairs rather than sentences: no Greek case or
// article to guess. A fact the data cannot back (no jury split before 2016,
// Greece absent) is left out, never guessed.
import type { ContestSnapshot, EntrySnapshot } from '../../../content/contests/types';
import type { Locale } from '../../../lib/seo/locale';
import { countryName } from './hubCopy';
import { joinList, ordinal } from './archiveCopy';

export interface YearNumber {
  /** Stable key (tests, React keys). */
  key: string;
  label: string;
  value: string;
}

const L = {
  en: {
    title: 'The year in numbers',
    tie: 'Shared first place',
    podium: 'Top three',
    jury: 'Jury vote winner',
    public: 'Public vote winner',
    host: 'Host country',
    last: 'Last place in the final',
    nul: 'Nul points',
    greece: 'Greece',
    cyprus: 'Cyprus',
    notInFinal: (semiPlace: number | null, semi: number | null) =>
      semiPlace ? `Out in semi-final${semi ? ` ${semi}` : ''} (${ordinal(semiPlace, 'en')})` : 'Did not reach the final',
    place: (place: number, pts: number | null) => `${ordinal(place, 'en')}${pts != null ? ` · ${pts} ${pts === 1 ? 'point' : 'points'}` : ''}`,
  },
  el: {
    title: 'Η χρονιά σε αριθμούς',
    tie: 'Κοινή 1η θέση',
    podium: 'Πρώτες τρεις',
    jury: 'Πρώτη στις επιτροπές',
    public: 'Πρώτη στο κοινό',
    host: 'Διοργανώτρια χώρα',
    last: 'Τελευταία στον τελικό',
    nul: 'Μηδέν βαθμοί',
    greece: 'Ελλάδα',
    cyprus: 'Κύπρος',
    notInFinal: (semiPlace: number | null, semi: number | null) =>
      semiPlace ? `Αποκλείστηκε στον ${semi === 2 ? 'Β΄ ' : semi === 1 ? 'Α΄ ' : ''}ημιτελικό (${ordinal(semiPlace, 'el')})` : 'Δεν πέρασε στον τελικό',
    place: (place: number, pts: number | null) => `${ordinal(place, 'el')}${pts != null ? ` · ${pts} ${pts === 1 ? 'βαθμός' : 'βαθμοί'}` : ''}`,
  },
};

const byPlace = (a: EntrySnapshot, b: EntrySnapshot) => (a.final_place ?? 99) - (b.final_place ?? 99);

/** Highest value of `points` among the finalists; null when the data has none (older years). */
function topBy(finalists: EntrySnapshot[], points: (e: EntrySnapshot) => number | null): EntrySnapshot[] | null {
  const scored = finalists.filter((e) => points(e) != null);
  if (scored.length < 2) return null;
  const best = Math.max(...scored.map((e) => points(e)!));
  return scored.filter((e) => points(e) === best);
}

/** The facts for one contest year; empty for a cancelled year or one without a final ranking. */
export function yearNumbers(contest: ContestSnapshot, locale: Locale): YearNumber[] {
  if (contest.cancelled) return [];
  const c = L[locale];
  const name = (e: EntrySnapshot) => countryName(e, locale);
  const finalists = contest.entries.filter((e) => e.final_place != null).sort(byPlace);
  if (finalists.length < 2) return [];
  const out: YearNumber[] = [];

  // Not repeated here: the entry and finalist counts (the facts card) and the
  // winning margin (the winner card).
  const first = finalists.filter((e) => e.final_place === 1);
  if (first.length > 1) out.push({ key: 'tie', label: c.tie, value: joinList(first.map(name), locale) });

  const podium = finalists.filter((e) => (e.final_place ?? 99) <= 3);
  if (first.length === 1 && podium.length >= 3) out.push({ key: 'podium', label: c.podium, value: podium.map((e) => `${ordinal(e.final_place!, locale)} ${name(e)}`).join(' · ') });

  const jury = topBy(finalists, (e) => e.jury_points);
  const pub = topBy(finalists, (e) => e.televote_points);
  if (jury && pub) {
    out.push({ key: 'jury', label: c.jury, value: jury.map((e) => `${name(e)} (${e.jury_points})`).join(', ') });
    out.push({ key: 'public', label: c.public, value: pub.map((e) => `${name(e)} (${e.televote_points})`).join(', ') });
  }

  const status = (e: EntrySnapshot) => (e.final_place != null ? c.place(e.final_place, e.total_points) : c.notInFinal(e.semi_place, e.semi));
  const host = contest.host_iso ? contest.entries.find((e) => e.iso === contest.host_iso) : undefined;
  if (host) out.push({ key: 'host', label: c.host, value: `${name(host)} · ${status(host)}` });

  const last = finalists[finalists.length - 1];
  if (last.final_place !== 1) out.push({ key: 'last', label: c.last, value: `${name(last)} · ${c.place(last.final_place!, last.total_points)}` });
  const nul = finalists.filter((e) => e.total_points === 0);
  if (nul.length) out.push({ key: 'nul', label: c.nul, value: joinList(nul.map(name), locale) });

  // The site's audience: Greece and Cyprus, when they took part. Greek pages
  // already show Greece in the hero (GreekCard).
  for (const [iso, label] of [['GR', c.greece], ['CY', c.cyprus]] as const) {
    if (iso === 'GR' && locale === 'el') continue;
    const e = contest.entries.find((x) => x.iso === iso);
    if (e && e.iso !== contest.host_iso) out.push({ key: iso.toLowerCase(), label, value: status(e) });
  }
  return out;
}

/** The section heading. */
export const yearNumbersTitle = (locale: Locale): string => L[locale].title;
