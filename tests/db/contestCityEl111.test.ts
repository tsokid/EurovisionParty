// @vitest-environment node
// 111: the Greek city name lives with the contest (backfilled, editable,
// published).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createDb, asUser, makeAdmin } from './harness';

const ADMIN = '00000000-0000-4000-8000-000000000111';

describe('111 contests.city_el / city_in_el', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await createDb({ upTo: '111' });
    await makeAdmin(db, ADMIN, 'admin@example.test');
  }, 120_000);
  afterAll(async () => { await db?.close(); });

  it('every imported host city has its Greek name and phrase', async () => {
    const r = await db.query<{ n: number }>(
      `select count(*)::int n from public.contests where city_el is null or city_in_el is null`);
    expect(r.rows[0].n).toBe(0);
    const ath = await db.query<{ city_el: string; city_in_el: string }>(
      `select city_el, city_in_el from public.contests where city_slug = 'athens' limit 1`);
    expect(ath.rows[0]).toEqual({ city_el: 'Αθήνα', city_in_el: 'στην Αθήνα' });
  });

  it('the admin edits both through update_contest', async () => {
    await asUser(db, ADMIN);
    const y = (await db.query<{ y: number }>('select min(year) as y from public.contests')).rows[0].y;
    await db.query(`select public.update_contest($1, $2::jsonb)`, [y, JSON.stringify({ city_el: 'Λουγκάνο', city_in_el: 'στο Λουγκάνο' })]);
    const r = await db.query<{ city_el: string; city_in_el: string }>('select city_el, city_in_el from public.contests where year = $1', [y]);
    expect(r.rows[0]).toEqual({ city_el: 'Λουγκάνο', city_in_el: 'στο Λουγκάνο' });
    await asUser(db, null);
  });

  it('an empty name is refused (null means "show the English name")', async () => {
    await expect(db.query(`update public.contests set city_el = '  ' where year = (select min(year) from public.contests)`))
      .rejects.toThrow(/contests_city_el_check/);
  });

  it('the publish input carries both fields', async () => {
    await asUser(db, ADMIN);
    const r = await db.query<{ c: { city_el: string; city_in_el: string } }>(
      `select (public.publish_input(null, false)->'contests'->0) c`);
    expect(r.rows[0].c.city_el).toBeTruthy();
    expect(r.rows[0].c.city_in_el).toMatch(/^στ/);
    await asUser(db, null);
  });
});
