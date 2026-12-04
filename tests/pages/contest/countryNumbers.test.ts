import { describe, it, expect } from 'vitest';
import { countryNumbers } from '@/pages/contest/content/countryNumbers';
import type { ContestIndex, CountrySnapshot } from '@/content/contests/types';
import index from '../../../content/contests/index.json';
import gr from '../../../content/countries/gr.json';
import ie from '../../../content/countries/ie.json';

const idx = index as unknown as ContestIndex;
const of = (c: unknown, l: 'en' | 'el') => Object.fromEntries(countryNumbers(c as CountrySnapshot, idx, l).map((r) => [r.key, r.value]));

describe('countryNumbers (facts from the country\'s own history)', () => {
  it('Greece: best result with its year, hosting with the city in each language', () => {
    expect(of(gr, 'en').best).toBe('1st (2005)');
    expect(of(gr, 'en').hosted).toBe('2006 (Athens)');
    expect(of(gr, 'el').hosted).toBe('2006 (Αθήνα)');
    expect(of(gr, 'el').qualified).toMatch(/^\d+ από \d+ ημιτελικούς$/);
  });

  it('a country with several best years lists them all; hosting years are joined', () => {
    const en = of(ie, 'en');
    expect(en.best).toMatch(/^1st \(1970, 1980, .*1996\)$/);
    expect(en.hosted).toContain('1993 (Millstreet)');
  });

  it('counts only completed contests (the live year has no place yet)', () => {
    const live = Object.entries(idx).find(([, e]) => e.stage === 'current' || e.stage === 'upcoming')?.[0];
    const withLive = { ...(gr as unknown as CountrySnapshot) };
    withLive.participations = [...withLive.participations, { year: Number(live ?? 2099), city_slug: 'x', cancelled: false, final_place: 1, semi: null, semi_place: null, semi_points: null, qualified: null, artist: null, song: null, points: 999 }];
    expect(of(withLive, 'en').highest).not.toMatch(/999/);
  });

  it('the same facts in both languages', () => {
    expect(countryNumbers(gr as unknown as CountrySnapshot, idx, 'el').map((r) => r.key)).toEqual(countryNumbers(gr as unknown as CountrySnapshot, idx, 'en').map((r) => r.key));
  });
});
