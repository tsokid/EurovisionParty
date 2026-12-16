// The «Αλλαγή εικόνας» dialog: one picture, no title or publish fields,
// the big view drawn with the players' .avpop rules, and a warning when the
// picture has a background (the big view draws it above the circle).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AddAvatarsDialog, type PendingAvatar } from '../../src/admin/modules/avatars/AddAvatars';
import { DEFAULT_CROP } from '../../src/admin/modules/avatars/avatarImage';

const item = (cutout: boolean): PendingAvatar => ({
  key: 'p1', file: new File(['x'], 'me.png', { type: 'image/png' }), url: 'blob:me', width: 800, height: 800,
  image: {} as HTMLImageElement, crop: DEFAULT_CROP, title_en: 'Me', title_el: '', cutout,
});

const props = { onChange: vi.fn(), onClose: vi.fn(), onUpload: vi.fn(), uploading: false, publishNow: true, setPublishNow: vi.fn(), progress: null };

describe('AddAvatarsDialog, replacing a picture', () => {
  it('asks for no title and no publish switch', () => {
    render(<AddAvatarsDialog {...props} items={[item(true)]} replacing="Disco Queen" />);
    expect(screen.getByRole('dialog', { name: 'Νέα εικόνα avatar' })).toBeTruthy();
    expect(screen.getByText('Νέα εικόνα: «Disco Queen»')).toBeTruthy();
    expect(screen.queryByLabelText('Τίτλος · English')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: 'Αντικατάσταση εικόνας' })).toBeTruthy();
  });

  it('shows the big view with the players\' sticker rules', () => {
    const { container } = render(<AddAvatarsDialog {...props} items={[item(true)]} replacing="Disco Queen" />);
    const pop = container.ownerDocument.querySelector('.avpop .avpop-img') as HTMLElement;
    expect(pop.style.backgroundImage).toContain('blob:me');
    expect(screen.queryByText(/Η εικόνα έχει φόντο/)).toBeNull();
  });

  it('warns when the picture has a background', () => {
    render(<AddAvatarsDialog {...props} items={[item(false)]} replacing="Disco Queen" />);
    expect(screen.getByText(/Η εικόνα έχει φόντο/)).toBeTruthy();
  });

  it('adding new avatars still asks for titles', () => {
    render(<AddAvatarsDialog {...props} items={[item(true)]} />);
    expect(screen.getByLabelText('Τίτλος · English')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Προσθήκη' })).toBeTruthy();
  });
});
