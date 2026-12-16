// The room-creation switch on the admin overview (113, owner's request
// 16 Dec 2026). Closed: only the two admins can create rooms (the database
// enforces it) and the site shows «Σύντομα» on every create button. The
// switch saves, then publishes the contests snapshot so site.json carries
// the new value (Vercel rebuilds in ~2 minutes). Read once when the
// overview opens, never polled.
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { t } from '../../i18n';
import { ConfirmDialog, StatusChip } from '../../ui/kit';
import { formatError } from '../../lib/formatError';
import { outcomeText, type Publisher } from '../contests/publish';

const C = t.overview.roomCreation;

export default function RoomCreation({ publisher }: { publisher: Publisher }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => supabase.from('site_settings').select('room_creation_open').maybeSingle())
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setMessage(formatError(error));
        else setOpen(data?.room_creation_open === true);
      })
      .catch((e) => { if (alive) setMessage(formatError(e)); });
    return () => { alive = false; };
  }, []);

  const apply = async () => {
    const next = !open;
    setConfirming(false);
    setBusy(true);
    setMessage(C.saving);
    try {
      const { data, error } = await supabase.rpc('set_room_creation_open', { p_open: next });
      if (error) throw error;
      setOpen(data === true);
      const outcome = await publisher.publish({ cms: false });
      setMessage(outcome.status === 'ok' || outcome.status === 'noop' ? C.published : C.publishFailed(outcomeText(outcome)));
    } catch (e) {
      setMessage(formatError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-pad" aria-labelledby="room-creation-title">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="room-creation-title" className="font-semibold text-stage-text m-0 text-base">{C.title}</h2>
        {open !== null && (
          <StatusChip tone={open ? 'ok' : 'gold'}>{open ? 'ON' : 'OFF'}</StatusChip>
        )}
      </div>
      <p className="t-small mt-1">{open === null ? C.loading : open ? C.open : C.closed}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={open ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
          disabled={open === null || busy || publisher.publishing}
          onClick={() => setConfirming(true)}
        >
          {open ? C.closeButton : C.openButton}
        </button>
        <a className="t-small underline" href="/el?action=create&admin=1" target="_blank" rel="noopener">{C.testLink}</a>
      </div>
      <p className="t-meta mt-1.5">{C.testHint}</p>
      {message && <p className="t-small mt-2" role="status">{message}</p>}
      <ConfirmDialog
        open={confirming}
        title={C.title}
        confirmLabel={open ? C.closeButton : C.openButton}
        danger={!open}
        onCancel={() => setConfirming(false)}
        onConfirm={() => { void apply(); }}
      >
        <p>{open ? C.confirmClose : C.confirmOpen}</p>
      </ConfirmDialog>
    </section>
  );
}
