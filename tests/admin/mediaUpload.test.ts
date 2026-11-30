// Client-side media upload (spec §7 "Media upload"): resize to WebP in the
// browser, SHA-256, Storage upload, media_register — with canvas,
// createImageBitmap, crypto.subtle and Supabase mocked.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({
  calls: [] as string[],
  rpc: vi.fn(),
  upload: vi.fn(),
  failUpload: null as string | null,
  failRpc: null as string | null,
}));

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    rpc: (name: string, args: Record<string, unknown>) => {
      h.calls.push(`rpc:${name}:${String(args.p_storage_path ?? '')}`);
      h.rpc(name, args);
      if (h.failRpc && String(args.p_storage_path).includes(h.failRpc)) {
        return Promise.resolve({ data: null, error: { message: 'media x already registered' } });
      }
      return Promise.resolve({ data: (args.p_id as string | null) ?? 'generated-variant-id', error: null });
    },
    storage: {
      from: (bucket: string) => ({
        upload: (path: string, body: Blob, opts: unknown) => {
          h.calls.push(`upload:${bucket}/${path}`);
          h.upload(path, body, opts);
          if (h.failUpload && path.includes(h.failUpload)) return Promise.resolve({ data: null, error: { message: 'storage down' } });
          return Promise.resolve({ data: { path }, error: null });
        },
      }),
    },
  },
}));

import { encodeWebp, sha256Hex, WEBP_QUALITY } from '../../src/admin/modules/pages/media/imageResize';
import {
  IMAGE_INPUT_MAX_BYTES, IMAGE_OUTPUT_MAX_BYTES, VIDEO_MAX_BYTES, uploadCaptions, uploadImage, uploadVideo,
} from '../../src/admin/modules/pages/media/upload';

const UUID = '0b7c1f3e-5a4d-4c2e-9f10-1234567890ab';
const HASH = 'ab'.repeat(32);

let source = { width: 3000, height: 2000 };
let outputType = 'image/webp';
/** Bytes of each encoded blob: by default its width (so sizes are checkable). */
let outputBytes = (w: number) => w;
const toBlobArgs: Array<{ type?: string; quality?: unknown; width: number; height: number }> = [];
const drawn: Array<[number, number]> = [];
const closed = vi.fn();

beforeEach(() => {
  h.calls.length = 0;
  h.rpc.mockReset();
  h.upload.mockReset();
  h.failUpload = null;
  h.failRpc = null;
  source = { width: 3000, height: 2000 };
  outputType = 'image/webp';
  outputBytes = (w) => w;
  toBlobArgs.length = 0;
  drawn.length = 0;
  closed.mockReset();
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ ...source, close: closed })));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ({ drawImage: (_b: unknown, _x: number, _y: number, w: number, hh: number) => drawn.push([w, hh]), imageSmoothingQuality: 'low' }) as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, cb: BlobCallback, type?: string, quality?: unknown) {
    toBlobArgs.push({ type, quality, width: this.width, height: this.height });
    // Filled with the width's low byte, so the main file and the 800 w copy differ in content too.
    cb(new Blob([new Uint8Array(outputBytes(this.width)).fill(this.width & 0xff)], { type: outputType }));
  });
  vi.spyOn(crypto.subtle, 'digest').mockResolvedValue(new Uint8Array(32).fill(0xab).buffer);
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(UUID);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const png = (bytes = 1000, type = 'image/png', name = 'stage.png') => new File([new Uint8Array(bytes)], name, { type });

const toBytes = async (v: unknown) =>
  Array.from(v instanceof Blob ? new Uint8Array(await v.arrayBuffer()) : new Uint8Array(v as ArrayBuffer | ArrayBufferView as ArrayBuffer));

/** Each uploaded body was hashed: the bytes given to crypto.subtle.digest are exactly the upload bodies, in order. */
async function expectHashedBodies() {
  const digested = vi.mocked(crypto.subtle.digest).mock.calls.map(([, data]) =>
    toBytes(ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data));
  const uploaded = h.upload.mock.calls.map(([, body]) => toBytes(body));
  expect(uploaded.length).toBeGreaterThan(0);
  expect(await Promise.all(digested)).toEqual(await Promise.all(uploaded));
}

describe('encodeWebp (resize)', () => {
  it('scales to the target width keeping the aspect ratio, WebP at quality 0.82', async () => {
    const bitmap = await createImageBitmap(new Blob());
    const out = await encodeWebp(bitmap, 1600);
    expect(out).toMatchObject({ width: 1600, height: 1067 });
    expect(out.blob.type).toBe('image/webp');
    expect(toBlobArgs[0]).toEqual({ type: 'image/webp', quality: WEBP_QUALITY, width: 1600, height: 1067 });
    expect(WEBP_QUALITY).toBe(0.82);
    expect(drawn[0]).toEqual([1600, 1067]);
  });

  it('never upscales: a narrower source keeps its own size', async () => {
    source = { width: 640, height: 480 };
    const bitmap = await createImageBitmap(new Blob());
    expect(await encodeWebp(bitmap, 1600)).toMatchObject({ width: 640, height: 480 });
    expect(await encodeWebp(bitmap, 800)).toMatchObject({ width: 640, height: 480 });
  });

  it('refuses a browser that cannot encode WebP (toBlob falls back to PNG)', async () => {
    outputType = 'image/png';
    const bitmap = await createImageBitmap(new Blob());
    await expect(encodeWebp(bitmap, 800)).rejects.toThrow(/WebP/);
  });
});

describe('sha256Hex', () => {
  it('hex-encodes crypto.subtle SHA-256 of the bytes', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])]);
    expect(await sha256Hex(blob)).toBe(HASH);
    expect(crypto.subtle.digest).toHaveBeenCalledWith('SHA-256', expect.anything());
  });
});

describe('uploadImage', () => {
  it('uploads and registers the main file, then the 800 w variant, in that order', async () => {
    const ref = await uploadImage(png());
    expect(ref).toBe(`cms-media/${UUID}`);
    expect(h.calls).toEqual([
      `upload:cms-media/${UUID}.webp`,
      `rpc:media_register:${UUID}.webp`,
      `upload:cms-media/${UUID}-800.webp`,
      `rpc:media_register:${UUID}-800.webp`,
    ]);
    expect(h.upload.mock.calls[0][2]).toEqual({ contentType: 'image/webp', upsert: false });
    expect(h.rpc.mock.calls[0][1]).toEqual({
      p_id: UUID, p_kind: 'image', p_storage_path: `${UUID}.webp`, p_mime: 'image/webp',
      p_bytes: 1600, p_width: 1600, p_height: 1067, p_sha256: HASH, p_variant_of: null,
    });
    expect(h.rpc.mock.calls[1][1]).toEqual({
      p_id: null, p_kind: 'image', p_storage_path: `${UUID}-800.webp`, p_mime: 'image/webp',
      p_bytes: 800, p_width: 800, p_height: 533, p_sha256: HASH, p_variant_of: UUID,
    });
    expect(closed).toHaveBeenCalled();
    await expectHashedBodies();
  });

  it('a hashing failure is reported as a named step, before any upload', async () => {
    vi.mocked(crypto.subtle.digest).mockRejectedValue(new Error('no crypto'));
    await expect(uploadImage(png())).rejects.toThrow('Could not upload stage.png: hashing failed: no crypto');
    expect(h.calls).toEqual([]);
  });

  it('a small source still gets both files, each at its actual size', async () => {
    source = { width: 500, height: 300 };
    await uploadImage(png());
    expect(h.rpc.mock.calls.map(([, a]) => [a.p_storage_path, a.p_width, a.p_height])).toEqual([
      [`${UUID}.webp`, 500, 300],
      [`${UUID}-800.webp`, 500, 300],
    ]);
  });

  it('refuses a non-image, an input over 15 MB, and an output over 2 MB', async () => {
    await expect(uploadImage(png(10, 'video/mp4', 'x.mp4'))).rejects.toThrow(/not an image/i);
    await expect(uploadImage(png(IMAGE_INPUT_MAX_BYTES + 1))).rejects.toThrow(/15 MB/);
    outputBytes = (w) => (w > 1000 ? IMAGE_OUTPUT_MAX_BYTES + 1 : 10);
    await expect(uploadImage(png())).rejects.toThrow(/2 MB/);
    expect(h.calls).toEqual([]);
  });

  it('an image the browser cannot decode is a clear error', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('decode failed'); }));
    await expect(uploadImage(png())).rejects.toThrow(/Could not read stage\.png/);
  });

  it.each([
    ['uploading the main image', `${UUID}.webp`, 'upload', 1],
    ['registering the main image', `${UUID}.webp`, 'rpc', 2],
    ['uploading the 800 px copy', `${UUID}-800.webp`, 'upload', 3],
    ['registering the 800 px copy', `${UUID}-800.webp`, 'rpc', 4],
  ])('stops with a clear error when %s fails', async (step, path, kind, steps) => {
    if (kind === 'upload') h.failUpload = path;
    else h.failRpc = path;
    await expect(uploadImage(png())).rejects.toThrow(new RegExp(`stage\\.png.*${step}`));
    expect(h.calls).toHaveLength(steps);
  });
});

/** An MP4 whose first track's sample description (stsd) names `format` (avc1 = H.264). */
const mp4Bytes = (bytes = 1000, format = 'avc1') => {
  const b = new Uint8Array(bytes);
  if (bytes < 24) return b; // too small to hold a track: refused before its codec matters
  b.set([0x73, 0x74, 0x73, 0x64], 4); // 'stsd' after its 4-byte size
  b.set([...format].map((c) => c.charCodeAt(0)), 20); // first entry's format
  return b;
};

describe('uploadVideo', () => {
  const mp4 = (bytes = 1000, type = 'video/mp4', name = 'clip.mp4', format = 'avc1') => new File([mp4Bytes(bytes, format)], name, { type });

  it('uploads <uuid>.mp4 and registers it without dimensions', async () => {
    expect(await uploadVideo(mp4())).toBe(`cms-media/${UUID}`);
    expect(h.calls).toEqual([`upload:cms-media/${UUID}.mp4`, `rpc:media_register:${UUID}.mp4`, 'rpc:media_set_meta:']);
    expect(h.upload.mock.calls[0][2]).toEqual({ contentType: 'video/mp4', upsert: false });
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ p_id: UUID, p_kind: 'video', p_mime: 'video/mp4', p_bytes: 1000, p_width: null, p_height: null, p_sha256: HASH, p_variant_of: null });
  });

  it('hashes exactly the uploaded bytes', async () => {
    await uploadVideo(new File([mp4Bytes(64)], 'clip.mp4', { type: 'video/mp4' }));
    await expectHashedBodies();
  });

  it('accepts a .mp4 the browser gives no type, uploaded as video/mp4; the size limit still applies', async () => {
    expect(await uploadVideo(mp4(1000, '', 'Clip.MP4'))).toBe(`cms-media/${UUID}`);
    expect(h.upload.mock.calls[0][2]).toEqual({ contentType: 'video/mp4', upsert: false });
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ p_mime: 'video/mp4' });
    await expect(uploadVideo(mp4(VIDEO_MAX_BYTES + 1, '', 'big.mp4'))).rejects.toThrow(/20 MB/);
    // No type and another extension is still refused.
    await expect(uploadVideo(mp4(10, '', 'clip.mov'))).rejects.toThrow(/MP4/);
    expect(h.upload).toHaveBeenCalledTimes(1);
  });

  it('keeps the original file name as the library title', async () => {
    await uploadVideo(mp4(1000, 'video/mp4', 'Eurovision night – final rehearsal.mp4'));
    expect(h.rpc.mock.calls[1]).toEqual(['media_set_meta', { p_id: UUID, p_alt: { en: '', el: '' }, p_title: 'Eurovision night – final rehearsal.mp4' }]);
  });

  it('refuses an MP4 that is not H.264 (HEVC from a phone, AV1) or has no video track, before uploading', async () => {
    await expect(uploadVideo(mp4(1000, 'video/mp4', 'iphone.mp4', 'hvc1'))).rejects.toThrow(/HEVC \(H\.265\), not H\.264/);
    await expect(uploadVideo(mp4(1000, 'video/mp4', 'av1.mp4', 'av01'))).rejects.toThrow(/AV1, not H.264/);
    await expect(uploadVideo(mp4(1000, 'video/mp4', 'audio.mp4', 'mp4a'))).rejects.toThrow(/no video track/);
    expect(h.calls).toEqual([]);
  });

  it('refuses another type and a file over 20 MB', async () => {
    await expect(uploadVideo(mp4(10, 'video/webm', 'clip.webm'))).rejects.toThrow(/MP4/);
    await expect(uploadVideo(mp4(VIDEO_MAX_BYTES + 1))).rejects.toThrow(/20 MB/);
    expect(h.calls).toEqual([]);
  });
});

describe('uploadCaptions', () => {
  const vtt = (text: string, name = 'subs.vtt', type = '') => new File([text], name, { type });

  it('uploads a WebVTT file as text/vtt (browsers often give .vtt no type)', async () => {
    expect(await uploadCaptions(vtt('WEBVTT\n\n00:00.000 --> 00:01.000\nHi'))).toBe(`cms-media/${UUID}`);
    expect(h.upload.mock.calls[0][0]).toBe(`${UUID}.vtt`);
    expect(h.upload.mock.calls[0][2]).toEqual({ contentType: 'text/vtt', upsert: false });
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ p_kind: 'captions', p_mime: 'text/vtt' });
  });

  it('hashes exactly the uploaded bytes (the text re-encoded without a BOM)', async () => {
    await uploadCaptions(vtt('﻿WEBVTT\n\n00:00.000 --> 00:01.000\nHi'));
    await expectHashedBodies();
  });

  it('refuses a file that is not WebVTT', async () => {
    await expect(uploadCaptions(vtt('1\n00:00:00,000 --> 00:00:01,000\nHi', 'subs.srt'))).rejects.toThrow(/WebVTT/);
    await expect(uploadCaptions(vtt('hello', 'subs.vtt'))).rejects.toThrow(/WebVTT/);
  });
});
