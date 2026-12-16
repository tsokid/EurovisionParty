// The rooms this browser remembers (localStorage) and the join errors the
// form translates. Apart from useRoom so the public pages can use them
// without the game's code and the Supabase client (speed, 30 Nov).

/** joinRoom's error for a wrong room password (the join form keys off it). */
export const WRONG_PASSWORD_ERROR = 'Wrong password. Try again.';
/** joinRoom's error after too many failed attempts (095 join_room). */
export const TOO_MANY_ATTEMPTS_ERROR = 'Too many attempts. Wait a few minutes and try again.';

/** Known room errors (English, as thrown) → i18n keys, so the join form shows them in the reader's language. */
export const ROOM_ERROR_KEYS: Record<string, string> = {
  [WRONG_PASSWORD_ERROR]: 'errors.wrongPassword',
  [TOO_MANY_ATTEMPTS_ERROR]: 'errors.tooManyAttempts',
  'Room not found. Check the code.': 'errors.roomNotFound',
  'Room is full. No more players can join.': 'errors.roomFull',
  'That name is taken in this room. Choose another.': 'errors.nameTaken',
  'Failed to join room': 'errors.failedJoinRoom',
  'Failed to create room': 'errors.failedCreateRoom',
  // 113: the database refuses rooms while creation is closed.
  room_creation_closed: 'errors.roomCreationClosed',
};

// --- localStorage helpers for multi-room rejoin ---
const STORAGE_KEY = 'europarty_rooms';

interface RoomSession {
  playerId: string;
  roomId: string;
}

/**
 * Remembers the room on this device for a rejoin (by the player's own id).
 * The room password is never stored (security pack 2d): a plain password in
 * localStorage outlives the party and is readable by anything on the page.
 */
export function saveRoomSession(roomCode: string, playerId: string, roomId: string) {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    existing[roomCode.toUpperCase()] = { playerId, roomId } satisfies RoomSession;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch { /* ignore */ }
}

/** Removes passwords that older versions stored with the room sessions. */
export function dropStoredPasswords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || !raw.includes('"password"')) return;
    const existing = JSON.parse(raw) as Record<string, RoomSession & { password?: string }>;
    for (const k of Object.keys(existing)) delete existing[k].password;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch { /* ignore */ }
}

export function getRoomSession(roomCode: string): RoomSession | null {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return existing[roomCode.toUpperCase()] || null;
  } catch {
    return null;
  }
}

/** Clean up stale localStorage entries (keep only last 10) */
export function cleanupStaleSessions() {
  dropStoredPasswords();
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const keys = Object.keys(existing);
    if (keys.length > 10) {
      // Keep only last 10 entries
      const toKeep = keys.slice(-10);
      const cleaned: Record<string, RoomSession> = {};
      for (const k of toKeep) cleaned[k] = existing[k];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
  } catch { /* ignore */ }
}
