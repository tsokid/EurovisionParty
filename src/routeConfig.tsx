import { Navigate } from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
// NotFoundPage is rendered only inside LocaleRoot (locale child `*` route)
// so its LocaleLink usage is safe. Unprefixed unknown paths redirect.
// The admin loads as its own chunk (see LazyAdminRoute).
import LazyAdminRoute from './admin/LazyAdminRoute';
import LocaleRoot from './components/seo/LocaleRoot';
import LocaleRedirect from './components/seo/LocaleRedirect';
import { RouteError } from './components/RouteError';
import { importWithReload } from './lib/chunkReload';
import HowToPlayPage from './pages/seo/HowToPlayPage';
import EurovisionNightPage from './pages/seo/EurovisionNightPage';
import EurovisionGamesPage from './pages/seo/EurovisionGamesPage';
import EurovisionPartyPage from './pages/seo/EurovisionPartyPage';
import EurovisionTriviaPage from './pages/seo/EurovisionTriviaPage';
import PredictionsPage from './pages/seo/PredictionsPage';
import FAQPage from './pages/seo/FAQPage';
import RulesPage from './pages/seo/RulesPage';
import ScoringPage from './pages/seo/ScoringPage';
import AboutPage from './pages/seo/AboutPage';
import PrivacyPage from './pages/seo/PrivacyPage';
import TermsPage from './pages/seo/TermsPage';
import EurovisionDuelsPage from './pages/seo/EurovisionDuelsPage';
import DashboardPage from './pages/seo/DashboardPage';
import CookiesPage from './pages/seo/CookiesPage';
import WinnersPage from './pages/seo/WinnersPage';
import HubPage from './pages/contest/HubPage';
import HubSchedulePage from './pages/contest/HubSchedulePage';
import HubSemifinalsPage from './pages/contest/HubSemifinalsPage';
import HubSongsPage from './pages/contest/HubSongsPage';
import PastContestsPage from './pages/contest/PastContestsPage';
import ArchiveYearPage from './pages/contest/ArchiveYearPage';
import CountriesPage from './pages/contest/CountriesPage';
import CountryPage from './pages/contest/CountryPage';

/**
 * The URL patterns that open the admin. React Router ranks routes by how
 * specific they are, not by order, so a bare `/admin/*` loses to the locale
 * tree (`/admin/pages` would match `/:locale/:slug`). Each admin section is
 * listed with its static segment, which outranks every locale route;
 * `/admin/:screen` and `/admin/:screen/:item` tie with the locale routes of
 * the same depth and win by coming first in `routes`, and `/admin/:screen/*`
 * takes anything deeper. The admin picks the screen itself (AdminScreens),
 * and unknown screens get its "Nothing here". tests/admin/adminAccess.test.tsx
 * checks that every /admin URL reaches the admin.
 */
export const ADMIN_ROUTE_PATTERNS = [
  '/admin',
  '/admin/header',
  '/admin/header/*',
  '/admin/footer/*',
  '/admin/pages/*',
  '/admin/publish/*',
  '/admin/contests/*',
  '/admin/countries/*',
  '/admin/game/*',
  '/admin/media/*',
  '/admin/settings/*',
  '/admin/system/*',
  '/admin/:screen',
  '/admin/:screen/:item',
  '/admin/:screen/*',
];

/** Locale child route paths fed by content data, not PAGE_REGISTRY (excluded from route parity). */
export const DYNAMIC_ROUTE_PATHS = [':slug', 'past-contests', 'past-contests/:slug', 'countries', 'countries/:slug'];

export const routes: RouteObject[] = [
  // Game + admin own their own chrome
  // The game (quiz, duels, predictions, results, animations) is its own chunk:
  // public pages do not download it (speed plan, 23 Nov 2026). main.tsx waits
  // for the route's chunk before hydrating.
  // A file that fails to load after a deploy reloads the tab once (chunkReload.ts).
  {
    path: '/room/:roomCode',
    lazy: async () => ({ Component: (await importWithReload(() => import('./pages/RoomPage'))).RoomPage }),
    errorElement: <RouteError />,
  },
  // Every admin screen has its own URL under /admin/* (src/admin/paths.ts);
  // the admin's own <Routes> picks the screen. See ADMIN_ROUTE_PATTERNS.
  ...ADMIN_ROUTE_PATTERNS.map((path) => ({ path, element: <LazyAdminRoute /> })),

  // Locale-prefixed public surface
  {
    path: '/:locale',
    element: <LocaleRoot />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'how-to-play', element: <HowToPlayPage /> },
      { path: 'eurovision-night', element: <EurovisionNightPage /> },
      { path: 'eurovision-games', element: <EurovisionGamesPage /> },
      { path: 'eurovision-party', element: <EurovisionPartyPage /> },
      { path: 'eurovision-trivia', element: <EurovisionTriviaPage /> },
      { path: 'eurovision-predictions', element: <PredictionsPage /> },
      { path: 'faq', element: <FAQPage /> },
      { path: 'rules', element: <RulesPage /> },
      { path: 'scoring', element: <ScoringPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'duels', element: <EurovisionDuelsPage /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'cookies', element: <CookiesPage /> },
      { path: 'winners', element: <WinnersPage /> },

      // Data-driven pages (src/lib/seo/dynamicPages.ts). Each renders
      // NotFoundPage (404) for a slug the content index does not know.
      // Static siblings above rank higher, so e.g. `eurovision-predictions`
      // never reaches `:slug`. React Router v7 has no partial segments
      // (`eurovision-:year`), so the hub is `:slug`, parsed with hubYearFromSlug.
      {
        path: ':slug',
        children: [
          { index: true, element: <HubPage /> },
          { path: 'schedule', element: <HubSchedulePage /> },
          { path: 'semifinals', element: <HubSemifinalsPage /> },
          { path: 'songs', element: <HubSongsPage /> },
        ],
      },
      { path: 'past-contests', element: <PastContestsPage /> },
      { path: 'past-contests/:slug', element: <ArchiveYearPage /> },
      { path: 'countries', element: <CountriesPage /> },
      { path: 'countries/:slug', element: <CountryPage /> },

      { path: '*', element: <NotFoundPage /> },
    ],
  },

  // Legacy unprefixed → redirect to locale
  { path: '/', element: <LocaleRedirect /> },
  { path: '/online-games', element: <Navigate to="/en/eurovision-games" replace /> },
  { path: '/mobile-games', element: <Navigate to="/en/eurovision-games" replace /> },
  { path: '/how-to-play', element: <LocaleRedirect /> },
  { path: '/eurovision-night', element: <LocaleRedirect /> },
  { path: '/eurovision-games', element: <LocaleRedirect /> },
  { path: '/eurovision-party', element: <LocaleRedirect /> },
  { path: '/eurovision-trivia', element: <LocaleRedirect /> },
  { path: '/eurovision-predictions', element: <LocaleRedirect /> },
  { path: '/faq', element: <LocaleRedirect /> },
  { path: '/rules', element: <LocaleRedirect /> },
  { path: '/scoring', element: <LocaleRedirect /> },
  { path: '/about', element: <LocaleRedirect /> },
  { path: '/privacy', element: <LocaleRedirect /> },
  { path: '/terms', element: <LocaleRedirect /> },
  { path: '/duels', element: <LocaleRedirect /> },
  { path: '/dashboard', element: <LocaleRedirect /> },
  { path: '/cookies', element: <LocaleRedirect /> },
  { path: '/winners', element: <LocaleRedirect /> },

  // Catch-all: redirect unknown unprefixed paths into the locale-scoped
  // tree so NotFoundPage renders inside LocaleProvider (LocaleLink needs it).
  { path: '*', element: <LocaleRedirect /> },
];
