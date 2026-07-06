import { useState } from 'react';
import { Badge, Bar, InfoBanner, InfoButton, Section, SentimentDot, Stat } from './ui.jsx';
import { CAP_LABELS, ND, cls, fmtDate, fmtMoney, fmtNum, fmtPct } from '../utils.js';

function ProfileCard({ section }) {
  const [expanded, setExpanded] = useState(false);
  const { profile = {}, health = {} } = section.data || {};

  return (
    <Section
      title="Perfil y salud financiera"
      info="Qué hace la empresa y qué tan sólido es el negocio. Mira primero el crecimiento de ingresos y el margen operativo: una empresa que crece y gana dinero con su operación aguanta mejor los golpes. El P/E indica qué tan cara está la acción frente a sus utilidades y la beta cuánto se mueve frente al mercado (1 significa igual que el S&P 500)."
      status={section.status}
      error={section.error}
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        {profile.sector && <Badge tone="blue">{profile.sector}</Badge>}
        {profile.industry && <Badge>{profile.industry}</Badge>}
        {profile.cap_class && <Badge tone="green">{CAP_LABELS[profile.cap_class]}</Badge>}
        {profile.country && <Badge>{profile.country}</Badge>}
      </div>
      {profile.summary && (
        <p className={cls('mb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300', !expanded && 'line-clamp-3')}>
          {profile.summary}
        </p>
      )}
      {profile.summary?.length > 220 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="focusable mb-4 rounded text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          {expanded ? 'Ver menos' : 'Ver más'}
        </button>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Market Cap" value={fmtMoney(profile.market_cap)} />
        <Stat label="Ingresos (TTM)" value={fmtMoney(health.revenue)} />
        <Stat
          label="Crecimiento YoY"
          value={fmtPct(health.revenue_growth_yoy, { signed: true })}
          tone={health.revenue_growth_yoy > 0 ? 'green' : health.revenue_growth_yoy < 0 ? 'red' : undefined}
        />
        <Stat label="Margen bruto" value={fmtPct(health.gross_margin)} />
        <Stat
          label="Margen operativo"
          value={fmtPct(health.operating_margin)}
          tone={health.operating_margin > 0 ? 'green' : health.operating_margin < 0 ? 'red' : undefined}
        />
        <Stat label="Margen neto" value={fmtPct(health.profit_margin)} />
        <Stat label="P/E actual" value={fmtNum(health.pe_trailing)} />
        <Stat label="P/E forward" value={fmtNum(health.pe_forward)} />
        <Stat label="Beta" value={fmtNum(health.beta, 2)} />
        <Stat label="Caja total" value={fmtMoney(health.total_cash)} />
        <Stat label="Deuda total" value={fmtMoney(health.total_debt)} />
        <Stat label="Dividendo" value={health.dividend_yield ? fmtPct(health.dividend_yield, { digits: 2 }) : 'No paga'} />
      </div>
    </Section>
  );
}

function BurnCard({ section }) {
  const [showInfo, setShowInfo] = useState(false);
  const health = section.data?.health || {};
  if (section.status === 'error' || health.is_profitable == null) return null;

  if (health.is_profitable) {
    return (
      <div className="card border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/40">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl">✅</span>
            <div>
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">Empresa rentable</p>
              <p className="text-sm text-emerald-700/80 dark:text-emerald-400/80">
                Utilidad neta de {fmtMoney(health.net_income)} en los últimos 12 meses. No aplica cash burn.
              </p>
            </div>
          </div>
          <InfoButton open={showInfo} onClick={() => setShowInfo(!showInfo)} />
        </div>
        {showInfo && (
          <div className="mt-3">
            <InfoBanner>
              La empresa genera utilidades y no depende de levantar capital para operar. El cash burn y el runway solo se
              calculan para empresas que pierden dinero.
            </InfoBanner>
          </div>
        )}
      </div>
    );
  }

  const runway = health.runway_months;
  const critical = runway != null && runway < 12;
  const tight = runway != null && runway < 24;
  return (
    <div
      className={cls(
        'card',
        critical
          ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/40'
          : 'border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/40',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🔥</span>
          <p className={cls('font-semibold', critical ? 'text-rose-800 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300')}>
            Empresa no rentable: vigila la caja
          </p>
        </div>
        <InfoButton open={showInfo} onClick={() => setShowInfo(!showInfo)} />
      </div>
      {showInfo && (
        <InfoBanner>
          La empresa gasta más caja de la que genera. El cash burn es la caja que quema por mes y el runway cuántos meses
          aguanta al ritmo actual. Con menos de 12 meses suele venir una emisión de acciones que diluye a los accionistas,
          o deuda cara.
        </InfoBanner>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Cash Burn mensual" value={health.monthly_burn ? fmtMoney(health.monthly_burn) : ND} tone="red" />
        <Stat
          label="Runway"
          value={runway != null ? `${fmtNum(runway)} meses` : ND}
          tone={critical ? 'red' : tight ? 'amber' : 'green'}
          sub={critical ? 'Riesgo de dilución o deuda' : tight ? 'Margen ajustado' : runway != null ? 'Colchón razonable' : undefined}
        />
      </div>
    </div>
  );
}

function CompetitorsCard({ section }) {
  const rows = section.data?.rows || [];
  return (
    <Section
      title="Mapa competitivo"
      subtitle={section.data?.source === 'finnhub' ? 'Peers reales vía Finnhub' : 'La empresa contra sus 3 competidores directos'}
      info="Compara la empresa que buscaste (fila resaltada) contra sus rivales directos. Fíjate si paga una valuación (P/E) más alta que sus pares y si eso se justifica con más crecimiento o mejores márgenes. Un P/E alto sin crecimiento superior es una señal de alerta."
      status={section.status}
      error={section.error}
    >
      {section.data?.note && <p className="mb-3 text-xs text-amber-600 dark:text-amber-400">{section.data.note}</p>}
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
              <th className="py-2 pr-3 font-medium">Empresa</th>
              <th className="py-2 pr-3 font-medium">Market Cap</th>
              <th className="py-2 pr-3 font-medium">P/E</th>
              <th className="py-2 pr-3 font-medium">Crec. YoY</th>
              <th className="py-2 font-medium">Margen op.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.ticker}
                className={cls(
                  'border-b border-slate-100 last:border-0 dark:border-slate-800/60',
                  r.is_self && 'bg-blue-50/70 font-semibold dark:bg-blue-950/40',
                )}
              >
                <td className="py-2.5 pr-3">
                  <span className="font-semibold">{r.ticker}</span>
                  <span className="ml-2 hidden max-w-[16ch] truncate align-bottom text-xs text-slate-500 sm:inline-block dark:text-slate-400">
                    {r.name}
                  </span>
                </td>
                <td className="py-2.5 pr-3 tabular-nums">{fmtMoney(r.market_cap)}</td>
                <td className="py-2.5 pr-3 tabular-nums">{fmtNum(r.pe_ratio)}</td>
                <td
                  className={cls(
                    'py-2.5 pr-3 tabular-nums',
                    r.revenue_growth_yoy > 0 ? 'text-emerald-600 dark:text-emerald-400' : r.revenue_growth_yoy < 0 ? 'text-rose-600 dark:text-rose-400' : '',
                  )}
                >
                  {fmtPct(r.revenue_growth_yoy, { signed: true })}
                </td>
                <td className="py-2.5 tabular-nums">{fmtPct(r.operating_margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

const SIGNAL_LABELS = {
  net_buying: ['Compra neta de insiders', 'green'],
  net_selling: ['Venta neta de insiders', 'red'],
  mixed: ['Actividad mixta', 'amber'],
  weak: ['Señal débil: pocas operaciones reales', 'slate'],
  no_data: ['Sin operaciones de mercado recientes', 'slate'],
};

function OwnershipCard({ section }) {
  const d = section.data || {};
  const [signalLabel, signalTone] = SIGNAL_LABELS[d.signal] || SIGNAL_LABELS.no_data;

  return (
    <Section
      title="Propiedad e insiders"
      subtitle="Form 4 de la SEC vía Yahoo Finance"
      info="Quién es dueño de la acción. Una propiedad institucional alta (fondos, bancos) da estabilidad y validación profesional. Las transacciones vienen del Form 4 que los directivos están obligados a reportar a la SEC: cuando compran con su propio dinero es una señal fuerte, cuando venden puede ser solo diversificación personal."
      status={section.status}
      error={section.error}
    >
      <div className="mb-4 space-y-3">
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Propiedad institucional</span>
            <span className="font-semibold tabular-nums">{fmtPct(d.institutional_pct)}</span>
          </div>
          <Bar value={d.institutional_pct} tone="blue" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Propiedad de insiders</span>
            <span className="font-semibold tabular-nums">{fmtPct(d.insider_pct)}</span>
          </div>
          <Bar value={d.insider_pct} tone="green" />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge tone={signalTone}>{signalLabel}</Badge>
        {(d.buys > 0 || d.sells > 0) && (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {d.buys} compras · {d.sells} ventas en los últimos registros
          </span>
        )}
      </div>

      {d.transactions?.length > 0 && (
        <ul className="space-y-2">
          {d.transactions.slice(0, 5).map((tx, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5 text-sm dark:bg-slate-800/60">
              <SentimentDot value={tx.side === 'buy' ? 1 : tx.side === 'sell' ? -1 : 0} />
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                  {tx.insider} <span className="font-normal text-slate-400">{tx.position}</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tx.text} {tx.value ? `· ${fmtMoney(tx.value)}` : ''} {tx.date ? `· ${fmtDate(tx.date)}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {d.grants_count > 0 && (
        <p className="mt-3 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          🎁 Además hay {d.grants_count} otorgamientos de acciones (compensación de directivos). No cuentan para la señal
          porque no implican convicción de compra o venta.
        </p>
      )}

      {d.top_holders?.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">Principales instituciones</p>
          <div className="flex flex-wrap gap-1.5">
            {d.top_holders.map((h, i) => (
              <Badge key={i}>{h.holder}{h.pct_held != null ? ` · ${fmtPct(h.pct_held)}` : ''}</Badge>
            ))}
          </div>
        </div>
      )}
    </Section>
  );
}

export default function FundamentalsView({ report }) {
  const s = report.sections;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <ProfileCard section={s.fundamentals} />
        <BurnCard section={s.fundamentals} />
      </div>
      <div className="space-y-4">
        <CompetitorsCard section={s.competitors} />
        <OwnershipCard section={s.insiders} />
      </div>
    </div>
  );
}
