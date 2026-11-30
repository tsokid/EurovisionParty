import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLocale } from '../../lib/seo/LocaleContext';
import { localizePath, stripLocaleFromPath, type Locale } from '../../lib/seo/locale';
import { prefetchOtherLocaleContent } from '../../lib/cms/prefetchPageContent';
import { usePreviewMode } from '../../lib/seo/PreviewMode';
import i18n from '../../i18n';

interface Lang {
  code: Locale;
  flag: string;
  label: string;
}

const LANGS: Lang[] = [
  // Use language code (EN) instead of country flag (🇬🇧) — "English" is not
  // bound to any single country, so a flag would mis-attribute the language.
  { code: 'en', flag: 'EN', label: 'English' },
  { code: 'el', flag: '🇬🇷', label: 'Ελληνικά' },
];

const STORAGE_KEY = 'europarty-lang';

interface LanguageSwitcherProps {
  /** Where the listbox opens relative to the trigger. Defaults to 'bottom'.
   *  Use 'top' inside containers anchored to the bottom of the screen
   *  (e.g. the mobile burger menu) so the popover stays on-screen. */
  placement?: 'top' | 'bottom';
  /** `stage`: Stage ghost button with the language code (public site header). */
  variant?: 'default' | 'stage';
}

export default function LanguageSwitcher({ placement = 'bottom', variant = 'default' }: LanguageSwitcherProps = {}) {
  const locale = useLocale();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const preview = usePreviewMode();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const current = LANGS.find((l) => l.code === locale) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, [open]);

  // Warm the other locale's CMS doc for this page on hover, focus or open,
  // so the switch renders at once. Not in the admin preview (no navigation).
  const prefetch = () => {
    if (preview) return;
    prefetchOtherLocaleContent(pathname);
    // The other language's UI strings too (the page loads only its own).
    void i18n.loadLanguages(locale === 'en' ? 'el' : 'en');
  };

  const select = (code: Locale) => {
    setOpen(false);
    if (code === locale) return;
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // ignore storage failures (private mode, etc.)
    }
    // Routes outside the locale tree (/room/*, /admin) have no
    // locale-prefixed counterpart. Just change the i18n language
    // in-place — the useLocale() fallback reads i18n.language.
    if (pathname.startsWith('/room/') || pathname.startsWith('/admin')) {
      i18n.changeLanguage(code);
      return;
    }
    const stripped = stripLocaleFromPath(pathname);
    const next = localizePath(code, stripped) + search + hash;
    navigate(next);
  };

  if (variant === 'stage') {
    return (
      <div ref={wrapperRef} className="relative">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); prefetch(); setOpen((v) => !v); }}
          onMouseEnter={prefetch}
          onFocus={prefetch}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Change language"
          className="btn btn-ghost btn-sm"
          style={{ padding: '0 12px', gap: 4 }}
        >
          <span aria-hidden>{current.code.toUpperCase()}</span>
          <svg width="14" height="14" style={{ transform: open ? 'rotate(180deg)' : undefined }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
        {open && (
          <div role="listbox" aria-label="Language" className={`menu-pop${placement === 'top' ? ' up' : ''}`} style={{ minWidth: 200 }}>
            {LANGS.map((l) => {
              const active = l.code === current.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => select(l.code)}
                  className="menu-item"
                >
                  <span className="t-eyebrow" style={{ width: 22 }} aria-hidden>{l.code.toUpperCase()}</span>
                  <span className="flex-1">{l.label}</span>
                  {active && (
                    <svg width="16" height="16" className="text-stage-ok shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); prefetch(); setOpen((v) => !v); }}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Change language"
        className="flex items-center gap-1 pl-1.5 pr-1 py-1 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.10] hover:border-white/25 transition cursor-pointer min-h-[34px]"
      >
        <span className="text-base leading-none" aria-hidden>{current.flag}</span>
        <svg
          className={`w-3.5 h-3.5 text-white/60 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Language"
          className={
            'absolute right-0 min-w-[180px] rounded-xl border border-white/10 bg-euro-deep/95 backdrop-blur-md shadow-xl shadow-black/40 py-1.5 z-50 ' +
            (placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')
          }
        >
          {LANGS.map((l) => {
            const active = l.code === current.code;
            return (
              <button
                key={l.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => select(l.code)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition cursor-pointer ${
                  active ? 'bg-white/[0.06] text-white' : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="text-lg leading-none" aria-hidden>{l.flag}</span>
                <span className="text-sm font-semibold uppercase tracking-wide flex-1">{l.label}</span>
                {active && (
                  <svg className="w-4 h-4 text-euro-green shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
