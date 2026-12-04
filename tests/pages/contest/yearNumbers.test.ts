import { describe, it, expect } from 'vitest';
import { yearNumbers } from '@/pages/contest/content/yearNumbers';
import type { ContestSnapshot } from '@/content/contests/types';
import c1969 from '../../../content/contests/1969.json';
import c1996 from '../../../content/contests/1996.json';
import c2020 from '../../../content/contests/2020.json';
import c2025 from '../../../content/contests/2025.json';

const of = (c: unknown, l: 'en' | 'el') => Object.fromEntries(yearNumbers(c as ContestSnapshot, l).map((r) => [r.key, r.value]));

describe('yearNumbers (facts from the year\'s own results)', () => {
  it('1996: top three, host, last place, Greece and Cyprus; not the margin (the winner card has it)', () => {
    const en = of(c1996, 'en');
    expect(en.margin).toBeUndefined();
    expect(en.podium).toBe('1st Ireland · 2nd Norway · 3rd Sweden');
    expect(en.host).toBe('Norway · 2nd · 114 points');
    expect(en.gr).toMatch(/^\d+(st|nd|rd|th) · \d+ points$/);
    expect(en.jury).toBeUndefined(); // no jury/televote split in the data before 2016
    const el = of(c1996, 'el');
    expect(el.gr).toBeUndefined(); // Greek pages show Greece in the hero card
    expect(el.podium).toBe('1η Ιρλανδία · 2η Νορβηγία · 3η Σουηδία');
  });

  it('1969: the four-way tie is a shared first place, with no margin and no "top three"', () => {
    const en = of(c1969, 'en');
    expect(en.tie).toBe('Spain, France, United Kingdom and Netherlands');
    expect(en.margin).toBeUndefined();
    expect(en.podium).toBeUndefined();
  });

  it('2025: jury and public winners when the split is known; a semi-final exit says which', () => {
    const en = of(c2025, 'en');
    expect(en.jury).toBe('Austria (258)');
    expect(en.public).toBe('Israel (297)');
    expect(en.cy).toBe('Out in semi-final 1 (11th)');
    expect(of(c2025, 'el').cy).toBe('Αποκλείστηκε στον Α΄ ημιτελικό (11η)');
  });

  it('a cancelled year (2020) has none', () => {
    expect(yearNumbers(c2020 as unknown as ContestSnapshot, 'en')).toEqual([]);
  });

  it('every year with a final gives at least three facts, the same ones in both languages (Greece: English only)', () => {
    for (const c of [c1969, c1996, c2025]) {
      expect(yearNumbers(c as unknown as ContestSnapshot, 'en').length).toBeGreaterThanOrEqual(3);
      const en = yearNumbers(c as unknown as ContestSnapshot, 'en').map((r) => r.key).filter((k) => k !== 'gr');
      expect(yearNumbers(c as unknown as ContestSnapshot, 'el').map((r) => r.key)).toEqual(en);
    }
  });
});
