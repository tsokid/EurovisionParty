// The big avatar picture: the browser picks between the 96px file and the big
// file, whose width the srcset must state truly (768 since migration 114).
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { AvatarPop } from '../../src/components/stage/avatars/AvatarPop';
import type { ImageAvatarSpec } from '../../src/components/stage/avatars/types';

const entry = (full: string) => ({ kind: 'image', id: 'a', title: { en: 'A', el: 'A' }, thumb: '/t-96.webp', full }) as unknown as ImageAvatarSpec;
const srcset = (full: string) => render(<AvatarPop entry={entry(full)} />).container.querySelector('img')!.getAttribute('srcset');

describe('AvatarPop srcset', () => {
  it('states 768w for a 768px upload', () => {
    expect(srcset('https://x/storage/v1/object/public/avatars/up-1-768.webp')).toBe('/t-96.webp 96w, https://x/storage/v1/object/public/avatars/up-1-768.webp 768w');
  });
  it('keeps 512w for the shipped collection and older uploads', () => {
    expect(srcset('/avatars/img-01-512.webp?v=f1')).toContain('/avatars/img-01-512.webp?v=f1 512w');
    expect(srcset('https://x/avatars/up-1-r1a2-512.webp')).toContain('512w');
  });
});
