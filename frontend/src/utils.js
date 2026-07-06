export const ND = 'N/D';

export function cls(...parts) {
  return parts.filter(Boolean).join(' ');
}

// Only allow http(s) links from external feeds; anything else (javascript:,
// data:, relative) is dropped so a poisoned feed URL cannot run code on click.
export function safeUrl(url) {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url, window.location.origin);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function fmtMoney(n) {
  if (n == null || Number.isNaN(n)) return ND;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)} T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)} B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)} M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)} K`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function fmtPrice(n) {
  if (n == null || Number.isNaN(n)) return ND;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtPct(n, { signed = false, digits = 1 } = {}) {
  if (n == null || Number.isNaN(n)) return ND;
  const v = n * 100;
  const sign = signed && v > 0 ? '+' : '';
  return `${sign}${v.toFixed(digits)}%`;
}

export function fmtNum(n, digits = 1) {
  if (n == null || Number.isNaN(n)) return ND;
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function fmtDate(iso) {
  if (!iso) return ND;
  // A date-only string ('2026-07-15') is parsed as UTC midnight by new Date(),
  // which shows the previous day for users west of UTC. Parse it as a local
  // calendar date instead so earnings/ex-dividend dates never shift.
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(iso);
  if (Number.isNaN(d.getTime())) return ND;
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function relDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hours = Math.round((Date.now() - d.getTime()) / 3.6e6);
  if (hours < 1) return 'hace minutos';
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'hace 1 día' : `hace ${days} días`;
}

export const CAP_LABELS = {
  mega: 'Mega Cap',
  large: 'Large Cap',
  mid: 'Mid Cap',
  small: 'Small Cap',
  micro: 'Micro Cap',
};
