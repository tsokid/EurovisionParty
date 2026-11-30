// The browser loads only the page's language, with no fallback language
// (src/i18n/index.ts): a key missing in one locale would show as its raw key.
import { describe, it, expect } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import el from '../../src/i18n/locales/el.json';

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe('UI string files', () => {
  it('en and el have exactly the same keys', () => {
    expect(keys(el).sort()).toEqual(keys(en).sort());
  });
  it('no string is empty', () => {
    const empty = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? empty(v, `${p}${k}.`) : v === '' ? [`${p}${k}`] : []));
    expect([...empty(en), ...empty(el)]).toEqual([]);
  });
});
