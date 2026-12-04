// The intel market names the countries of the room's own year (2027 has
// entrants the old fixed 2026 list does not know), not their bare code.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../../src/i18n';
import { useGameStore } from '../../../src/stores/gameStore';
import type { Country, Player, Room } from '../../../src/lib/types';

const h = vi.hoisted(() => ({ byId: new Map<string, Country>() }));

vi.mock('../../../src/hooks/useParticipants', () => ({
  useParticipants: () => ({ participants: [...h.byId.values()], byId: h.byId, loading: false, source: 'db' }),
}));

vi.mock('../../../src/lib/supabase', () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [{ reveal_type: 'top3' }], error: null }).then(ok),
  };
  return {
    supabase: {
      from: () => chain,
      rpc: (name: string) => Promise.resolve(name === 'get_intel_reveal'
        ? { data: { available: true, data: ['BG', 'SE', 'XX'] }, error: null }
        : { data: null, error: null }),
    },
  };
});

import IntelMarket from '../../../src/components/intel/IntelMarket';

const country = (id: string, name: string, name_el: string): Country =>
  ({ id, name, name_el, flag: '', artist: '', song: '', language: '', semi: 'big5' }) as Country;

beforeAll(async () => { await i18n.changeLanguage('el'); });
beforeEach(() => {
  h.byId = new Map([['BG', country('BG', 'Bulgaria', 'Βουλγαρία')]]);
  useGameStore.setState({
    room: { id: 'r1', year: 2027 } as unknown as Room,
    player: { id: 'p1', total_points: 500, points_spent: 0 } as unknown as Player,
  });
});

describe('IntelMarket', () => {
  it('names a country from the room year line-up, falls back to the 2026 list, and shows an unknown code as is', async () => {
    render(<IntelMarket />);
    expect(await screen.findByText('1. Βουλγαρία')).toBeTruthy(); // 2027 line-up (not in the 2026 list)
    expect(screen.getByText(/^2\. .*Σουηδία$/)).toBeTruthy(); // fallback: the 2026 list
    expect(screen.getByText('3. XX')).toBeTruthy(); // nobody knows it: the code
  });
});
