import { useEffect, useRef, useState } from 'react';
import { fetchHealth, fetchReport } from './api.js';
import FundamentalsView from './components/FundamentalsView.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import Logo, { LogoMark } from './components/Logo.jsx';
import Sparkline from './components/Sparkline.jsx';
import TimingView from './components/TimingView.jsx';
import { Badge } from './components/ui.jsx';
import { CAP_LABELS, ND, cls, fmtMoney, fmtPct, fmtPrice } from './utils.js';

const BRAND = 'Finscopio';
const SUGGESTIONS = ['AAPL', 'NVDA', 'TSLA', 'PLTR', 'KO'];

const TABS = [
  { id: 'fund', label: 'Fundamental', icon: '🏛️' },
  { id: 'timing', label: 'Timing y riesgo', icon: '⚡' },
];

const RATING_BADGE = {
  buy: ['COMPRAR', 'green', 'text-emerald-600 dark:text-emerald-400'],
  hold: ['MANTENER', 'amber', 'text-amber-600 dark:text-amber-400'],
  sell: ['VENDER', 'red', 'text-rose-600 dark:text-rose-400'],
};

function SearchBar({ onSearch, loading, compact }) {
  const [value, setValue] = useState('');

  function submit(e) {
    e.preventDefault();
    const ticker = value.trim().toUpperCase();
    if (ticker) onSearch(ticker);
  }

  return (
    <form onSubmit={submit} className={cls('flex w-full gap-2', compact ? 'max-w-xs' : 'mx-auto max-w-md')}>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Ticker, ej. AAPL"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        className={cls(
          'w-full rounded-xl border border-slate-300 bg-white px-4 font-semibold uppercase tracking-wide text-slate-900 placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white',
          compact ? 'py-2 text-sm' : 'py-3',
        )}
      />
      <button
        type="submit"
        disabled={loading}
        className={cls(
          'shrink-0 rounded-xl bg-slate-900 font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500',
          compact ? 'px-3 py-2 text-sm' : 'px-5 py-3',
        )}
      >
        {loading ? '...' : 'Analizar'}
      </button>
    </form>
  );
}

function Hero({ onSearch, loading, error }) {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-14 text-center sm:pt-20">
      <LogoMark size={56} className="mx-auto mb-6 drop-shadow-md" />
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Cualquier acción, radiografiada en segundos
      </h1>
      <p className="mx-auto mt-3 max-w-md text-slate-500 dark:text-slate-400">
        Fundamentales, competencia, insiders, técnico, opciones y un plan de entrada por perfil de riesgo. Todo en dos vistas.
      </p>
      <div className="mt-8">
        <SearchBar onSearch={onSearch} loading={loading} />
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((t) => (
          <button
            key={t}
            onClick={() => onSearch(t)}
            className="chip focusable bg-white text-slate-600 shadow-sm transition hover:bg-blue-100 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-500/20"
          >
            {t}
          </button>
        ))}
      </div>
      {error && (
        <p className="mx-auto mt-6 max-w-md rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      )}
      <p className="mt-14 text-xs text-slate-400">{BRAND} · Datos de Yahoo Finance y SEC · No es asesoría financiera</p>
    </div>
  );
}

function SideItem({ icon, label, active, disabled, onClick }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cls(
        'focusable flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
        active ? 'bg-slate-700/70 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200',
        disabled && 'cursor-not-allowed opacity-40 hover:bg-transparent hover:text-slate-400',
      )}
    >
      <span className="text-base">{icon}</span>
      {label}
    </button>
  );
}

function Sidebar({ view, setView, hasReport, dark, setDark, onHome, claudeReady, claudeUsed }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 md:flex dark:border-r dark:border-slate-800">
      <div className="px-5 pb-2 pt-5">
        <button onClick={onHome} aria-label="Ir al inicio">
          <Logo className="text-lg text-white" />
        </button>
      </div>

      <p className="px-6 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Menú</p>
      <nav className="space-y-1 px-3">
        <SideItem icon="🏠" label="Inicio" active={!hasReport} onClick={onHome} />
        <SideItem
          icon="🏛️"
          label="Fundamental"
          active={hasReport && view === 'fund'}
          disabled={!hasReport}
          onClick={() => setView('fund')}
        />
        <SideItem
          icon="⚡"
          label="Timing y riesgo"
          active={hasReport && view === 'timing'}
          disabled={!hasReport}
          onClick={() => setView('timing')}
        />
      </nav>

      <p className="px-6 pb-1 pt-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Preferencias</p>
      <div className="px-3">
        <button
          onClick={() => setDark(!dark)}
          className="focusable flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
        >
          <span className="flex items-center gap-3">
            <span className="text-base">{dark ? '☀️' : '🌙'}</span> Tema oscuro
          </span>
          <span className={cls('relative h-5 w-9 rounded-full transition', dark ? 'bg-blue-600' : 'bg-slate-700')}>
            <span
              className={cls('absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all', dark ? 'left-[18px]' : 'left-0.5')}
            />
          </span>
        </button>
      </div>

      <div className="mt-auto p-4">
        <div className="rounded-2xl bg-slate-800/80 p-4 text-center">
          <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-slate-700 text-lg">🤖</div>
          <p className="text-sm font-bold text-white">Sentimiento con IA</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {claudeUsed
              ? 'Claude está puntuando los titulares de este reporte.'
              : claudeReady
                ? 'Claude está listo. Analizará los titulares de cada reporte que generes.'
                : 'Pega tu API key de Anthropic en backend/.env y Claude analizará los titulares.'}
          </p>
          <span className={cls('chip mt-3', claudeReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-400')}>
            {claudeReady ? '● Activo' : '○ Inactivo'}
          </span>
        </div>
      </div>
    </aside>
  );
}

function KpiCard({ label, value, valueClass, delta, sub, spark }) {
  return (
    <div className="card flex items-center justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <p className={cls('text-xl font-extrabold tabular-nums lg:text-2xl', valueClass)}>{value}</p>
          {delta != null && (
            <span className={cls('text-xs font-bold tabular-nums', delta >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
              {fmtPct(delta, { signed: true })}
            </span>
          )}
        </div>
        {sub && <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      {spark && spark.length > 1 && (
        <div className="hidden w-24 shrink-0 xl:block">
          <Sparkline points={spark} height={44} />
        </div>
      )}
    </div>
  );
}

function KpiRow({ report }) {
  const tech = report.sections.technicals?.data || {};
  const profile = report.sections.fundamentals?.data?.profile || {};
  const rec = report.sections.recommendation?.data || {};
  const rsi = tech.rsi14;
  const [ratingLabel, , ratingClass] = RATING_BADGE[rec.rating] || [];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard
        label="Precio"
        value={fmtPrice(report.price)}
        delta={tech.returns?.['1d']}
        sub="Variación del día"
        spark={tech.sparkline?.slice(-40)}
      />
      <KpiCard label="Market Cap" value={fmtMoney(profile.market_cap)} sub={CAP_LABELS[profile.cap_class] || ''} />
      <KpiCard
        label="RSI 14"
        value={rsi ?? ND}
        sub={rsi == null ? '' : rsi > 70 ? 'Sobrecompra' : rsi < 30 ? 'Sobreventa' : 'Zona neutral'}
      />
      <KpiCard
        label="Recomendación"
        value={ratingLabel ? ratingLabel.charAt(0) + ratingLabel.slice(1).toLowerCase() : ND}
        valueClass={ratingClass}
        sub={rec.score != null ? `Score compuesto ${rec.score > 0 ? '+' : ''}${rec.score}` : ''}
      />
    </div>
  );
}

// localStorage throws in some privacy modes / sandboxed iframes; never let
// that crash the app.
function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: ignore */
  }
}

export default function App() {
  const [dark, setDark] = useState(() => readStored('finscopio-dark') === '1');
  const [view, setView] = useState('fund');
  const [report, setReport] = useState(null);
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [apiFlags, setApiFlags] = useState(null);

  useEffect(() => {
    fetchHealth().then(setApiFlags).catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    writeStored('finscopio-dark', dark ? '1' : '0');
  }, [dark]);

  // Deep links: /?t=NVDA abre el reporte, &v=timing abre la segunda vista
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const params = new URLSearchParams(window.location.search);
    const ticker = params.get('t');
    if (ticker) search(ticker.toUpperCase(), params.get('v') === 'timing' ? 'timing' : 'fund');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncUrl(ticker, v) {
    const query = `?t=${encodeURIComponent(ticker)}${v === 'timing' ? '&v=timing' : ''}`;
    window.history.replaceState(null, '', query);
  }

  function changeView(v) {
    setView(v);
    if (report) syncUrl(report.ticker, v);
    window.scrollTo({ top: 0 });
  }

  async function search(ticker, nextView = 'fund') {
    setPending(ticker);
    setLoading(true);
    setError(null);
    try {
      const data = await fetchReport(ticker);
      setReport(data);
      setView(nextView);
      syncUrl(data.ticker, nextView);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e.message);
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  function goHome() {
    setReport(null);
    window.history.replaceState(null, '', window.location.pathname);
  }

  const rating = report?.sections.recommendation?.data?.rating;
  const [ratingLabel, ratingTone] = RATING_BADGE[rating] || [];
  const claudeUsed = report?.sections.news?.data?.sentiment_source === 'claude';
  const claudeReady = claudeUsed || !!apiFlags?.claude_active;

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        view={view}
        setView={changeView}
        hasReport={!!report && !loading}
        dark={dark}
        setDark={setDark}
        onHome={goHome}
        claudeReady={claudeReady}
        claudeUsed={claudeUsed}
      />

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-100/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
            <button className="md:hidden" onClick={goHome} aria-label="Ir al inicio">
              <Logo className="text-lg" />
            </button>
            <p className="hidden text-sm font-semibold text-slate-500 md:block dark:text-slate-400">
              {report && !loading ? 'Reporte de análisis' : 'Explorar mercado'}
            </p>
            <div className="flex items-center gap-2">
              {(report || loading) && <SearchBar onSearch={search} loading={loading} compact />}
              <button
                onClick={() => setDark(!dark)}
                aria-label="Cambiar tema"
                className="focusable grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-base md:hidden dark:border-slate-700 dark:bg-slate-900"
              >
                {dark ? '☀️' : '🌙'}
              </button>
            </div>
          </div>
        </header>

        {!report && !loading && <Hero onSearch={search} loading={loading} error={error} />}
        {loading && <LoadingScreen ticker={pending} />}

        {report && !loading && (
          <main className="mx-auto max-w-6xl space-y-4 px-4 pb-28 pt-5 md:px-6 md:pb-12">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{report.company}</h1>
                  <Badge tone="blue">{report.ticker}</Badge>
                </div>
                {ratingLabel && <Badge tone={ratingTone}>{ratingLabel}</Badge>}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Generado {new Date(report.generated_at).toLocaleString('es')} · Yahoo Finance y SEC · retraso ~15 min
              </p>
            </div>

            <KpiRow report={report} />

            {view === 'fund' ? <FundamentalsView report={report} /> : <TimingView report={report} />}

            <p className="pt-2 text-center text-[11px] text-slate-400">
              Análisis generado con reglas cuantitativas sobre datos públicos. No es asesoría financiera.
            </p>
          </main>
        )}
      </div>

      {report && !loading && (
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95">
          <div className="grid grid-cols-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => changeView(t.id)}
                className={cls(
                  'focusable flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold',
                  view === t.id ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400',
                )}
              >
                <span className="text-lg">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
