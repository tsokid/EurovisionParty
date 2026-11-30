import { describe, it, expect } from 'vitest';
import { h264Problem, mp4VideoFormats } from '@/admin/modules/pages/media/mp4Codec';

/** Minimal boxes: one stsd per track, each naming its first sample format. */
function mp4(...formats: string[]): Uint8Array {
  const parts: number[] = [];
  for (const f of formats) {
    // stsd: size(4) 'stsd' version+flags(4) entry_count(4) entry: size(4) format(4) + padding
    parts.push(0, 0, 0, 32, ...[...'stsd'].map((c) => c.charCodeAt(0)), 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 16, ...[...f].map((c) => c.charCodeAt(0)), 0, 0, 0, 0, 0, 0, 0, 0);
  }
  return new Uint8Array(parts);
}

describe('mp4VideoFormats', () => {
  it('reads the video format of each track and ignores audio and text tracks', () => {
    expect(mp4VideoFormats(mp4('avc1', 'mp4a'))).toEqual(['avc1']);
    expect(mp4VideoFormats(mp4('mp4a', 'hvc1', 'tx3g'))).toEqual(['hvc1']);
    expect(mp4VideoFormats(mp4('mp4a'))).toEqual([]);
  });
});

describe('h264Problem', () => {
  it('accepts H.264 (avc1, avc3), with or without audio', () => {
    expect(h264Problem(mp4('avc1', 'mp4a'))).toBeNull();
    expect(h264Problem(mp4('avc3'))).toBeNull();
  });

  it('names the codec it refuses', () => {
    expect(h264Problem(mp4('hev1'))).toMatch(/^the video is HEVC \(H\.265\), not H\.264/);
    expect(h264Problem(mp4('vp09'))).toMatch(/VP9/);
    expect(h264Problem(mp4('avc1', 'hvc1'))).toMatch(/HEVC/);
  });

  it('refuses a file with no video track (or not an MP4 at all)', () => {
    expect(h264Problem(mp4('mp4a'))).toBe('no video track was found in the MP4');
    expect(h264Problem(new Uint8Array(100))).toBe('no video track was found in the MP4');
  });
});
