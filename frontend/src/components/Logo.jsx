import { useId } from 'react';
import { cls } from '../utils.js';

/**
 * Marca Finscopio: mira de telescopio + línea de tendencia alcista.
 * Gradiente azul a esmeralda, trazos redondeados, legible desde 16px.
 */
export function LogoMark({ size = 32, className }) {
  const gradId = `fsbadge${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Finscopio"
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563EB" />
          <stop offset="1" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${gradId})`} />
      <circle cx="24" cy="24" r="12.5" stroke="white" strokeOpacity="0.4" strokeWidth="2" />
      <path
        d="M24 6.5v4M24 37.5v4M6.5 24h4M37.5 24h4"
        stroke="white"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M16.5 28.5l5-5 3.5 3 6.5-7.5"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31.5" cy="19" r="2.6" fill="white" />
    </svg>
  );
}

export default function Logo({ className, mark = 30 }) {
  return (
    <span className={cls('inline-flex items-center gap-2.5 font-extrabold tracking-tight', className)}>
      <LogoMark size={mark} />
      <span>Finscopio</span>
    </span>
  );
}
