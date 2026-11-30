import { describe, it, expect } from 'vitest';
import { combineCountries } from '@/admin/modules/countries/countriesData';
import type { CountryIndex } from '@/content/contests/types';

const rows = [
  { iso: 'SE', name_en: 'Sweden', name_el: 'Σουηδία', slug: 'sweden' },
  { iso: 'GR', name_en: 'Greece', name_el: 'Ελλάδα', slug: 'greece' },
  { iso: 'XK', name_en: 'Kosovo', name_el: 'Κοσσυφοπέδιο', slug: 'kosovo' },
];
const index = {
  sweden: { iso: 'SE', name_en: 'Sweden', name_el: 'Σουηδία', participations: 63, wins: 7, best_place: 1, indexable: true },
  greece: { iso: 'GR', name_en: 'Greece', name_el: 'Ελλάδα', participations: 45, wins: 1, best_place: 1, indexable: true },
} as unknown as CountryIndex;

describe('combineCountries', () => {
  it('joins the table, the published index and the editorial state; sorted by English name', () => {
    const out = combineCountries(rows, index, new Set(['country-gr']), new Set(['country-se', 'country-gr']));
    expect(out.map((c) => c.iso)).toEqual(['GR', 'XK', 'SE']);
    expect(out[0]).toMatchObject({ participations: 45, wins: 1, bestPlace: 1, indexable: true, hasPage: true, editorial: 'published + draft' });
    expect(out[2].editorial).toBe('published');
  });

  it('a country with no participation has no page and no editorial', () => {
    const xk = combineCountries(rows, index, new Set(), new Set()).find((c) => c.iso === 'XK')!;
    expect(xk).toMatchObject({ participations: 0, wins: 0, bestPlace: null, indexable: false, hasPage: false, editorial: 'none' });
  });

  it('a draft alone is "draft"', () => {
    const se = combineCountries(rows, index, new Set(['country-se']), new Set()).find((c) => c.iso === 'SE')!;
    expect(se.editorial).toBe('draft');
  });
});
