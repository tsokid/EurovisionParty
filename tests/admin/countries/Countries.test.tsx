import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { AdminCountry } from '@/admin/modules/countries/countriesData';

const h = vi.hoisted(() => ({ rows: [] as AdminCountry[], fail: null as Error | null }));
vi.mock('@/admin/modules/countries/countriesData', () => ({
  loadAdminCountries: async () => { if (h.fail) throw h.fail; return h.rows; },
}));

import Countries from '@/admin/modules/countries/Countries';
import { t } from '@/admin/i18n';

const row = (o: Partial<AdminCountry>): AdminCountry => ({
  iso: 'GR', name_en: 'Greece', name_el: 'Ελλάδα', slug: 'greece', participations: 45, wins: 1, bestPlace: 1,
  indexable: true, hasPage: true, editorial: 'none', ...o,
});

const show = (iso: string | null) => render(<MemoryRouter><Countries iso={iso} /></MemoryRouter>);

beforeEach(() => {
  h.fail = null;
  h.rows = [row({}), row({ iso: 'SE', name_en: 'Sweden', name_el: 'Σουηδία', slug: 'sweden', participations: 63, wins: 7, editorial: 'published' })];
});

describe('Countries list', () => {
  it('lists every country with its facts and editorial state, linking to its screen', async () => {
    show(null);
    const table = await screen.findByRole('table', { name: t.countries.title });
    expect(within(table).getByText('Ελλάδα')).toBeTruthy();
    expect(within(table).getAllByTestId('country-editorial').map((e) => e.textContent)).toEqual([t.countries.editorial.none, t.countries.editorial.published]);
    const open = within(table).getAllByRole('link', { name: t.countries.open });
    expect(open[1].getAttribute('href')).toBe('/admin/countries/SE');
  });

  it('filters by name in either language or by ISO', async () => {
    show(null);
    const box = await screen.findByRole('searchbox', { name: t.countries.search });
    fireEvent.change(box, { target: { value: 'σουη' } });
    expect(screen.queryByText('Ελλάδα')).toBeNull();
    expect(screen.getByText('Σουηδία')).toBeTruthy();
    fireEvent.change(box, { target: { value: 'gr' } });
    expect(screen.getByText('Ελλάδα')).toBeTruthy();
  });

  it('shows the load error', async () => {
    h.fail = new Error('offline');
    show(null);
    expect((await screen.findByRole('alert')).textContent).toContain('offline');
  });
});

describe('One country', () => {
  it('shows its facts and the live page link (Greek URL)', async () => {
    show('gr');
    expect(await screen.findByRole('heading', { name: /Ελλάδα/ })).toBeTruthy();
    expect(screen.getByText('/countries/greece')).toBeTruthy();
    expect(screen.getByRole('link', { name: t.countries.viewPage }).getAttribute('href')).toBe('/el/countries/greece');
  });

  it('a country with no page has no live link', async () => {
    h.rows = [row({ iso: 'XK', name_el: 'Κοσσυφοπέδιο', hasPage: false, participations: 0 })];
    show('XK');
    expect(await screen.findByText(t.countries.noPageHelp)).toBeTruthy();
    expect(screen.queryByRole('link', { name: t.countries.viewPage })).toBeNull();
  });

  it('an unknown ISO says so', async () => {
    show('ZZ');
    expect(await screen.findByText(t.countries.notFound('ZZ'))).toBeTruthy();
  });
});
