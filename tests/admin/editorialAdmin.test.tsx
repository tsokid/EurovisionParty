// CMS 3c Task 6, admin side: the editorial docs of the data pages in the
// Pages module (Contest years, Countries, Live hub; "Add editorial for …"),
// the preview of an editorial draft on its data page, and the Contests
// "Editorial: none / text / text + image" indicator with its link.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { bundledContent } from '../../src/lib/seo/contentData';
import { validateDocument } from '../../supabase/functions/_shared/cms/validate';

type Row = { doc_id: string; doc_type: string; updated_at: string; published: boolean };

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  list: [] as Array<{ doc_id: string; doc_type: string; updated_at: string; published: boolean }>,
  drafts: {} as Record<string, { doc_id: string; doc_type: string; data: unknown; updated_at: string }>,
  index: { editorial: [] as string[] } as unknown,
  published: {} as Record<string, unknown>,
  contest: null as Record<string, unknown> | null,
}));

const CONTESTS = [
  { year: 2005, city: 'Kyiv', city_slug: 'kyiv', host_iso: 'UA', stage: 'archived', final_date: null, indexable: false, entry_count: 39 },
  { year: 2004, city: 'Istanbul', city_slug: 'istanbul', host_iso: 'TR', stage: 'archived', final_date: null, indexable: false, entry_count: 36 },
  { year: 2026, city: 'Vienna', city_slug: 'vienna', host_iso: 'AT', stage: 'current', final_date: null, indexable: true, entry_count: 35 },
];
const COUNTRIES = [
  { iso: 'GR', name_en: 'Greece', slug: 'greece' },
  { iso: 'AD', name_en: 'Andorra', slug: 'andorra' },
];

vi.mock('../../src/lib/supabase', () => {
  const table = (name: string) => {
    const rows = () => (name === 'countries' ? COUNTRIES : name === 'contests' && h.contest ? [h.contest] : []);
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok, bad),
    };
    return chain;
  };
  return {
    supabase: {
      auth: {
        getSession: () => Promise.resolve({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      },
      from: (name: string) => table(name),
      rpc: (name: string, args?: Record<string, unknown>) => {
        h.rpc(name, args);
        const ok = (data: unknown) => Promise.resolve({ data, error: null });
        switch (name) {
          case 'cms_list': return ok(h.list);
          case 'cms_get': return ok(h.drafts[String(args?.p_doc_id)] ?? null);
          case 'cms_save': return ok('2026-10-31T12:00:00.001+00:00');
          case 'contest_summaries': return ok(CONTESTS);
          case 'unpublished_summary': return ok({ changed_years: [], changed_docs: [], since: null });
          default: return ok(null);
        }
      },
      functions: { invoke: vi.fn() },
    },
  };
});

import Pages from '../../src/admin/modules/Pages';
import PreviewPane from '../../src/admin/modules/pages/PreviewPane';
import { ContestDetailsForm } from '../../src/admin/modules/contests/ContestDetailsForm';
import { AdminNavContext, type AdminNav } from '../../src/admin/adminNav';
import { __resetPublishedPagesForTests } from '../../src/admin/modules/pages/cmsApi';
import { __resetPublishGuardForTests } from '../../src/admin/modules/contests/publish';
import {
  editorialLevel, editorialPreviewPath, editorialRef, editorialTargets, editorialTitle, emptyEditorialDoc,
} from '../../src/admin/modules/pages/editorialPages';

vi.setConfig({ testTimeout: 15_000 });

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  h.rpc.mockClear();
  h.list = [];
  h.drafts = {};
  h.index = { editorial: [] };
  h.published = {};
  h.contest = null;
  __resetPublishedPagesForTests();
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url === '/content/pages/index.json') return json(h.index);
    const m = /^\/content\/(.+)$/.exec(url);
    const path = m?.[1] ?? '';
    const page = /^pages\/([a-z0-9-]+)\.json$/.exec(path)?.[1];
    const body = page && page in h.published ? h.published[page] : bundledContent(path);
    return body === undefined ? new Response('not found', { status: 404 }) : json(body);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  __resetPublishGuardForTests();
});

const editorial = (extra: Record<string, unknown> = {}) => ({ intro: '', blocks: [], ...extra });
const IMG = { media: '/media/0123456789ab.webp', alt: 'Stage', width: 1600, height: 900 };

describe('editorialPages', () => {
  it('targets: every year (newest first), every country (by name), a hub per year not archived', () => {
    const t = editorialTargets({ contests: CONTESTS, countries: COUNTRIES });
    expect(t.map((x) => [x.docId, x.label, x.path])).toEqual([
      ['archive-2026', '2026 · Vienna', '/past-contests/eurovision-2026-vienna'],
      ['archive-2005', '2005 · Kyiv', '/past-contests/eurovision-2005-kyiv'],
      ['archive-2004', '2004 · Istanbul', '/past-contests/eurovision-2004-istanbul'],
      ['country-ad', 'Andorra', '/countries/andorra'],
      ['country-gr', 'Greece', '/countries/greece'],
      ['hub-2026', '2026 · Vienna', '/eurovision-2026'],
    ]);
    expect(editorialTitle('archive-2005', t)).toBe('Χρονιά 2005 · Kyiv');
    expect(editorialTitle('country-gr', t)).toBe('Χώρα Greece');
    expect(editorialTitle('hub-2031', t)).toBe('Ζωντανός διαγωνισμός 2031');
  });

  it('the id alone gives the kind, key, heading and (for the hub) the path: the editor is right before the targets load', () => {
    expect(editorialRef('archive-2005')).toEqual({ family: 'archive', key: '2005', title: 'Χρονιά 2005' });
    expect(editorialRef('country-gr')).toEqual({ family: 'country', key: 'gr', title: 'Χώρα GR' });
    expect(editorialRef('hub-2026')).toEqual({ family: 'hub', key: '2026', title: 'Ζωντανός διαγωνισμός 2026', path: '/eurovision-2026' });
    expect(editorialRef('faq')).toBeNull();
    expect(editorialTitle('archive-2005')).toBe('Χρονιά 2005');
    expect(editorialTitle('country-gr')).toBe('Χώρα GR');
    // Paths: the hub's from the id; archive and country wait for the targets (null), then resolve or are unlisted.
    const t = editorialTargets({ contests: CONTESTS, countries: COUNTRIES });
    expect(editorialPreviewPath('hub-2026', null)).toBe('/eurovision-2026');
    expect(editorialPreviewPath('archive-2005', null)).toBeNull();
    expect(editorialPreviewPath('archive-2005', t)).toBe('/past-contests/eurovision-2005-kyiv');
    expect(editorialPreviewPath('country-gr', t)).toBe('/countries/greece');
    expect(editorialPreviewPath('country-zz', t)).toBeUndefined();
  });

  it('a new editorial doc (empty intro, no blocks, both locales) validates', () => {
    const doc = emptyEditorialDoc();
    expect(doc).toEqual({ en: { intro: '', blocks: [] }, el: { intro: '', blocks: [] } });
    expect(validateDocument('archive-editorial', doc).ok).toBe(true);
  });

  it('level: text is a non-empty intro or a text block; image is a set hero image', () => {
    expect(editorialLevel(null)).toBe('none');
    expect(editorialLevel({ en: editorial(), el: editorial() })).toBe('none');
    expect(editorialLevel({ en: editorial({ intro: '  ' }), el: editorial() })).toBe('none');
    expect(editorialLevel({ en: editorial({ intro: 'Hi' }), el: editorial() })).toBe('text');
    expect(editorialLevel({ en: editorial({ blocks: [{ type: 'text', body: 'x' }] }), el: editorial() })).toBe('text');
    expect(editorialLevel({ en: editorial({ image: IMG }), el: editorial({ image: IMG }) })).toBe('image');
    expect(editorialLevel({ en: editorial({ intro: 'Hi', image: IMG }), el: editorial() })).toBe('text + image');
    expect(editorialLevel({ en: editorial({ intro: 'Hi', image: { ...IMG, media: '' } }), el: editorial() })).toBe('text');
  });

  it('level counts blocks by type: image/video blocks are image, text/callout/faq/cta blocks are text', () => {
    const only = (...blocks: unknown[]) => editorialLevel({ en: editorial({ blocks }), el: editorial() });
    const img = { type: 'image', image: IMG };
    const vid = { type: 'video', video: { media: `cms-media/${'2'.repeat(8)}-5a4d-4c2e-9f10-1234567890ab`, poster: IMG.media, autoplay: false } };
    expect(only(img)).toBe('image');
    expect(only(vid)).toBe('image');
    expect(only({ type: 'text', body: 'x' })).toBe('text');
    expect(only({ type: 'callout', tone: 'info', body: 'x' })).toBe('text');
    expect(only({ type: 'faq', items: [{ q: 'q', a: 'a' }] })).toBe('text');
    expect(only({ type: 'cta', title: 't', body: 'b', label: 'l', href: '/faq' })).toBe('text');
    expect(only(img, { type: 'cta', title: 't', body: 'b', label: 'l', href: '/faq' })).toBe('text + image');
    expect(editorialLevel({ en: editorial({ intro: 'Hi', blocks: [vid] }), el: editorial() })).toBe('text + image');
  });
});

describe('Pages module: editorial groups', () => {
  it('shows Contest years, Countries and Live hub with the docs that exist (draft or published)', async () => {
    h.list = [{ doc_id: 'archive-2005', doc_type: 'archive-editorial', updated_at: '2026-10-30T09:15:00Z', published: false }] satisfies Row[];
    h.index = { editorial: ['hub-2026'] };
    render(<Pages />);
    const years = await screen.findByRole('table', { name: 'Χρονιές διαγωνισμού' });
    expect(within(years).getByRole('row', { name: /2005 · Kyiv/ })).toBeTruthy();
    expect(within(years).getByText('Πρόχειρο, χωρίς δημοσίευση')).toBeTruthy();
    const hub = screen.getByRole('table', { name: 'Ζωντανός διαγωνισμός' });
    expect(within(hub).getByRole('row', { name: /2026 · Vienna/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Χώρες' })).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Χώρες' })).toBeNull();
    // The selects offer only the pages without a doc.
    const yearSelect = screen.getByRole('combobox', { name: 'Προσθήκη κειμένου για χρονιά' });
    expect([...yearSelect.querySelectorAll('option')].map((o) => o.value)).toEqual(['', 'archive-2026', 'archive-2004']);
    const countrySelect = screen.getByRole('combobox', { name: 'Προσθήκη κειμένου για χώρα' });
    expect([...countrySelect.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Προσθήκη κειμένου για …', 'Andorra', 'Greece']);
    expect(screen.queryByRole('combobox', { name: 'Προσθήκη κειμένου για ζωντανό διαγωνισμό' })).toBeNull();
  });

  it('"Add editorial for …" saves a new draft from the empty value through cms_save, then opens it', async () => {
    render(<Pages />);
    const select = await screen.findByRole('combobox', { name: 'Προσθήκη κειμένου για χώρα' });
    fireEvent.change(select, { target: { value: 'country-gr' } });
    h.drafts['country-gr'] = { doc_id: 'country-gr', doc_type: 'country-editorial', data: emptyEditorialDoc(), updated_at: '2026-10-31T12:00:00.001+00:00' };
    fireEvent.click(within(select.parentElement!).getByRole('button', { name: 'Προσθήκη' }));
    await screen.findByTestId('autosave-pill');
    expect(h.rpc.mock.calls.filter(([n]) => n === 'cms_save').map(([, a]) => a)).toEqual([{
      p_doc_id: 'country-gr',
      p_doc_type: 'country-editorial',
      p_data: { en: { intro: '', blocks: [] }, el: { intro: '', blocks: [] } },
      p_expected_updated_at: null,
    }]);
    expect(screen.getByRole('heading', { name: 'Χώρα Greece' })).toBeTruthy();
  });

  it('a doc opened by its URL shows its editor; one never saved nor published starts empty', async () => {
    render(<Pages docId="archive-2004" onOpen={vi.fn()} />);
    expect(await screen.findByText('Νέο: δεν έχει αποθηκευτεί ακόμη')).toBeTruthy();
    expect(fetchSpy.mock.calls.map(([u]) => String(u))).not.toContain('/content/pages/archive-2004.json');
    expect(await screen.findByRole('heading', { name: 'Χρονιά 2004 · Istanbul' })).toBeTruthy();
  });

  it('first paint, before the targets load: the heading comes from the id, the preview waits for the path', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const realFetch = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (input, init) => {
      if (String(input) === '/content/pages/index.json') await gate; // holds the targets (and the editor's load)
      return realFetch(input, init);
    });
    h.drafts['archive-2005'] = { doc_id: 'archive-2005', doc_type: 'archive-editorial', data: { en: editorial({ intro: 'Hi' }), el: editorial() }, updated_at: '2026-10-30T09:15:00Z' };
    render(<Pages docId="archive-2005" onOpen={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Χρονιά 2005' })).toBeTruthy();
    release();
    expect(await screen.findByRole('heading', { name: 'Χρονιά 2005 · Kyiv' })).toBeTruthy();
  });

  it('the preview shows a wait message, not an error, while the path is looked up', () => {
    const router = createMemoryRouter([{ path: '/admin', element: <PreviewPane docId="archive-2005" doc={{ en: editorial(), el: editorial() }} path={null} /> }], { initialEntries: ['/admin'] });
    render(<RouterProvider router={router} />);
    expect(screen.getByText('Αναζήτηση της σελίδας για προεπισκόπηση…')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('the editor checks an editorial metaDescription against the published pages (I2)', async () => {
    const faq = bundledContent('pages/faq.json') as { en: { meta: { description: string } } };
    h.drafts['archive-2005'] = {
      doc_id: 'archive-2005', doc_type: 'archive-editorial', updated_at: '2026-10-30T09:15:00Z',
      data: { en: editorial({ intro: 'Hi', metaDescription: faq.en.meta.description }), el: editorial({ intro: 'Γεια' }) },
    };
    render(<Pages docId="archive-2005" onOpen={vi.fn()} />);
    await waitFor(() => expect(within(screen.getByTestId("form-panel")).getByText(/Same meta description as "faq"/)).toBeTruthy());
    expect(screen.getByText(/1 λάθος/)).toBeTruthy();
  });

  // CMS 3c leftover «remove editorial»: an empty editorial renders like none.
  it('«Αφαίρεση editorial» empties the doc after a confirmation; the draft then saves it', async () => {
    h.drafts['archive-2005'] = {
      doc_id: 'archive-2005', doc_type: 'archive-editorial', updated_at: '2026-10-30T09:15:00Z',
      data: { en: editorial({ intro: 'Hi', heroTitle: 'Kyiv' }), el: editorial({ intro: 'Γεια' }) },
    };
    render(<Pages docId="archive-2005" onOpen={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Αφαίρεση editorial' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Αφαίρεση editorial' }));
    await waitFor(() => {
      const saves = h.rpc.mock.calls.filter(([n]) => n === 'cms_save').map(([, a]) => (a as { p_data: unknown }).p_data);
      expect(saves.at(-1)).toEqual(emptyEditorialDoc());
    }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'Αφαίρεση editorial' })).toBeNull();
  });

  it('a static page has no «Αφαίρεση editorial»', async () => {
    render(<Pages docId="faq" onOpen={vi.fn()} />);
    expect(await screen.findByRole('heading', { level: 3 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Αφαίρεση editorial' })).toBeNull();
  });
});

describe('PreviewPane: editorial on its data page', () => {
  function inAdmin(ui: React.ReactNode) {
    const router = createMemoryRouter([{ path: '/admin', element: <div>{ui}</div> }], { initialEntries: ['/admin'] });
    return render(<RouterProvider router={router} />);
  }

  it('renders the archive year page at its path with the draft intro', async () => {
    const doc = { en: editorial({ intro: 'Draft intro for Kyiv ZQX' }), el: editorial({ intro: 'Πρόχειρο ΖΘΞ' }) };
    inAdmin(<PreviewPane docId="archive-2005" doc={doc} path="/past-contests/eurovision-2005-kyiv" />);
    expect(await screen.findByText('Draft intro for Kyiv ZQX')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('archive-2005'))).toBe(false);
  });

  it('renders the country page too, and says so when there is no path', async () => {
    const doc = { en: editorial({ intro: 'Greek draft ABC' }), el: editorial() };
    const { unmount } = inAdmin(<PreviewPane docId="country-gr" doc={doc} path="/countries/greece" />);
    expect(await screen.findByText('Greek draft ABC')).toBeInTheDocument();
    unmount();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    inAdmin(<PreviewPane docId="country-gr" doc={doc} />);
    expect(screen.getByRole('alert').textContent).toMatch(/no page to preview for "country-gr"/);
  });
});

describe('ContestDetailsForm: editorial indicator', () => {
  const NAV = () => ({ openDoc: vi.fn() }) satisfies AdminNav;
  const show = (nav: AdminNav = NAV()) => {
    h.contest = { year: 2005, city: 'Kyiv', city_slug: 'kyiv', host_iso: 'UA', semi1_date: null, semi2_date: null, final_date: null, indexable: false, stage: 'archived' };
    render(<AdminNavContext.Provider value={nav}><ContestDetailsForm year={2005} /></AdminNavContext.Provider>);
    return nav;
  };

  for (const stage of ['current', 'upcoming'] as const) {
    it(`a ${stage} year reports on and links to its live hub editorial (hub-{year})`, async () => {
      h.contest = { year: 2026, city: 'Vienna', city_slug: 'vienna', host_iso: 'AT', semi1_date: null, semi2_date: null, final_date: null, indexable: true, stage };
      h.index = { editorial: ['hub-2026'] };
      h.published['hub-2026'] = { en: editorial({ intro: 'Hub text' }), el: editorial() };
      const nav = NAV();
      render(<AdminNavContext.Provider value={nav}><ContestDetailsForm year={2026} /></AdminNavContext.Provider>);
      await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο ζωντανού διαγωνισμού: κείμενο'));
      fireEvent.click(screen.getByRole('button', { name: /Επεξεργασία κειμένου/ }));
      expect(nav.openDoc).toHaveBeenCalledWith('hub-2026');
      expect(fetchSpy.mock.calls.map(([u]) => String(u))).not.toContain('/content/pages/archive-2026.json');
      expect(h.rpc.mock.calls.filter(([n, a]) => n === 'cms_get' && (a as { p_doc_id: string }).p_doc_id === 'archive-2026')).toEqual([]);
    });
  }

  it('an archived year keeps archive-{year}, labelled "Editorial"', async () => {
    h.index = { editorial: ['archive-2005', 'hub-2005'] };
    h.published['archive-2005'] = { en: editorial({ intro: 'Archive text' }), el: editorial() };
    const nav = show();
    await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο: κείμενο'));
    fireEvent.click(screen.getByRole('button', { name: /Επεξεργασία κειμένου/ }));
    expect(nav.openDoc).toHaveBeenCalledWith('archive-2005');
  });

  it('none: no draft and not published; the link opens archive-{year}', async () => {
    const nav = show();
    await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο: κανένα'));
    fireEvent.click(screen.getByRole('button', { name: /Προσθήκη κειμένου/ }));
    expect(nav.openDoc).toHaveBeenCalledWith('archive-2005');
  });

  it('text: from the draft when there is one (the published doc is not read)', async () => {
    h.drafts['archive-2005'] = { doc_id: 'archive-2005', doc_type: 'archive-editorial', data: { en: editorial({ intro: 'Hi' }), el: editorial() }, updated_at: 'x' };
    h.index = { editorial: ['archive-2005'] };
    h.published['archive-2005'] = { en: editorial({ intro: 'Hi', image: IMG }), el: editorial() };
    show();
    await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο: κείμενο'));
    expect(screen.getByRole('button', { name: /Επεξεργασία κειμένου/ })).toBeTruthy();
  });

  it('text + image: from the published doc when there is no draft', async () => {
    h.index = { editorial: ['archive-2005'] };
    h.published['archive-2005'] = { en: editorial({ blocks: [{ type: 'text', body: 'x' }], image: IMG }), el: editorial({ image: IMG }) };
    show();
    await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο: κείμενο + εικόνα'));
  });

  it('only informs: the indexable switch is unchanged by it', async () => {
    h.index = { editorial: ['archive-2005'] };
    h.published['archive-2005'] = { en: editorial({ intro: 'Hi', image: IMG }), el: editorial() };
    show();
    await waitFor(() => expect(screen.getByTestId('editorial-level').textContent).toBe('Κείμενο: κείμενο + εικόνα'));
    expect((screen.getByRole('checkbox', { name: 'Ορατό στις μηχανές αναζήτησης' }) as HTMLInputElement).checked).toBe(false);
    expect(h.rpc.mock.calls.filter(([n]) => n === 'update_contest')).toEqual([]);
  });
});
