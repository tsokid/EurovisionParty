// "In numbers" on a country page: facts computed from the country's own
// participations and the contests index (spec 2026-10-30 §9: facts from
// data), beyond what the page's stats already show (participations, wins,
// best place, first year). Label/value pairs: no Greek case to guess. A fact
// the data does not back is left out.
import type { ContestIndex, CountrySnapshot } from '../../../content/contests/types';
import type { Locale } from '../../../lib/seo/locale';
import { joinList, ordinal } from './archiveCopy';
import { cityName } from './hubCopy';
import type { YearNumber } from './yearNumbers';

const L = {
  en: {
    title: 'In numbers',
    best: 'Best result',
    bestValue: (place: string, years: string) => `${place} (${years})`,
    top10: 'Top-10 finishes',
    qualified: 'Through to the final (since 2004)',
    qualifiedValue: (q: number, n: number) => `${q} of ${n} semi-finals`,
    highest: 'Highest score in a final',
    points: (n: number, year: number) => `${n} ${n === 1 ? 'point' : 'points'} (${year})`,
    nul: 'Nul points in a final',
    hosted: 'Hosted',
  },
  el: {
    title: 'Σε αριθμούς',
    best: 'Καλύτερη θέση',
    bestValue: (place: string, years: string) => `${place} (${years})`,
    top10: 'Θέσεις στη δεκάδα',
    qualified: 'Πρόκριση στον τελικό (από το 2004)',
    qualifiedValue: (q: number, n: number) => `${q} από ${n} ημιτελικούς`,
    highest: 'Περισσότεροι βαθμοί σε τελικό',
    points: (n: number, year: number) => `${n} ${n === 1 ? 'βαθμός' : 'βαθμοί'} (${year})`,
    nul: 'Μηδέν βαθμοί σε τελικό',
    hosted: 'Διοργάνωση',
  },
};

export const countryNumbersTitle = (locale: Locale): string => L[locale].title;

/** The facts for one country; empty when it has not competed in a completed contest. */
export function countryNumbers(country: CountrySnapshot, contests: ContestIndex, locale: Locale): YearNumber[] {
  const c = L[locale];
  // Only contests with results (finalized or archived), like the page's wins and best place.
  const done = (year: number) => {
    const s = contests[String(year)]?.stage;
    return s === 'finalized' || s === 'archived';
  };
  const ps = country.participations.filter((p) => !p.cancelled && done(p.year));
  const out: YearNumber[] = [];

  const placed = ps.filter((p) => p.final_place != null);
  if (placed.length) {
    const best = Math.min(...placed.map((p) => p.final_place!));
    const years = placed.filter((p) => p.final_place === best).map((p) => String(p.year));
    out.push({ key: 'best', label: c.best, value: c.bestValue(ordinal(best, locale), years.join(', ')) });
    const top10 = placed.filter((p) => p.final_place! <= 10).length;
    out.push({ key: 'top10', label: c.top10, value: String(top10) });
  }

  // Semi-finals since 2004: a country that had to qualify (qualified true/false; direct finalists have null).
  const semis = ps.filter((p) => p.year >= 2004 && p.qualified != null);
  if (semis.length) {
    out.push({ key: 'qualified', label: c.qualified, value: c.qualifiedValue(semis.filter((p) => p.qualified).length, semis.length) });
  }

  const scored = placed.filter((p) => p.points != null);
  if (scored.length) {
    const top = scored.reduce((a, b) => (b.points! > a.points! ? b : a));
    out.push({ key: 'highest', label: c.highest, value: c.points(top.points!, top.year) });
  }

  const nul = placed.filter((p) => p.points === 0).map((p) => String(p.year));
  if (nul.length) out.push({ key: 'nul', label: c.nul, value: joinList(nul, locale) });

  const hosted = Object.entries(contests)
    .filter(([, e]) => e.host_iso === country.iso && !e.cancelled)
    .map(([year, e]) => `${year} (${cityName(locale, e).name})`);
  if (hosted.length) out.push({ key: 'hosted', label: c.hosted, value: joinList(hosted, locale) });

  return out;
}
