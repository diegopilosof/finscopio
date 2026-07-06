import Sparkline from './Sparkline.jsx';
import { Badge, Bar, Section, SentimentDot, Stat } from './ui.jsx';
import { ND, cls, fmtDate, fmtNum, fmtPct, fmtPrice, relDate, safeUrl } from '../utils.js';

const EVENT_META = {
  earnings: ['📊', 'Reporte de resultados'],
  ex_dividend: ['💰', 'Fecha ex-dividendo'],
  dividend_payment: ['🏦', 'Pago de dividendo'],
};

// Renders a clickable link only when the feed URL is a safe http(s) URL,
// otherwise plain text — never an unvalidated href.
function FeedLink({ url, className, children }) {
  const href = safeUrl(url);
  if (!href) return <span className={className}>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

function CalendarCard({ section }) {
  const d = section.data || {};
  return (
    <Section
      title="Calendario y catalizadores"
      info="Fechas que suelen mover el precio. Un reporte de resultados puede generar saltos de dos dígitos en un solo día, para bien o para mal. La fecha ex-dividendo es el límite para comprar y tener derecho al próximo pago."
      status={section.status}
      error={section.error}
    >
      {d.note && <p className="text-sm text-slate-500 dark:text-slate-400">{d.note}</p>}
      <ul className="space-y-2">
        {(d.events || []).map((e, i) => {
          const [icon, label] = EVENT_META[e.type] || ['📌', e.type];
          const past = e.days_until < 0;
          return (
            <li key={i} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="flex items-center gap-3">
                <span className="text-xl">{icon}</span>
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{fmtDate(e.date)}</p>
                </div>
              </div>
              <Badge tone={past ? 'slate' : e.days_until <= 7 ? 'amber' : 'blue'}>
                {past ? 'pasado' : e.days_until === 0 ? 'hoy' : `en ${e.days_until} días`}
              </Badge>
            </li>
          );
        })}
      </ul>
      {d.estimates && (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          EPS esperado: {fmtNum(d.estimates.eps_avg, 2)} (rango {fmtNum(d.estimates.eps_low, 2)} a {fmtNum(d.estimates.eps_high, 2)})
        </p>
      )}
    </Section>
  );
}

const TREND_LABELS = {
  uptrend: ['Tendencia alcista', 'green'],
  downtrend: ['Tendencia bajista', 'red'],
  mixed: ['Tendencia mixta', 'amber'],
  unknown: ['Tendencia sin definir', 'slate'],
};

function TechnicalsCard({ section }) {
  const d = section.data || {};
  const [trendLabel, trendTone] = TREND_LABELS[d.trend] || TREND_LABELS.unknown;
  const rsi = d.rsi14;
  const rsiTone = rsi == null ? 'slate' : rsi > 70 ? 'red' : rsi < 30 ? 'green' : 'blue';

  return (
    <Section
      title="Momentum técnico"
      info="Cómo viene el precio. Las medias de 50 y 200 días marcan la tendencia de corto y largo plazo: precio por encima de ambas es tendencia sana. El RSI mide si el movimiento está estirado (sobre 70 sobrecomprado, bajo 30 sobrevendido). El ATR es cuánto se mueve la acción en un día típico y es la base de los stop loss de la matriz de riesgo."
      status={section.status}
      error={section.error}
      right={<Badge tone={trendTone}>{trendLabel}</Badge>}
    >
      <div className="mb-4">
        <Sparkline points={d.sparkline} />
        <p className="mt-1 text-right text-[11px] text-slate-400">Últimos 6 meses</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="vs SMA 50"
          value={fmtPct(d.dist_sma50, { signed: true })}
          sub={d.sma50 ? fmtPrice(d.sma50) : undefined}
          tone={d.dist_sma50 > 0 ? 'green' : d.dist_sma50 < 0 ? 'red' : undefined}
        />
        <Stat
          label="vs SMA 200"
          value={fmtPct(d.dist_sma200, { signed: true })}
          sub={d.sma200 ? fmtPrice(d.sma200) : undefined}
          tone={d.dist_sma200 > 0 ? 'green' : d.dist_sma200 < 0 ? 'red' : undefined}
        />
        <Stat label="ATR 14" value={d.atr14 != null ? fmtPrice(d.atr14) : ND} sub="Volatilidad diaria" />
        <Stat
          label="Retornos"
          value={fmtPct(d.returns?.['3m'], { signed: true })}
          sub={`1m ${fmtPct(d.returns?.['1m'], { signed: true })} · 1a ${fmtPct(d.returns?.['1y'], { signed: true })}`}
          tone={d.returns?.['3m'] > 0 ? 'green' : d.returns?.['3m'] < 0 ? 'red' : undefined}
        />
      </div>

      <div className="space-y-3">
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">RSI 14 (30 sobreventa · 70 sobrecompra)</span>
            <span className="font-semibold tabular-nums">{rsi ?? ND}</span>
          </div>
          <Bar value={rsi != null ? rsi / 100 : 0} tone={rsiTone} markers={[30, 70]} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Rango 52 semanas</span>
            <span className="tabular-nums text-slate-400">
              {fmtPrice(d.low_52w)} · {fmtPrice(d.high_52w)}
            </span>
          </div>
          <Bar value={d.range_position_52w} tone="blue" />
        </div>
      </div>
    </Section>
  );
}

const PCR_LABELS = {
  defensive: ['Dominan los puts: cobertura o apuestas bajistas', 'red'],
  euphoric: ['Dominan los calls: apetito comprador', 'green'],
  balanced: ['Posicionamiento equilibrado', 'slate'],
  no_data: ['Sin datos de opciones', 'slate'],
};

function OptionsCard({ section }) {
  const d = section.data || {};
  const [label, tone] = PCR_LABELS[d.interpretation] || PCR_LABELS.no_data;
  return (
    <Section
      title="Flujo de opciones"
      subtitle="Vencimientos más próximos"
      info="Cómo se posicionan los traders de opciones, donde suelen operar las manos fuertes. El put/call ratio compara apuestas bajistas (puts) contra alcistas (calls): por encima de 1.2 domina la cobertura o el miedo, por debajo de 0.6 el apetito comprador. Los strikes con más volumen suelen actuar como imanes o barreras del precio."
      status={section.status}
      error={section.error}
    >
      {d.note && <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">{d.note}</p>}
      {d.pcr_volume != null && (
        <>
          <div className={cls('mb-3 grid gap-2', d.pcr_open_interest != null ? 'grid-cols-2' : 'grid-cols-1')}>
            <Stat label="Put/Call (volumen)" value={fmtNum(d.pcr_volume, 2)} />
            {d.pcr_open_interest != null && <Stat label="Put/Call (open interest)" value={fmtNum(d.pcr_open_interest, 2)} />}
          </div>
          <Badge tone={tone}>{label}</Badge>
          {d.top_strikes?.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">Strikes más activos</p>
              <ul className="space-y-1.5">
                {d.top_strikes.map((s, i) => (
                  <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
                    <span className="flex items-center gap-2">
                      <Badge tone={s.side === 'call' ? 'green' : 'red'}>{s.side.toUpperCase()}</Badge>
                      <span className="font-semibold tabular-nums">{fmtPrice(s.strike)}</span>
                    </span>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      vol {fmtNum(s.volume, 0)}{s.open_interest > 0 ? ` · OI ${fmtNum(s.open_interest, 0)}` : ''} · {fmtDate(s.expiry)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

const SENT_LABELS = {
  positive: ['Positivo', 'green'],
  neutral: ['Neutral', 'slate'],
  negative: ['Negativo', 'red'],
  no_data: ['Sin datos', 'slate'],
};

function NewsCard({ section }) {
  const d = section.data || {};
  const [label, tone] = SENT_LABELS[d.sentiment_label] || SENT_LABELS.no_data;
  return (
    <Section
      title="Noticias y sentimiento"
      subtitle={`${d.sentiment_source === 'claude' ? 'Analizado por Claude (IA)' : 'Análisis por palabras clave'}${d.news_sample ? ` · ${d.news_sample} titulares` : ''}`}
      info="Titulares y pulso social con un puntaje de tono: punto verde positivo, rojo negativo. El score unificado va de 0 (muy bajista) a 100 (muy alcista) y pondera noticias al 70% y lo social al 30%. Los mensajes de StockTwits usan la etiqueta Bullish o Bearish que declara el propio autor. Con la API de Anthropic conectada los titulares los analiza Claude, sin ella se usa un método de palabras clave. Úsalo como termómetro del ánimo del mercado, no como verdad absoluta."
      status={section.status}
      error={section.error}
      right={d.sentiment_0_100 != null && <Badge tone={tone}>{label} · {d.sentiment_0_100}/100</Badge>}
    >
      {d.sentiment_0_100 != null && (
        <div className="mb-4">
          <Bar value={d.sentiment_0_100 / 100} tone={tone === 'slate' ? 'blue' : tone} markers={[50]} />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>Bajista</span>
            <span>Alcista</span>
          </div>
        </div>
      )}
      <ul className="space-y-2.5">
        {(d.items || []).map((n, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <SentimentDot value={n.sentiment} />
            <div className="min-w-0">
              <FeedLink
                url={n.url}
                className="text-sm font-medium leading-snug text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400"
              >
                {n.title}
              </FeedLink>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {n.publisher} {n.published_at ? `· ${relDate(n.published_at)}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {(!d.items || d.items.length === 0) && <p className="text-sm text-slate-500">Sin noticias recientes para este ticker.</p>}
      {d.social?.posts?.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">
            {d.social.source === 'stocktwits' ? 'StockTwits · pulso de traders' : 'Reddit · top de la semana'}
          </p>
          {d.social.bullish_pct != null && (
            <div className="mb-3">
              <Bar value={d.social.bullish_pct} tone={d.social.bullish_pct >= 0.5 ? 'green' : 'red'} markers={[50]} />
              <p className="mt-1 text-[11px] text-slate-400">
                {Math.round(d.social.bullish_pct * 100)}% alcista entre {d.social.sample.bullish + d.social.sample.bearish} mensajes
                etiquetados por sus autores
              </p>
            </div>
          )}
          <ul className="space-y-2">
            {d.social.posts.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <SentimentDot value={p.sentiment} />
                <div className="min-w-0">
                  <FeedLink
                    url={p.url}
                    className="text-sm font-medium leading-snug text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400"
                  >
                    {p.title}
                  </FeedLink>
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {p.byline} · {d.social.source === 'stocktwits' ? '♥' : '⬆'} {fmtNum(p.points, 0)} · {relDate(p.published_at)}
                    {p.label && <Badge tone={p.label === 'Bullish' ? 'green' : 'red'}>{p.label}</Badge>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.social?.note && (
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-400 dark:bg-slate-800/60 dark:text-slate-500">
          🛰️ {d.social.note}
        </p>
      )}
    </Section>
  );
}

const RATING_META = {
  buy: ['COMPRAR', 'bg-emerald-600', 'La suma de señales favorece abrir o ampliar posición'],
  hold: ['MANTENER', 'bg-amber-500', 'Señales mixtas: espera mejor precio o confirmación'],
  sell: ['VENDER', 'bg-rose-600', 'La suma de señales favorece reducir o salir'],
};

const PROFILE_META = {
  conservative: ['🛡️', 'Conservador', 'Preservación de capital'],
  moderate: ['⚖️', 'Moderado', 'Crecimiento estructural'],
  aggressive: ['🚀', 'Agresivo', 'Momentum y catalizadores'],
};

const FIT_LABELS = {
  good: ['Encaja con el perfil', 'green'],
  neutral: ['Encaje parcial', 'amber'],
  poor: ['Poco adecuado', 'red'],
};

function RiskMatrix({ section, currency }) {
  const d = section.data || {};
  const [ratingLabel, ratingBg, ratingSub] = RATING_META[d.rating] || RATING_META.hold;

  return (
    <Section
      title="Matriz de recomendación por riesgo"
      info="Suma todas las señales del reporte (tendencia, RSI, sentimiento, opciones, insiders y salud financiera) en un score: positivo favorece comprar, negativo vender. Cada chip muestra cuánto aportó cada señal. Los precios de entrada, take profit y stop loss se calculan con el ATR, la volatilidad real de la acción, y cambian según el riesgo que toleres. Es un modelo de reglas sobre datos públicos, no asesoría financiera."
      status={section.status}
      error={section.error}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className={cls('rounded-xl px-4 py-2 text-lg font-extrabold tracking-wide text-white', ratingBg)}>{ratingLabel}</span>
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{ratingSub}</p>
          <p className="text-xs text-slate-400">Score compuesto: {d.score > 0 ? '+' : ''}{d.score}</p>
        </div>
      </div>

      {d.drivers?.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-1.5">
          {d.drivers.map((dr, i) => (
            <Badge key={i} tone={dr.points > 0 ? 'green' : 'red'}>
              {dr.points > 0 ? '+' : ''}{dr.points} · {dr.label}
            </Badge>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {(d.profiles || []).map((p) => {
          const [icon, name, tagline] = PROFILE_META[p.profile] || ['📈', p.profile, ''];
          const [fitLabel, fitTone] = FIT_LABELS[p.fit] || FIT_LABELS.neutral;
          return (
            <div key={p.profile} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-1 flex items-center justify-between">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  {icon} {name}
                </p>
                <Badge tone={fitTone}>{fitLabel}</Badge>
              </div>
              <p className="mb-3 text-xs text-slate-400">{tagline} · {p.horizon}</p>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Entrada</dt>
                  <dd className="font-semibold tabular-nums">{fmtPrice(p.entry)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Take Profit</dt>
                  <dd className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{fmtPrice(p.take_profit)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Stop Loss</dt>
                  <dd className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">{fmtPrice(p.stop_loss)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Riesgo/Beneficio</dt>
                  <dd className="font-semibold tabular-nums">{p.risk_reward != null ? `1 : ${p.risk_reward}` : ND}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{p.thesis}</p>
              {p.options_note && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">⚠️ {p.options_note}</p>}
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-center text-[11px] text-slate-400">Precios en {currency}.</p>
    </Section>
  );
}

export default function TimingView({ report }) {
  const s = report.sections;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <CalendarCard section={s.calendar} />
          <NewsCard section={s.news} />
        </div>
        <div className="space-y-4">
          <TechnicalsCard section={s.technicals} />
          <OptionsCard section={s.options} />
        </div>
      </div>
      <RiskMatrix section={s.recommendation} currency={report.currency} />
    </div>
  );
}
