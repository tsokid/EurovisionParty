// @vitest-environment node
// 113: room creation is closed until a super admin opens it; super admins
// can always create rooms (tests), and the server's own writes are not gated.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createDb, asUser, makeAdmin } from './harness';

const PLAYER = 'a0000000-0000-4000-8000-000000000113';
const ADMIN = 'a0000000-0000-4000-8000-000000000213';

describe('113 room creation switch', () => {
  let db: PGlite;
  let n = 0;
  const create = async (uid: string | null) => {
    await asUser(db, uid);
    try {
      await db.query(`select public.create_room_with_password($1, 'Host', 'pw1234')`, [`RC${++n}`.padEnd(6, 'X')]);
      return 'ok';
    } catch (e) {
      return (e as Error).message;
    } finally {
      await asUser(db, null);
    }
  };
  const direct = async (uid: string) => {
    await asUser(db, uid);
    try {
      await db.query(`insert into public.rooms (code, host_id, host_name) values ($1, $2, 'Host')`, [`RD${++n}`.padEnd(6, 'X'), uid]);
      return 'ok';
    } catch (e) {
      return (e as Error).message;
    } finally {
      await asUser(db, null);
    }
  };
  const setOpen = async (uid: string, open: boolean) => {
    await asUser(db, uid);
    try {
      await db.query('select public.set_room_creation_open($1)', [open]);
      return 'ok';
    } catch (e) {
      return (e as Error).message;
    } finally {
      await asUser(db, null);
    }
  };

  beforeAll(async () => {
    db = await createDb({ upTo: '113' });
    await db.exec(`insert into auth.users (id) values ('${PLAYER}')`);
    await makeAdmin(db, ADMIN, 'admin@example.com');
  }, 120_000);
  afterAll(async () => { await db?.close(); });

  it('starts closed: a player cannot create a room, by the RPC or a direct insert', async () => {
    expect(await create(PLAYER)).toMatch(/room_creation_closed/);
    expect(await direct(PLAYER)).toMatch(/room_creation_closed/);
  });

  it('a super admin can still create rooms while closed', async () => {
    expect(await create(ADMIN)).toBe('ok');
  });

  it('server-side writes (no signed-in user) are not gated', async () => {
    await db.query(`insert into public.rooms (code, host_id, host_name) values ('SRV113', $1, 'Host')`, [PLAYER]);
    expect((await db.query(`select 1 from public.rooms where code = 'SRV113'`)).rows).toHaveLength(1);
  });

  it('only a super admin can flip the switch', async () => {
    expect(await setOpen(PLAYER, true)).toMatch(/not_admin/);
    expect(await create(PLAYER)).toMatch(/room_creation_closed/);
  });

  it('opened by an admin: players create rooms; closed again: they cannot', async () => {
    expect(await setOpen(ADMIN, true)).toBe('ok');
    expect(await create(PLAYER)).toBe('ok');
    const s = (await db.query<{ room_creation_open: boolean; updated_by: string }>(
      'select room_creation_open, updated_by from public.site_settings')).rows[0];
    expect(s).toEqual({ room_creation_open: true, updated_by: ADMIN });
    expect(await setOpen(ADMIN, false)).toBe('ok');
    expect(await create(PLAYER)).toMatch(/room_creation_closed/);
  });
});
