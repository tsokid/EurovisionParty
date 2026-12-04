// @vitest-environment node
// 112: the host leaves the lobby → the longest-waiting active player is the
// new host, so the room can still be started.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createDb, asUser } from './harness';

const H = 'a0000000-0000-4000-8000-000000000112';
const A = 'a0000000-0000-4000-8000-000000000212';
const B = 'a0000000-0000-4000-8000-000000000312';
const LOBBY = '10000000-0000-4000-8000-000000000112';
const LIVE = '10000000-0000-4000-8000-000000000212';
const ALONE = '10000000-0000-4000-8000-000000000312';

describe('112 host hand-over in the lobby', () => {
  let db: PGlite;
  const one = async <T>(sql: string, p: unknown[] = []): Promise<T> => (await db.query<T>(sql, p)).rows[0];
  const host = (room: string) => one<{ name: string; host_id: string; host_name: string }>(
    `select p.name, r.host_id, r.host_name from public.players p join public.rooms r on r.id = p.room_id where p.room_id = $1 and p.is_host`, [room]);

  beforeAll(async () => {
    db = await createDb({ upTo: '112' });
    await db.exec(`
      insert into auth.users (id) values ('${H}'), ('${A}'), ('${B}');
      insert into public.rooms (id, code, host_id, host_name, phase) values
        ('${LOBBY}', 'HO112', '${H}', 'Host', 'lobby'),
        ('${LIVE}', 'HO212', '${H}', 'Host', 'voting_live'),
        ('${ALONE}', 'HO312', '${H}', 'Host', 'lobby');
      insert into public.players (room_id, user_id, name, is_host, joined_at) values
        ('${LOBBY}', '${H}', 'Host', true, now() - interval '30 minutes'),
        ('${LOBBY}', '${B}', 'Bea', false, now() - interval '10 minutes'),
        ('${LOBBY}', '${A}', 'Ari', false, now() - interval '20 minutes'),
        ('${LIVE}', '${H}', 'Host', true, now()), ('${LIVE}', '${A}', 'Ari', false, now()),
        ('${ALONE}', '${H}', 'Host', true, now());
    `);
  }, 120_000);
  afterAll(async () => { await db?.close(); });

  it('the host closes the tab in the lobby: the player who waited longest becomes host, and can start', async () => {
    await asUser(db, H);
    await db.query(`update public.players set status = 'away' where room_id = $1 and user_id = $2`, [LOBBY, H]);
    await asUser(db, null);
    expect(await host(LOBBY)).toEqual({ name: 'Ari', host_id: A, host_name: 'Ari' });
    const ari = await one<{ id: string }>(`select id from public.players where room_id = $1 and user_id = $2`, [LOBBY, A]);
    await asUser(db, A);
    const r = await one<{ phase: string }>(`select public.advance_room_phase($1, $2) as phase`, [LOBBY, ari.id]);
    expect(r.phase).toBe('pre_night');
    await asUser(db, null);
  });

  it('the former host, back in the room, is an ordinary player', async () => {
    await db.query(`update public.players set status = 'active' where room_id = $1 and user_id = $2`, [LOBBY, H]);
    const h = await one<{ is_host: boolean }>(`select is_host from public.players where room_id = $1 and user_id = $2`, [LOBBY, H]);
    expect(h.is_host).toBe(false);
  });

  it('after the lobby the host keeps the role', async () => {
    await db.query(`update public.players set status = 'exited' where room_id = $1 and user_id = $2`, [LIVE, H]);
    expect((await host(LIVE)).name).toBe('Host');
  });

  it('with nobody else active, nothing changes', async () => {
    await db.query(`update public.players set status = 'away' where room_id = $1`, [ALONE]);
    expect((await host(ALONE)).name).toBe('Host');
  });

  it("works when the host's own app (a client, not the superuser) marks it away", async () => {
    const ROOM = '10000000-0000-4000-8000-000000000412';
    await db.exec(`
      insert into public.rooms (id, code, host_id, host_name, phase) values ('${ROOM}', 'HO412', '${H}', 'Host', 'lobby');
      insert into public.players (room_id, user_id, name, is_host, joined_at) values
        ('${ROOM}', '${H}', 'Host', true, now() - interval '5 minutes'), ('${ROOM}', '${B}', 'Bea', false, now());
    `);
    // Production's client grant on players (live: these columns only), which the harness does not set up.
    await db.exec('grant select on public.players, public.rooms to authenticated; grant update (avatar_emoji, country_flag, is_active, last_seen_at, left_at, status) on public.players to authenticated;');
    await asUser(db, H);
    await db.exec('set role authenticated');
    try {
      await db.query(`update public.players set status = 'away' where room_id = $1 and user_id = $2`, [ROOM, H]);
    } finally {
      await db.exec('reset role');
      await asUser(db, null);
    }
    expect(await host(ROOM)).toEqual({ name: 'Bea', host_id: B, host_name: 'Bea' });
  });

  it('a client still cannot make itself host', async () => {
    await asUser(db, B);
    await db.exec('set role authenticated'); // the harness is superuser otherwise
    try {
      await expect(db.query(`update public.players set is_host = true where room_id = $1 and user_id = $2`, [LOBBY, B]))
        .rejects.toThrow(/is_host|permission/);
    } finally {
      await db.exec('reset role');
      await asUser(db, null);
    }
  });
});
