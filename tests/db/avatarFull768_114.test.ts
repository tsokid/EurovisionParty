// @vitest-environment node
// 114: the big avatar file may be named -512 or -768; nothing else passes.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createDb } from './harness';

const insert = (db: PGlite, id: string, full: string) =>
  db.query(`insert into public.avatars (id, title_en, thumb_path, full_path) values ($1, 'T', $2, $3)`, [id, `${id}-96.webp`, full]);

describe('114 avatar full 768', () => {
  let db: PGlite;
  beforeAll(async () => { db = await createDb(); }, 120_000);
  afterAll(async () => { await db?.close(); });

  it('accepts 768 and 512 uploads and the shipped static paths', async () => {
    await insert(db, 't114-a', 't114-a-768.webp');
    await insert(db, 't114-b', 't114-b-r1a2b3-512.webp');
    await insert(db, 't114-c', '/avatars/x-512.webp?v=ab12');
    const n = await db.query<{ n: number }>(`select count(*)::int as n from public.avatars where id like 't114-%'`);
    expect(n.rows[0].n).toBe(3);
  });

  it('refuses other sizes and names', async () => {
    await expect(insert(db, 't114-d', 't114-d-1024.webp')).rejects.toThrow(/avatars_full_path_check/);
    await expect(insert(db, 't114-e', 't114-e-768.png')).rejects.toThrow(/avatars_full_path_check/);
  });
});
