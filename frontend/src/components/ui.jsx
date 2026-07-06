import { useState } from 'react';
import { cls } from '../utils.js';

const TONES = {
  green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  red: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function Badge({ tone = 'slate', children }) {
  return <span className={cls('chip', TONES[tone])}>{children}</span>;
}

export function SentimentDot({ value }) {
  if (value > 0) return <span className="mt-0.5 w-3 shrink-0 text-center text-[10px] font-bold text-emerald-500">▲</span>;
  if (value < 0) return <span className="mt-0.5 w-3 shrink-0 text-center text-[10px] font-bold text-rose-500">▼</span>;
  return <span className="mt-0.5 w-3 shrink-0 text-center text-[10px] text-slate-400">•</span>;
}

export function InfoButton({ open, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Explicación de esta sección"
      aria-expanded={open}
      className="focusable -m-2 rounded-full p-2"
    >
      <span
        className={cls(
          'grid h-5 w-5 place-items-center rounded-full border font-serif text-[11px] font-bold italic transition',
          open
            ? 'border-blue-500 bg-blue-500 text-white'
            : 'border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-500 dark:border-slate-600 dark:text-slate-500',
        )}
      >
        i
      </span>
    </button>
  );
}

export function InfoBanner({ children }) {
  return (
    <div className="mb-3 rounded-xl bg-blue-50/80 p-3 text-xs leading-relaxed text-blue-950 dark:bg-blue-500/10 dark:text-blue-200">
      {children}
    </div>
  );
}

export function Section({ title, subtitle, info, status, error, right, children }) {
  const [showInfo, setShowInfo] = useState(false);
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h2>
            {info && <InfoButton open={showInfo} onClick={() => setShowInfo(!showInfo)} />}
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {status === 'partial' && <Badge tone="amber">Datos parciales</Badge>}
          {status === 'error' && <Badge tone="red">Fuente caída</Badge>}
          {right}
        </div>
      </div>
      {info && showInfo && <InfoBanner>{info}</InfoBanner>}
      {status === 'error' ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Esta sección no respondió. {error ? '' : 'Intenta de nuevo en unos minutos.'}
        </p>
      ) : (
        children
      )}
    </section>
  );
}

export function Stat({ label, value, sub, tone }) {
  const toneCls =
    tone === 'green' ? 'text-emerald-600 dark:text-emerald-400'
    : tone === 'red' ? 'text-rose-600 dark:text-rose-400'
    : tone === 'amber' ? 'text-amber-600 dark:text-amber-400'
    : 'text-slate-900 dark:text-slate-100';
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">{label}</p>
      <p className={cls('mt-0.5 text-base font-semibold tabular-nums sm:text-lg', toneCls)}>{value}</p>
      {sub && <p className="text-xs text-slate-400 dark:text-slate-500">{sub}</p>}
    </div>
  );
}

export function Bar({ value, tone = 'blue', markers = [] }) {
  const pct = Math.max(0, Math.min(1, value ?? 0)) * 100;
  const fill =
    tone === 'green' ? 'bg-emerald-500' : tone === 'red' ? 'bg-rose-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-blue-500';
  return (
    <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div className={cls('h-full rounded-full transition-all', fill)} style={{ width: `${pct}%` }} />
      {markers.map((m) => (
        <div key={m} className="absolute top-0 h-full w-px bg-slate-400/70" style={{ left: `${m}%` }} />
      ))}
    </div>
  );
}
