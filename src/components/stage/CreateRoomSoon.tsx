// Room creation is closed until the admin opens it (113, owner's request
// 16 Dec 2026): every "create a room" button stays where it is, greyed out,
// with a «Σύντομα» badge and the reason on hover / for screen readers.
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import LocaleLink from '../seo/LocaleLink';
import { useRoomCreationOpen } from '../../lib/currentContest';

/** The disabled create button: its own label plus «Σύντομα». */
export function CreateRoomSoon({ className, children, ...attrs }: { className?: string; children?: ReactNode } & Record<`data-${string}`, string | undefined>) {
  const { t } = useTranslation();
  return (
    // attrs: the admin preview's click-to-edit data attributes (header CTA).
    <button type="button" disabled aria-disabled="true" {...attrs} className={clsx(className, 'btn-soon')} title={t('createRooms.notice')}>
      {children}
      <span className="soon-badge">{t('createRooms.soon')}</span>
      <span className="sr-only">. {t('createRooms.notice')}</span>
    </button>
  );
}

/** A "create a room" link: the link while creation is open, CreateRoomSoon while closed. */
export function CreateRoomLink({ className, children, ...link }: { to: string; className?: string; children?: ReactNode } & Record<string, unknown>) {
  const open = useRoomCreationOpen();
  if (!open) return <CreateRoomSoon className={className}>{children}</CreateRoomSoon>;
  return <LocaleLink {...(link as { to: string })} className={className}>{children}</LocaleLink>;
}
