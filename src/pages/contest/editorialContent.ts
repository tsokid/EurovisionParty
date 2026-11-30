// Data side of the editorial layer (see EditorialLayer.tsx): the doc and the
// description override. Its FAQ blocks reach the page's JSON-LD through
// mergeFaqJsonLd (components/cms/extraFaq.ts), as the static pages' do.
// Kept apart from the components (react-refresh).
import type { CmsBlock, CmsImageValue } from '../../components/cms/mediaTypes';
import { usePageContent } from '../../lib/cms/usePageContent';

/** One locale of an editorial doc as published (schemas/editorial.ts). */
export interface Editorial {
  /** Replaces the page's H1 when set (schemas/editorial.ts). */
  heroTitle?: string;
  /** Replaces the line under the H1 when set. */
  heroLede?: string;
  intro: string;
  image?: CmsImageValue;
  blocks: CmsBlock[];
  metaDescription?: string;
}

/**
 * The page's editorial in the active locale (null: none), and whether it is
 * still loading. A page shows its body only once `pending` is false, so an
 * editorial that arrives after a client navigation does not push the data
 * tables down (CMS 3c leftover "no layout shift when editorial loads"). On
 * the server and after hydration it is never pending; a page with no
 * editorial knows it from the cached index at once.
 */
export function useEditorialState(docId: string): { editorial: Editorial | null; pending: boolean } {
  const state = usePageContent<Editorial>(docId, { optional: true });
  return { editorial: state.status === 'ready' ? state.data : null, pending: state.status === 'loading' };
}

/** The page's editorial in the active locale, or null (none, or not loaded yet). */
export function useEditorial(docId: string): Editorial | null {
  return useEditorialState(docId).editorial;
}

/** The editorial's own text for a hero field when set (not blank), else the page's templated one. */
export function editorialHero(e: Editorial | null, field: 'heroTitle' | 'heroLede', templated: string): string {
  const own = typeof e?.[field] === 'string' ? e[field]!.trim() : '';
  return own || templated;
}

/** metaDescription when the editorial sets one, else the page's own description. */
export function editorialDescription(e: Editorial | null, templated: string): string {
  const own = typeof e?.metaDescription === 'string' ? e.metaDescription.trim() : '';
  return own || templated;
}
