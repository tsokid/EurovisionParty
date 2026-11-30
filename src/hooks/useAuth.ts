import { useState, useEffect, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { hasStoredSession, loadSupabase } from '../lib/supabaseLazy';
import { cleanupStaleSessions } from '../lib/roomSession';

interface UseAuthReturn {
  session: Session | null;
  userId: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export function useAuth(): UseAuthReturn {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const ensureSession = useCallback(async () => {
    try {
      // Only reads the session: a visit creates no account. The anonymous
      // user is made on create/join (ensureUser), 23 Nov 2026. With no
      // stored session the Supabase client is not even loaded (30 Nov).
      if (!hasStoredSession()) return;
      const supabase = await loadSupabase();
      const { data: { session: existing } } = await supabase.auth.getSession();
      setSession(existing);
    } catch (err) {
      console.error('[useAuth] Failed to initialise auth:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    cleanupStaleSessions();
    ensureSession();

    // Listen to future auth state changes (token refresh, sign-out, etc.)
    // once the client is loaded; a later create/join loads it.
    let stop: (() => void) | null = null;
    let live = true;
    const listen = () => {
      void loadSupabase().then((supabase) => {
        if (!live) return;
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
          setSession(newSession);
        });
        stop = () => subscription.unsubscribe();
      }).catch(() => { /* offline: the session stays as read */ });
    };
    if (hasStoredSession()) listen();

    return () => {
      live = false;
      stop?.();
    };
  }, [ensureSession]);

  return {
    session,
    userId: session?.user?.id ?? null,
    isLoading,
    isAuthenticated: !!session,
  };
}
