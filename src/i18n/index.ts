import i18n, { type BackendModule, type ResourceLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import el from './locales/el.json';

// The UI strings. The server render (prerender) and the tests hold both
// languages up front. The browser loads only the page's language and fetches
// the other one when it is switched to (speed step 7, 30 Nov): en and el
// have the same keys (tests/i18n/localeParity.test.ts), so no fallback
// language is loaded next to the active one.
// Outside Vite (scripts run with tsx) there is no import.meta.env: bundled too.
const BUNDLED = typeof import.meta.env === 'undefined' || import.meta.env.SSR || import.meta.env.MODE === 'test';

type Strings = ResourceLanguage;
// In the browser build BUNDLED is false at compile time, so these two
// imports are unused there and dropped from the bundle.
const eager: Record<string, Strings> = BUNDLED ? { en, el } : {};
const lazy: Record<string, () => Promise<Strings>> = {
  en: () => import('./locales/en.json').then((m) => m.default),
  el: () => import('./locales/el.json').then((m) => m.default),
};

const backend: BackendModule = {
  type: 'backend',
  init() {},
  read(lng, _ns, done) {
    const load = lazy[lng];
    if (!load) return done(null, {});
    load().then((strings) => done(null, strings), (e: unknown) => done(e as Error, false));
  },
};

/** The page's language from its URL (/en/…, /el/…), else English (the game and admin start there). */
function firstLanguage(): string {
  if (typeof location === 'undefined') return 'en';
  return /^\/(en|el)(\/|$)/.exec(location.pathname)?.[1] ?? 'en';
}

if (!BUNDLED) i18n.use(backend);

/** Resolves once the first language's strings are in (at once in the server render and tests). */
export const i18nReady = i18n.use(initReactI18next).init({
  ...(BUNDLED
    ? { resources: Object.fromEntries(Object.entries(eager).map(([lng, strings]) => [lng, { translation: strings }])) }
    : {}),
  lng: BUNDLED ? 'en' : firstLanguage(),
  fallbackLng: BUNDLED ? 'en' : false,
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', lng);
  }
});

export default i18n;
