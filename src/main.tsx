import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

// A tab asks for a new version of the site only when it comes back to the
// front (no timer: a background tab does nothing). A new service worker
// reloads the tab in front; a hidden tab is told and reloads when it comes
// back to the front (public/sw-reload.js, 28 Nov 2026).
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let newVersion = false;
  const check = () => { void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => undefined); };
  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    if ((e.data as { type?: string } | null)?.type !== 'new-version') return;
    if (document.visibilityState === 'visible') location.reload();
    else newVersion = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (newVersion) location.reload();
    else check();
  });
}
import { RouterProvider } from 'react-router-dom';
import { reloadForNewVersion } from './lib/chunkReload';
import { router, routerReady } from './routes';
import ErrorBoundary from './components/ErrorBoundary';
import i18n, { i18nReady } from './i18n';
import { localeFromPath } from './lib/seo/locale';
import { startApp } from './lib/bootMode';
import { seedContentFromDom } from './lib/seo/contentCache';
import './index.css';

// A file a lazy screen needs (e.g. the stage effects) failed to load: Vite
// reports it here. Reload once onto the new version (chunkReload.ts); the
// failure still reaches the screen, which shows its own fallback meanwhile.
window.addEventListener('vite:preloadError', () => {
  reloadForNewVersion();
});

const root = document.getElementById('root')!;
// Screens that animate (the game, the join form) set framer-motion's
// reducedMotion="user" themselves: the public pages do not load it.
const app = (
  <StrictMode>
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  </StrictMode>
);

void startApp(
  root,
  async () => {
    // Match the server render: set language from the URL before hydrating.
    // The page's strings load first (only its language, src/i18n/index.ts).
    await i18nReady;
    const lang = localeFromPath(location.pathname);
    if (lang) await i18n.changeLanguage(lang);
    // Content the prerendered page was built from, so hydration renders the same data.
    seedContentFromDom(document);
    // Lazy routes (the game) load their chunk first: hydrating before that
    // would render nothing where the server rendered the page.
    await routerReady(router);
  },
  (mode) => {
    if (mode === 'hydrate') hydrateRoot(root, app);
    else createRoot(root).render(app);
  },
);
