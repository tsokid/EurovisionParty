// The Supabase client, loaded on first use (speed step 6, 30 Nov).
//
// supabase-js is ~160 KB. The public pages need it only for a visitor who
// has played before (their rooms in the header, their session) or who opens
// the create/join form. Everything on that path asks for the client here, so
// the public bundle does not carry it; the game chunk imports it directly.
import type { SupabaseClient } from '@supabase/supabase-js';

let pending: Promise<SupabaseClient> | null = null;

/** The shared client (src/lib/supabase.ts), fetched once. */
export function loadSupabase(): Promise<SupabaseClient> {
  if (!pending) {
    pending = import('./supabase').then((m) => m.supabase).catch((e: unknown) => {
      pending = null; // a failed load is tried again next time
      throw e;
    });
  }
  return pending;
}

/**
 * A Supabase session is stored in this browser (supabase-js keeps it under
 * `sb-<project>-auth-token`). Without one there is nothing to read, so the
 * client need not be loaded at all.
 */
export function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^sb-.+-auth-token$/.test(k)) return true;
    }
  } catch { /* no storage */ }
  return false;
}
