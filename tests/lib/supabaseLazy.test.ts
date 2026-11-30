import { describe, it, expect, beforeEach } from 'vitest';
import { hasStoredSession } from '@/lib/supabaseLazy';

beforeEach(() => localStorage.clear());

describe('hasStoredSession (the public pages load Supabase only with one)', () => {
  it('false in a browser that never played', () => {
    localStorage.setItem('europarty_rooms', '{}');
    expect(hasStoredSession()).toBe(false);
  });
  it('true when supabase-js has stored a session', () => {
    localStorage.setItem('sb-ameneqrrfdhntfzvchnn-auth-token', '{"access_token":"x"}');
    expect(hasStoredSession()).toBe(true);
  });
  it('a similar key that is not a session does not count', () => {
    localStorage.setItem('sb-ameneqrrfdhntfzvchnn-auth-token-code-verifier', 'x');
    expect(hasStoredSession()).toBe(false);
  });
});
