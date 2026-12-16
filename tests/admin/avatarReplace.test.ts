// Changing an existing avatar's picture (admin → Avatars → «Αλλαγή εικόνας»):
// fresh file names (the files are cached for a year), the row points at them,
// old uploaded files go, the original /avatars/… files that ship with the
// site stay, and a failed update removes the new uploads again.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  remove: vi.fn(),
  upload: vi.fn(),
  update: vi.fn(),
}));

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: () => ({ update: (patch: unknown) => ({ eq: (_c: string, id: string) => ({ select: () => h.update(patch, id) }) }) }),
    storage: { from: () => ({ remove: (names: string[]) => h.remove(names), upload: (...a: unknown[]) => h.upload(...a) }) },
  },
}));

import { replaceAvatarImage } from '../../src/admin/modules/avatars/avatarsApi';
import { replacementObjectNames } from '../../src/admin/modules/avatars/avatarImage';

const blob = new Blob(['x'], { type: 'image/webp' });
const files = { thumb: blob, full: blob };

describe('replaceAvatarImage', () => {
  beforeEach(() => {
    h.remove.mockReset().mockImplementation(async (names: string[]) => ({ data: names.map((name) => ({ name })), error: null }));
    h.upload.mockReset().mockResolvedValue({ error: null });
    h.update.mockReset().mockImplementation(async (_p: unknown, id: string) => ({ data: [{ id }], error: null }));
  });

  it('new names each time, valid for the table', () => {
    const a = replacementObjectNames('img-01', 'ab12cd34');
    expect(a).toEqual({ thumb: 'img-01-rab12cd34-96.webp', full: 'img-01-rab12cd34-512.webp' });
    expect(a.thumb).toMatch(/^[a-z0-9][a-z0-9-]*-96\.webp$/);
    expect(replacementObjectNames('img-01').thumb).not.toBe(replacementObjectNames('img-01').thumb);
  });

  it('a shipped avatar: uploads, points the row at the new files, keeps /avatars/… files', async () => {
    const paths = await replaceAvatarImage({ id: 'img-01', thumb_path: '/avatars/img-01-96.webp?v=1', full_path: '/avatars/img-01-512.webp?v=1' }, files);
    expect(paths.thumb_path).toMatch(/^img-01-r[a-z0-9]+-96\.webp$/);
    expect(h.upload).toHaveBeenCalledTimes(2);
    expect(h.update).toHaveBeenCalledWith(paths, 'img-01');
    expect(h.remove).not.toHaveBeenCalled();
  });

  it('an uploaded avatar: the old bucket files are removed after the switch', async () => {
    await replaceAvatarImage({ id: 'up-1', thumb_path: 'up-1-96.webp', full_path: 'up-1-512.webp' }, files);
    expect(h.remove).toHaveBeenCalledWith(['up-1-96.webp', 'up-1-512.webp']);
  });

  it('a failed update removes the new uploads and shows the error', async () => {
    h.update.mockResolvedValue({ data: null, error: { message: 'denied' } });
    await expect(replaceAvatarImage({ id: 'up-1', thumb_path: 'up-1-96.webp', full_path: 'up-1-512.webp' }, files)).rejects.toMatchObject({ message: 'denied' });
    const removed = h.remove.mock.calls[0][0] as string[];
    expect(removed).toHaveLength(2);
    expect(removed.every((n) => n.startsWith('up-1-r'))).toBe(true);
  });

  it('no row updated (RLS) counts as a failure', async () => {
    h.update.mockResolvedValue({ data: [], error: null });
    await expect(replaceAvatarImage({ id: 'up-1', thumb_path: 'up-1-96.webp', full_path: 'up-1-512.webp' }, files)).rejects.toThrow(/δεν βρέθηκε/);
  });
});
