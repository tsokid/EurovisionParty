// A page file that fails to load after a deploy (29 Nov 2026).
//
// A tab that was open during a deploy still runs the old code. When it asks
// for one of the old files (the game, the admin) and the new service worker
// has already dropped them, the import fails. The tab then reloads once onto
// the new version: the server keeps all game progress (099). A second failure
// within RELOAD_WINDOW_MS is not reloaded again (no loop); the caller shows
// an error with a reload button instead.
import { isChunkLoadError, markChunkLoadError } from '../admin/chunkLoadError';

const KEY = 'chunk-reload-at';
export const RELOAD_WINDOW_MS = 30_000;

/** Set once this tab has started a reload (Vite's event and a lazy route may both see one failure). */
let reloading = false;

/** Tests only. */
export function __resetChunkReload() {
  reloading = false;
}

/** Reloads the tab unless it already did so in the last RELOAD_WINDOW_MS. True when it reloads. */
export function reloadForNewVersion(now = Date.now(), reload: () => void = () => location.reload()): boolean {
  if (reloading) return true;
  let last = 0;
  try {
    last = Number(sessionStorage.getItem(KEY)) || 0;
  } catch {
    return false; // no storage: no way to stop a loop, so do not reload
  }
  if (now - last < RELOAD_WINDOW_MS) return false;
  try {
    sessionStorage.setItem(KEY, String(now));
  } catch {
    return false;
  }
  reloading = true;
  reload();
  return true;
}

/**
 * Wraps a lazy `import()`: a failed file load reloads the tab once (the
 * returned promise then never settles, so nothing renders an error in the
 * meantime); otherwise the error is rethrown, tagged as a load failure.
 */
export function importWithReload<T>(load: () => Promise<T>, reload?: () => void): Promise<T> {
  return load().catch((e: unknown) => {
    if (isChunkLoadError(e) && reloadForNewVersion(Date.now(), reload)) return new Promise<T>(() => {});
    throw isChunkLoadError(e) ? markChunkLoadError(e) : e;
  });
}
