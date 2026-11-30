// Which codecs an MP4 file's tracks use, read from its sample descriptions
// (the `stsd` box of each track). The spec (2026-10-30 §11) takes MP4 in
// H.264 only: every browser plays it, while HEVC (iPhone's default), AV1 or
// VP9 in an MP4 container play in some browsers only. Read in the browser
// before the upload (CMS 3c leftover "check H.264 in the browser").
//
// stsd layout: size(4) 'stsd'(4) version+flags(4) entry_count(4), then each
// entry: size(4) format(4) … The format of the first entry is enough for
// one track; a file holds one stsd per track.

/** Video sample formats; anything else (mp4a, Opus, ac-3, tx3g, …) is not a picture track. */
const VIDEO_FORMATS = new Set(['avc1', 'avc3', 'hvc1', 'hev1', 'dvh1', 'dvhe', 'av01', 'vp08', 'vp09', 'mp4v', 'mjp2']);
/** H.264 (AVC). */
export const H264_FORMATS = new Set(['avc1', 'avc3']);

const ascii = (b: Uint8Array, at: number) => String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);

/** The video formats of every track (in file order, duplicates kept once). */
export function mp4VideoFormats(bytes: Uint8Array): string[] {
  const out: string[] = [];
  for (let i = 4; i + 16 <= bytes.length; i++) {
    // 's' 't' 's' 'd'
    if (bytes[i] !== 0x73 || bytes[i + 1] !== 0x74 || bytes[i + 2] !== 0x73 || bytes[i + 3] !== 0x64) continue;
    const at = i + 4 + 4 + 4 + 4; // type, version+flags, entry_count, entry size
    if (at + 4 > bytes.length) break;
    const format = ascii(bytes, at);
    if (VIDEO_FORMATS.has(format) && !out.includes(format)) out.push(format);
  }
  return out;
}

const NAMES: Record<string, string> = {
  hvc1: 'HEVC (H.265)', hev1: 'HEVC (H.265)', dvh1: 'Dolby Vision', dvhe: 'Dolby Vision',
  av01: 'AV1', vp08: 'VP8', vp09: 'VP9', mp4v: 'MPEG-4 Part 2', mjp2: 'Motion JPEG 2000',
};

/** null when the file is H.264; else why it is refused (in English, like the other upload errors). */
export function h264Problem(bytes: Uint8Array): string | null {
  const formats = mp4VideoFormats(bytes);
  if (formats.length === 0) return 'no video track was found in the MP4';
  const other = formats.filter((f) => !H264_FORMATS.has(f));
  if (other.length === 0) return null;
  const name = NAMES[other[0]] ?? other[0];
  return `the video is ${name}, not H.264: export it again as MP4 (H.264)`;
}
