// «Αρχεία» of one avatar: the big picture at its real size and, for each of
// its two files (96px list picture, 768px or 512px big view), the file name, where it
// lives, its real resolution and size. Measured only when the dialog opens:
// one HEAD request and one image load per file, nothing on the grid itself.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, ImageUp, X } from 'lucide-react';
import { IconButton } from '../../ui/kit';
import { fullUrl, thumbUrl, type AdminAvatar } from './avatarsApi';

interface FileInfo {
  width: number | null;
  height: number | null;
  bytes: number | null;
}

const formatBytes = (n: number | null): string => {
  if (n === null) return '—';
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toLocaleString('el-GR', { maximumFractionDigits: 1 })} KB`;
};

/** The file name a row path points at, without the ?v= cache tag. */
const fileName = (path: string): string => path.replace(/\?.*$/, '').split('/').pop() ?? path;

async function measure(url: string): Promise<FileInfo> {
  const size = new Promise<{ width: number | null; height: number | null }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: null, height: null });
    img.src = url;
  });
  const bytes = fetch(url, { method: 'HEAD' })
    .then((r) => {
      const n = Number(r.headers.get('content-length'));
      return r.ok && n > 0 ? n : null;
    })
    .catch(() => null);
  const [s, b] = await Promise.all([size, bytes]);
  return { ...s, bytes: b };
}

function Row({ label, use, path, url, info }: { label: string; use: string; path: string; url: string; info: FileInfo | null }) {
  return (
    <tr className="border-t border-stage-line align-top">
      <th scope="row" className="py-2.5 pr-3 text-left font-semibold text-stage-text whitespace-nowrap">
        {label}
        <span className="block t-meta font-normal">{use}</span>
      </th>
      <td className="py-2.5 pr-3 min-w-0">
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-stage-text break-all hover:underline">
          {fileName(path)}<ExternalLink size={12} aria-hidden className="shrink-0" />
        </a>
        <span className="block t-meta">{path.startsWith('/') ? 'Αρχείο του site (αρχική συλλογή)' : 'Ανεβασμένο από το admin'} · WebP</span>
      </td>
      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">{info ? (info.width ? `${info.width} × ${info.height} px` : '—') : '…'}</td>
      <td className="py-2.5 whitespace-nowrap tabular-nums">{info ? formatBytes(info.bytes) : '…'}</td>
    </tr>
  );
}

export function AvatarFilesDialog({ avatar, onClose, onReplace }: { avatar: AdminAvatar; onClose: () => void; onReplace: () => void }) {
  const [thumb, setThumb] = useState<FileInfo | null>(null);
  const [full, setFull] = useState<FileInfo | null>(null);
  const tUrl = thumbUrl(avatar);
  const fUrl = fullUrl(avatar);

  useEffect(() => {
    let live = true;
    void measure(tUrl).then((i) => { if (live) setThumb(i); });
    void measure(fUrl).then((i) => { if (live) setFull(i); });
    return () => { live = false; };
  }, [tUrl, fUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  const title = avatar.title_el || avatar.title_en;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={`Αρχεία: ${title}`} className="card relative w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-b-none sm:rounded-b-[var(--radius-stage-lg)]">
        <div className="flex items-center gap-2 p-4 border-b border-stage-line">
          <h2 className="t-h3 text-stage-text flex-1 truncate">{title}</h2>
          <IconButton label="Κλείσιμο" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
        <div className="p-4 grid gap-4 sm:grid-cols-[auto_1fr] items-start">
          <figure className="m-0 flex flex-col items-center gap-1.5">
            {/* The big file at 1:1 (half size on small screens), on a checkerboard so see-through parts show. */}
            <img
              src={fUrl}
              alt=""
              width={256}
              height={256}
              className="size-64 rounded-stage border border-stage-line"
              style={{ background: 'repeating-conic-gradient(#2a1a44 0% 25%, #1c1030 0% 50%) 0 0 / 16px 16px' }}
            />
            <figcaption className="t-meta">Το μεγάλο αρχείο (το καρό = διάφανο)</figcaption>
          </figure>
          <div className="min-w-0 space-y-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm m-0">
              <dt className="t-meta">Κωδικός</dt><dd className="m-0 text-stage-text break-all">{avatar.id}</dd>
              <dt className="t-meta">Τίτλος EN</dt><dd className="m-0 text-stage-text">{avatar.title_en}</dd>
              <dt className="t-meta">Τίτλος EL</dt><dd className="m-0 text-stage-text">{avatar.title_el || '—'}</dd>
              <dt className="t-meta">Προστέθηκε</dt><dd className="m-0 text-stage-text">{new Date(avatar.created_at).toLocaleDateString('el-GR')}</dd>
            </dl>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onReplace}>
              <ImageUp size={15} aria-hidden />Αλλαγή εικόνας
            </button>
          </div>
        </div>
        <div className="px-4 pb-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="t-meta text-left">
                <th className="pb-1.5 pr-3 font-normal">Αρχείο</th>
                <th className="pb-1.5 pr-3 font-normal">Όνομα</th>
                <th className="pb-1.5 pr-3 font-normal">Ανάλυση</th>
                <th className="pb-1.5 font-normal">Μέγεθος</th>
              </tr>
            </thead>
            <tbody>
              <Row label="Μικρό" use="λίστες, αποτελέσματα" path={avatar.thumb_path} url={tUrl} info={thumb} />
              <Row label="Μεγάλο" use="επιλογή, κάρτα παίκτη, reel" path={avatar.full_path} url={fUrl} info={full} />
            </tbody>
          </table>
        </div>
      </div>
    </div>,
    document.body,
  );
}
