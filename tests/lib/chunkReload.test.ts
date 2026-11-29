import { describe, it, expect, beforeEach, vi } from 'vitest';
import { importWithReload, reloadForNewVersion, RELOAD_WINDOW_MS, __resetChunkReload } from '@/lib/chunkReload';
import { isChunkLoadError } from '@/admin/chunkLoadError';

const stale = () => new TypeError('Failed to fetch dynamically imported module: https://eurovision.games/assets/RoomPage-old.js');

beforeEach(() => {
  sessionStorage.clear();
  __resetChunkReload();
});

describe('reloadForNewVersion', () => {
  it('reloads once, then not again within the window (no loop)', () => {
    const reload = vi.fn();
    expect(reloadForNewVersion(1_000_000, reload)).toBe(true);
    __resetChunkReload(); // a fresh page load after the reload
    expect(reloadForNewVersion(1_000_000 + RELOAD_WINDOW_MS - 1, reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again once the window has passed', () => {
    const reload = vi.fn();
    reloadForNewVersion(1_000_000, reload);
    __resetChunkReload();
    expect(reloadForNewVersion(1_000_000 + RELOAD_WINDOW_MS, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('two failures seen in the same page load start one reload', () => {
    const reload = vi.fn();
    expect(reloadForNewVersion(1_000_000, reload)).toBe(true);
    expect(reloadForNewVersion(1_000_001, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('importWithReload', () => {
  it('a stale file reloads the tab and never settles', async () => {
    const reload = vi.fn();
    const p = importWithReload(() => Promise.reject(stale()), reload);
    const settled = await Promise.race([p.then(() => 'settled', () => 'settled'), new Promise((r) => setTimeout(() => r('pending'), 20))]);
    expect(settled).toBe('pending');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('a second stale failure right after the reload is thrown, tagged as a load failure', async () => {
    const reload = vi.fn();
    reloadForNewVersion(Date.now(), reload);
    __resetChunkReload();
    const err = await importWithReload(() => Promise.reject(stale()), reload).catch((e: unknown) => e);
    expect(isChunkLoadError(err)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('any other error is rethrown as it is, without a reload', async () => {
    const reload = vi.fn();
    const boom = new Error('boom');
    await expect(importWithReload(() => Promise.reject(boom), reload)).rejects.toBe(boom);
    expect(reload).not.toHaveBeenCalled();
  });

  it('a successful load passes through', async () => {
    await expect(importWithReload(() => Promise.resolve({ RoomPage: 1 }))).resolves.toEqual({ RoomPage: 1 });
  });
});
