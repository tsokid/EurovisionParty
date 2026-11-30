// The steps and table blocks (spec 2026-10-30 §11's last two block types).
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import Blocks from '@/components/cms/Blocks';
import { LocaleProvider } from '@/lib/seo/LocaleContext';
import type { CmsBlock } from '@/components/cms/mediaTypes';
import { validateDocument } from '../../supabase/functions/_shared/cms/validate';

const at = (node: ReactNode) => <MemoryRouter><LocaleProvider locale="en">{node}</LocaleProvider></MemoryRouter>;
afterEach(cleanup);

const steps: CmsBlock = { type: 'steps', items: [{ title: 'Create a room', body: 'Takes **one** minute.' }, { title: 'Share the QR' }, { title: '   ' }] };
const table: CmsBlock = {
  type: 'table', caption: 'Points per place',
  columns: ['Place', 'Points'],
  rows: [{ cells: ['1st', '12'] }, { cells: ['2nd'] }, { cells: ['3rd', '8', 'extra'] }],
};

describe('steps block', () => {
  it('renders a numbered list of the non-empty steps, with their text', () => {
    render(at(<Blocks value={[steps]} />));
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('heading', { name: 'Create a room' })).toBeTruthy();
    expect(items[0].innerHTML).toMatch(/<strong[^>]*>one<\/strong>/);
    expect(items[1].className).toContain('last');
  });

  it('with no usable step renders nothing', () => {
    const { container } = render(at(<Blocks value={[{ type: 'steps', items: [] }]} />));
    expect(container.querySelector('ol')).toBeNull();
  });
});

describe('table block', () => {
  it('renders a captioned table, one cell per column (short rows padded, extra cells dropped)', () => {
    render(at(<Blocks value={[table]} />));
    const t = screen.getByRole('table');
    expect(within(t).getByText('Points per place').tagName).toBe('CAPTION');
    expect(within(t).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Place', 'Points']);
    const rows = within(t).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([['1st', '12'], ['2nd', ''], ['3rd', '8']]);
    expect(within(rows[0]).getAllByRole('cell')[1].getAttribute('data-label')).toBe('Points');
  });

  it('is in the server render (prerendered pages)', () => {
    expect(renderToString(at(<Blocks value={[table]} />))).toContain('<table class="dt dt-cms">');
  });
});

describe('validation', () => {
  const doc = (blocks: unknown[]) => ({ en: { intro: '', blocks }, el: { intro: '', blocks } });
  it('accepts both blocks in an editorial doc', () => {
    // An empty step text is '' (the editor writes it), not absent.
    const valid = { type: 'steps', items: [{ title: 'Create a room', body: 'Takes **one** minute.' }, { title: 'Share the QR', body: '' }] };
    const r = validateDocument('archive-editorial', doc([valid, table]));
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('refuses a step without a title and a table column that is empty', () => {
    expect(validateDocument('archive-editorial', doc([{ type: 'steps', items: [{ title: '' }] }])).ok).toBe(false);
    expect(validateDocument('archive-editorial', doc([{ ...table, columns: ['Place', ''] }])).ok).toBe(false);
  });
});
