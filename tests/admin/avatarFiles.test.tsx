// «Αρχεία» of an avatar: both files with name, origin, real resolution and
// size, measured only when the dialog opens.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.test/avatars/${p}` } }) }) } },
}));

import { AvatarFilesDialog } from '../../src/admin/modules/avatars/AvatarFiles';
import type { AdminAvatar } from '../../src/admin/modules/avatars/avatarsApi';

const avatar: AdminAvatar = {
  id: 'img-01', title_en: 'Disco Commander', title_el: '', thumb_path: '/avatars/img-01-96.webp?v=f1', full_path: 'img-01-rab12-512.webp',
  status: 'published', sort: 10, created_at: '2026-11-20T10:00:00Z', deleted_at: null,
};

describe('AvatarFilesDialog', () => {
  const realImage = globalThis.Image;
  beforeEach(() => {
    globalThis.fetch = vi.fn(async (url: string) => ({ ok: true, headers: new Headers({ 'content-length': url.includes('-96') ? '2918' : '32722' }) })) as unknown as typeof fetch;
    globalThis.Image = class {
      naturalWidth = 0; naturalHeight = 0; onload: (() => void) | null = null; onerror: (() => void) | null = null;
      set src(v: string) { const n = v.includes('-96') ? 96 : 512; this.naturalWidth = n; this.naturalHeight = n; queueMicrotask(() => this.onload?.()); }
    } as unknown as typeof Image;
  });
  afterEach(() => { globalThis.Image = realImage; });

  it('lists both files with origin, resolution and size', async () => {
    render(<AvatarFilesDialog avatar={avatar} onClose={vi.fn()} onReplace={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Αρχεία: Disco Commander' })).toBeTruthy();
    expect(screen.getByText('img-01-96.webp')).toBeTruthy();
    expect(screen.getByText('img-01-rab12-512.webp')).toBeTruthy();
    expect(screen.getByText(/Αρχείο του site/)).toBeTruthy();
    expect(screen.getByText(/Ανεβασμένο από το admin/)).toBeTruthy();
    expect(await screen.findByText('96 × 96 px')).toBeTruthy();
    expect(await screen.findByText('512 × 512 px')).toBeTruthy();
    expect(await screen.findByText(/2,8 KB/)).toBeTruthy();
    expect(await screen.findByText(/32 KB/)).toBeTruthy();
  });

  it('«Αλλαγή εικόνας» hands over to the picture change', () => {
    const onReplace = vi.fn();
    render(<AvatarFilesDialog avatar={avatar} onClose={vi.fn()} onReplace={onReplace} />);
    fireEvent.click(screen.getByRole('button', { name: 'Αλλαγή εικόνας' }));
    expect(onReplace).toHaveBeenCalled();
  });
});
