# Finscopio 🔭

Analiza cualquier acción en segundos. Ingresas un ticker y obtienes un reporte de dos vistas pensado para decidir: fundamentales, competencia, insiders, momentum técnico, flujo de opciones, noticias con sentimiento y un plan de entrada por perfil de riesgo.

Construido por **Diego Pilosof**.

## Arquitectura

```
Navegador ──> React + Vite + Tailwind (frontend, puerto 5173)
                  │  proxy /api
                  ▼
              FastAPI (backend, puerto 8000)
                  │  asyncio.gather sobre threads
                  ▼
   yfinance (precios, fundamentales, opciones, noticias, insiders vía SEC Form 4)
```

Decisiones clave:

- **Fetch paralelo.** Las 7 fuentes de datos corren al mismo tiempo con `asyncio.gather`. El tiempo de respuesta es el de la fuente más lenta, no la suma de todas.
- **Degradación por sección.** Si una fuente falla, esa sección llega marcada como `error` y el resto del reporte se muestra igual. Nunca se pierde el reporte completo por una API caída.
- **Caché TTL en memoria.** Un mismo ticker consultado dos veces en 5 minutos no vuelve a golpear las fuentes.
- **Recomendación derivada.** El motor de recomendación no llama a ninguna API: puntúa las señales ya descargadas (tendencia, RSI, sentimiento, put/call, insiders, salud financiera) y calcula entrada, take profit y stop loss por perfil usando el ATR como unidad de volatilidad.

## Estructura

```
finscopio/
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py                  # FastAPI, rutas, validación y errores HTTP
│       ├── report.py                # Orquestador: paraleliza y arma el reporte
│       ├── cache.py                 # Caché TTL en memoria
│       └── services/
│           ├── fundamentals.py      # Perfil, salud, cash burn y runway
│           ├── competitors.py       # Tabla comparativa de 3 competidores
│           ├── insiders.py          # Propiedad institucional y Form 4
│           ├── technicals.py        # SMA 50/200, RSI, ATR, rango 52 semanas
│           ├── options_flow.py      # Put/Call ratio y strikes más activos
│           ├── news_sentiment.py    # Últimas 5 noticias con score NLP
│           ├── calendar_events.py   # Earnings, ex-dividendo, pagos
│           └── recommendation.py    # Matriz por perfil de riesgo
└── frontend/
    └── src/
        ├── App.jsx                  # Búsqueda, tabs, tema oscuro, nav móvil
        ├── api.js
        ├── utils.js                 # Formateadores de dinero, % y fechas
        └── components/
            ├── FundamentalsView.jsx # Vista 1: negocio, competencia, insiders
            ├── TimingView.jsx       # Vista 2: técnico, opciones, noticias, matriz
            ├── Sparkline.jsx
            └── ui.jsx               # Section, Stat, Badge, Bar, skeletons
```

## Cómo correrlo

Backend (Python 3.11 o superior):

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (Node 18 o superior):

```bash
cd frontend
npm install
npm run dev
```

Abre <http://localhost:5173> y busca un ticker.

## APIs opcionales

El proyecto funciona completo con datos gratuitos de Yahoo Finance. Con keys en `backend/.env` (copia `.env.example`) se activan mejoras automáticamente:

| Mejora | Variable | Estado |
|---|---|---|
| Sentimiento de noticias analizado por Claude | `ANTHROPIC_API_KEY` | Integrado, con fallback a léxico |
| Competidores reales para cualquier ticker (Finnhub, gratis) | `FINNHUB_API_KEY` | Integrado, con fallback a mapa curado |

Puntos de extensión pendientes:

| Qué mejorar | Archivo | API sugerida |
|---|---|---|
| Insiders directo de la SEC | `services/insiders.py` | SEC Edgar (gratis, requiere User-Agent) |
| Posts de Reddit y X | `services/news_sentiment.py` | praw, X API v2 |
| Flujo de opciones institucional | `services/options_flow.py` | Unusual Whales |

## Marca

El logo vive en `frontend/src/components/Logo.jsx` (`LogoMark` para el símbolo solo, `Logo` para el lockup con texto). Concepto: mira de telescopio con línea de tendencia alcista. Paleta: azul `#2563EB` a esmeralda `#10B981` sobre neutros slate, tipografía Inter. El favicon es el mismo símbolo en SVG inline dentro de `index.html`.

## Aviso

Los datos pueden llegar con retraso y el análisis se genera con reglas cuantitativas sobre información pública. No es asesoría financiera.
