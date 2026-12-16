import { useState, useEffect, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import HomeSeoBlock from '../components/seo/HomeSeoBlock';
import HomeHero from '../components/home/HomeHero';
import HomeSections from '../components/home/HomeSections';
import SiteFooter from '../components/seo/SiteFooter';
import PageSeo from '../components/seo/PageSeo';
import { useLocale } from '../lib/seo/LocaleContext';
import { localizePath } from '../lib/seo/locale';
import { usePageContent } from '../lib/cms/usePageContent';
import { mergeFaqJsonLd } from '../components/cms/extraFaq';
import { buildOrganization, buildWebSite } from '../lib/seo/schema';
import type { HomeContent } from '../../supabase/functions/_shared/cms/schemas/home';
import { interpolate } from '../../supabase/functions/_shared/cms/placeholders';
import { useCurrentYear, useRoomCreationOpen } from '../lib/currentContest';
import { useAuth } from '../hooks/useAuth';
import { captureQrPassword, peekQrPassword } from '../lib/qrJoin';
import { importWithReload } from '../lib/chunkReload';
import { useSiteSettings } from '../lib/cms/siteSettings';

type Mode = 'welcome' | 'create' | 'join';

// The create/join form and the room code behind it load only when the form
// opens (speed step 6, 30 Nov).
const loadJoinForm = () => importWithReload(() => import('../components/home/HomeJoinForm'));
const HomeJoinForm = lazy(loadJoinForm);
/** Starts the form's download when the visitor reaches for the buttons (once; the browser caches it). */
let joinFormRequested = false;
const preloadJoinForm = () => {
  if (joinFormRequested) return;
  joinFormRequested = true;
  void loadJoinForm().catch(() => { joinFormRequested = false; });
};

export function HomePage() {
  const [searchParams] = useSearchParams();
  const prefillCode = searchParams.get('join') || '';
  const creationOpen = useRoomCreationOpen();
  // While room creation is closed (113) ?action=create does not open the
  // form; ?action=create&admin=1 does (the admin's test link: the database
  // still turns anyone but a super admin away).
  const rawAction = searchParams.get('action');
  const action = rawAction === 'create' && !creationOpen && searchParams.get('admin') !== '1' ? null : rawAction;
  const initialMode: Mode = prefillCode || action === 'join' ? 'join' : action === 'create' ? 'create' : 'welcome';
  const [mode, setMode] = useState<Mode>(initialMode);
  // Code typed in the hero's join form (prefills the join screen).
  const [joinCode, setJoinCode] = useState('');
  // Lobby QR: RoomPage took the password off `#k=` before sending a
  // non-member here (a direct ?join=CODE#k=… link is read here too).
  const [qrPassword] = useState(() => captureQrPassword(prefillCode) ?? peekQrPassword(prefillCode));
  const { isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const locale = useLocale();
  const settings = useSiteSettings();
  const year = useCurrentYear();
  // The SEO copy (head tags and HomeSeoBlock) is a CMS doc. Only those wait
  // for it on client navigation: the game UI never does.
  const content = usePageContent<HomeContent>('home');
  const doc = content.status === 'ready' ? content.data : null;

  // Rendered in every state so the prerendered (auth-loading) HTML carries
  // the home page's head tags too.
  // Only the FAQ blocks of extraBlocks add JSON-LD; without them there is none, as before.
  // The home page carries the site's Organization and WebSite (from the CMS
  // settings), plus the FAQ blocks of extraBlocks.
  const homeJsonLd = doc ? mergeFaqJsonLd([buildOrganization(), buildWebSite()], doc.extraBlocks) : undefined;
  const seo = doc && (
    <PageSeo
      pageId="home"
      locale={locale}
      title={interpolate(doc.meta.title, { year })}
      description={interpolate(doc.meta.description, { year })}
      ogType="website"
      ogImage={settings.defaultOgImage}
      jsonLd={homeJsonLd}
    />
  );
  const seoBlock = doc && <HomeSeoBlock copy={doc.seo} extraBlocks={doc.extraBlocks} />;

  // ?join=CODE prefills join mode; ?action=create|join opens the matching screen
  useEffect(() => {
    if (prefillCode) setMode('join');
    else if (action === 'create') setMode('create');
    else if (action === 'join') setMode('join');
  }, [prefillCode, action]);

  // The Stage home (hero, steps, guides) renders while auth initialises too,
  // so the prerendered HTML is the real page, not a spinner. A deep link to
  // the create/join screen (?action=…, ?join=…) shows it once auth is ready.
  // The home page is always rendered; the create/join form is a modal over
  // it (owner's request), so the header and hero stay where they are and
  // the form closes only with ✕, Esc or «Πίσω».
  const welcome = (
    <div className="home-behind">
        <HomeHero
          headline={doc?.seo.headline ?? null}
          onIntent={preloadJoinForm}
          onCreate={() => setMode('create')}
          onJoin={(code) => {
            setJoinCode(code);
            setMode('join');
          }}
        />
        <HomeSections />
        {seoBlock}
        <SiteFooter />
    </div>
  );
  const closeForm = () => {
    setMode('welcome');
    setJoinCode('');
    if (action || prefillCode) navigate(localizePath(locale, '/'), { replace: true });
  };
  if (authLoading || mode === 'welcome') {
    return <>{seo}{welcome}</>;
  }

  return (
    <>
      {seo}
      {welcome}
      <Suspense fallback={null}>
        <HomeJoinForm
          mode={mode}
          onBack={closeForm}
          initialRoomCode={joinCode || prefillCode}
          qrPassword={mode === 'join' && !joinCode && qrPassword ? qrPassword : undefined}
        />
      </Suspense>
    </>
  );
}
