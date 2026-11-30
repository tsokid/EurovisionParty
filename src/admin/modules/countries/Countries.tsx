// /admin/countries and /admin/countries/:iso (spec 2026-11-21 §3). The list
// shows every country with its public page's facts and whether it has an
// editorial; one country shows the same with a link to its live page and to
// its editorial in the Pages editor (country-{iso}).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from '../../../components/stage';
import { countryPath } from '../../../lib/seo/dynamicPages';
import { localizePath } from '../../../lib/seo/locale';
import { editorialDocId } from '../../../../supabase/functions/_shared/cms/pagesIndex';
import { formatError } from '../../lib/formatError';
import { useAdminNav } from '../../adminNav';
import { adminPaths } from '../../paths';
import { t } from '../../i18n';
import { loadAdminCountries, type AdminCountry, type EditorialState } from './countriesData';

const BADGE: Record<EditorialState, string> = {
  none: 'border-white/20 bg-white/10 text-white/60',
  draft: 'border-amber-400/30 bg-amber-500/20 text-amber-200',
  published: 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200',
  'published + draft': 'border-sky-400/30 bg-sky-500/20 text-sky-200',
};

const LINK = 'text-sky-300 hover:underline cursor-pointer';

function EditorialBadge({ state }: { state: EditorialState }) {
  return (
    <span data-testid="country-editorial" className={`inline-block rounded-full border px-2 py-0.5 text-xs ${BADGE[state]}`}>
      {t.countries.editorial[state] ?? state}
    </span>
  );
}

/** Loads the countries once per screen. */
function useAdminCountries(): { rows: AdminCountry[] | null; err: string | null } {
  const [rows, setRows] = useState<AdminCountry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadAdminCountries().then(
      (r) => { if (live) setRows(r); },
      (e: unknown) => { if (live) setErr(formatError(e)); },
    );
    return () => { live = false; };
  }, []);
  return { rows, err };
}

export default function Countries({ iso }: { iso: string | null }) {
  const { rows, err } = useAdminCountries();
  if (err) return <p role="alert" className="text-sm text-red-300">{err}</p>;
  if (!rows) return <p className="text-sm text-white/50">…</p>;
  if (iso) {
    const c = rows.find((r) => r.iso === iso.toUpperCase());
    return c ? <CountryDetail country={c} /> : <p className="text-sm text-white/70">{t.countries.notFound(iso.toUpperCase())}</p>;
  }
  return <CountryList rows={rows} />;
}

function CountryList({ rows }: { rows: AdminCountry[] }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => r.iso.toLowerCase() === s || r.name_en.toLowerCase().includes(s) || r.name_el.toLowerCase().includes(s));
  }, [rows, q]);

  return (
    <div className="space-y-4 max-w-5xl">
      <header>
        <h1 className="text-2xl font-bold text-stage-text m-0">{t.countries.title}</h1>
        <p className="t-small mt-1.5 max-w-2xl">{t.countries.lede}</p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={t.countries.search}
          placeholder={t.countries.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="bg-[#1a0a2e] border border-white/15 text-white rounded px-2 py-1.5 text-sm w-64"
        />
        <span className="text-xs text-white/50">{t.countries.count(shown.length)}</span>
      </div>
      <div className="rounded-xl border border-white/10 bg-white/5 overflow-x-auto">
        <table className="w-full text-sm" aria-label={t.countries.title}>
          <thead>
            <tr className="text-left text-xs text-white/50 uppercase tracking-wide border-b border-white/10">
              <th className="px-3 py-2">{t.countries.cols.country}</th>
              <th className="px-3 py-2">{t.countries.cols.participations}</th>
              <th className="px-3 py-2">{t.countries.cols.wins}</th>
              <th className="px-3 py-2">{t.countries.cols.best}</th>
              <th className="px-3 py-2">{t.countries.cols.google}</th>
              <th className="px-3 py-2">{t.countries.cols.editorial}</th>
              <th className="px-3 py-2"><span className="sr-only">{t.countries.open}</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.iso} className="border-b border-white/5 last:border-0">
                <td className="px-3 py-2 text-white">
                  <span className="inline-flex items-center gap-2">
                    <Flag iso={c.iso} size="sm" />
                    <span>{c.name_el}</span>
                    <span className="text-white/40 text-xs">{c.name_en} · {c.iso}</span>
                  </span>
                </td>
                <td className="px-3 py-2 text-white/80">{c.participations}</td>
                <td className="px-3 py-2 text-white/80">{c.wins}</td>
                <td className="px-3 py-2 text-white/80">{c.bestPlace ?? '—'}</td>
                <td className="px-3 py-2 text-white/60">{c.hasPage ? (c.indexable ? t.countries.yes : t.countries.no) : t.countries.noPage}</td>
                <td className="px-3 py-2"><EditorialBadge state={c.editorial} /></td>
                <td className="px-3 py-2">
                  <Link to={adminPaths.countries(c.iso)} className="px-2.5 py-1 rounded border border-white/15 text-white/80 text-xs">
                    {t.countries.open}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CountryDetail({ country: c }: { country: AdminCountry }) {
  const nav = useAdminNav();
  const docId = editorialDocId('country', c.iso);
  const facts: Array<[string, string]> = [
    [t.countries.namesEl, c.name_el],
    [t.countries.namesEn, c.name_en],
    [t.countries.slug, countryPath(c.slug)],
    [t.countries.cols.participations, String(c.participations)],
    [t.countries.cols.wins, String(c.wins)],
    [t.countries.cols.best, c.bestPlace == null ? '—' : String(c.bestPlace)],
    [t.countries.cols.google, c.hasPage ? (c.indexable ? t.countries.yes : t.countries.no) : t.countries.noPage],
  ];
  return (
    <section className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold text-stage-text m-0 inline-flex items-center gap-3">
        <Flag iso={c.iso} size="lg" />
        {c.name_el}
      </h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-white/50">{k}</dt>
            <dd className="text-white m-0">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-white/50 m-0">{c.hasPage ? t.countries.googleHelp : t.countries.noPageHelp}</p>
      <div className="flex flex-wrap items-center gap-3">
        <EditorialBadge state={c.editorial} />
        {nav && (
          <button type="button" onClick={() => nav.openDoc(docId)} className={LINK}>
            {c.editorial === 'none' ? t.countries.addEditorial : t.countries.editEditorial} →
          </button>
        )}
        {c.hasPage && (
          <a href={localizePath('el', countryPath(c.slug))} target="_blank" rel="noreferrer" className={LINK}>
            {t.countries.viewPage}
          </a>
        )}
      </div>
    </section>
  );
}
