import { lazy, Suspense } from 'react';
import { AdminLoadBoundary } from './AdminLoadBoundary';
import { importWithReload } from '../lib/chunkReload';

// The admin (and everything it imports) loads as its own chunk on /admin only.
// /admin is never prerendered; the SSR build merely needs this to import.
// The chunk is not precached by the service worker (vite.config.ts), so a
// failed load (e.g. a stale chunk name after a deploy) reloads the tab once,
// then offers a reload. The rejection is tagged so the boundary tells it from
// a runtime error in the admin.
const AdminRoute = lazy(() => importWithReload(() => import('./AdminRoute')));

export default function LazyAdminRoute() {
  return (
    <AdminLoadBoundary>
      <Suspense fallback={null}>
        <AdminRoute />
      </Suspense>
    </AdminLoadBoundary>
  );
}
