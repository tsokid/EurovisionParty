// 112: the host role can move to me in the lobby; the live player list
// carries it to my own `player`, so the start button appears without a reload.
import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from '@/stores/gameStore';
import type { Player } from '@/lib/types';

const p = (id: string, is_host: boolean, total_points = 0) => ({ id, is_host, total_points, name: id }) as unknown as Player;

beforeEach(() => useGameStore.getState().reset());

describe('setPlayers keeps my is_host in step with the room list', () => {
  it('I become host when the list says so', () => {
    useGameStore.getState().setPlayer(p('me', false));
    useGameStore.getState().setPlayers([p('old', false), p('me', true)]);
    expect(useGameStore.getState().player?.is_host).toBe(true);
  });

  it('nothing else of mine is taken from the list, and an unchanged role keeps the same object', () => {
    const me = { ...p('me', false), points_spent: 40 } as Player;
    useGameStore.getState().setPlayer(me);
    useGameStore.getState().setPlayers([{ ...p('me', false), points_spent: 0 } as Player]);
    expect(useGameStore.getState().player).toBe(me);
  });

  it('with no player of mine (not in a room), nothing changes', () => {
    useGameStore.getState().setPlayers([p('x', true)]);
    expect(useGameStore.getState().player).toBeNull();
  });
});
