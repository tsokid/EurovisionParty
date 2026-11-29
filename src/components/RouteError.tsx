import { useRouteError } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isChunkLoadError } from '../admin/chunkLoadError';

/**
 * The game route's error screen (in place of React Router's developer page).
 * A failed file load after a deploy says a new version is out; anything else
 * says something went wrong. Both offer a reload: the game is on the server.
 */
export function RouteError() {
  const error = useRouteError();
  const { t } = useTranslation();
  if (!isChunkLoadError(error)) console.error('[RouteError]', error);
  return (
    <div role="alert" className="min-h-svh bg-euro-gradient flex flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="text-white font-semibold text-lg max-w-sm">
        {isChunkLoadError(error) ? t('errors.newVersion') : t('errors.unexpected')}
      </p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="px-5 py-2.5 rounded-xl bg-euro-purple/50 text-white text-sm font-semibold"
      >
        {t('errors.reload')}
      </button>
    </div>
  );
}
