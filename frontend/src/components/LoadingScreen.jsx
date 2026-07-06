import { useEffect, useState } from 'react';
import { LogoMark } from './Logo.jsx';
import { cls } from '../utils.js';

const STEPS = [
  'Descargando un año de precios',
  'Leyendo fundamentales y salud financiera',
  'Comparando contra competidores directos',
  'Rastreando Form 4 de insiders en la SEC',
  'Midiendo RSI, medias móviles y flujo de opciones',
  'Analizando noticias y sentimiento',
  'Calculando la matriz de riesgo',
];

export default function LoadingScreen({ ticker }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1300);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <div className="relative mx-auto mb-6 h-16 w-16">
        <div className="absolute inset-0 animate-ping rounded-2xl bg-blue-500/25" />
        <LogoMark size={64} className="relative drop-shadow-lg" />
      </div>

      <p className="text-lg font-extrabold text-slate-900 dark:text-white">
        Analizando <span className="text-blue-600 dark:text-blue-400">{ticker}</span>
      </p>
      <p className="mb-7 mt-1 text-xs text-slate-400">Consultamos 7 fuentes en paralelo, tarda unos segundos</p>

      <ul className="mx-auto max-w-xs space-y-2.5 text-left text-sm">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={cls('flex items-center gap-2.5 transition-opacity duration-500', i > step && 'opacity-30')}
          >
            <span className="grid h-5 w-5 shrink-0 place-items-center">
              {i < step ? (
                <span className="font-bold text-emerald-500">✓</span>
              ) : i === step ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-700" />
              )}
            </span>
            <span
              className={cls(
                i < step
                  ? 'text-slate-400 line-through decoration-slate-300'
                  : i === step
                    ? 'font-medium text-slate-800 dark:text-slate-200'
                    : 'text-slate-500 dark:text-slate-400',
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
