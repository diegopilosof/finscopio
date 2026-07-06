import logging
import os
import re
import time
from collections import deque

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from . import config  # noqa: F401  (loads .env on import)
from .report import TickerNotFound, UpstreamUnavailable, build_report

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("finscopio")

app = FastAPI(title="Finscopio API", version="0.1.0")

# CORS origins come from the environment so a real deployment does not need a
# code edit. Comma-separated; defaults to the Vite dev hosts.
_origins = os.environ.get("FINSCOPIO_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins.split(",") if o.strip()],
    allow_methods=["GET"],
    allow_headers=["*"],
)

# Letters, then optional letters/digits/dot/dash (covers BRK.B, RDS-A, etc.)
# fullmatch (not match) so a trailing newline cannot slip through the $ anchor.
TICKER_RE = re.compile(r"[A-Za-z][A-Za-z0-9.\-]{0,9}")

# Lightweight per-IP rate limit. Each uncached report fans out to ~10 upstream
# calls plus a paid Anthropic call, so cap how fast one client can trigger them.
_RATE_MAX = int(os.environ.get("FINSCOPIO_RATE_MAX", "20"))
_RATE_WINDOW = 60.0
_hits: dict[str, deque] = {}


def _rate_limited(ip: str) -> bool:
    now = time.monotonic()
    bucket = _hits.setdefault(ip, deque())
    while bucket and now - bucket[0] > _RATE_WINDOW:
        bucket.popleft()
    if len(bucket) >= _RATE_MAX:
        return True
    bucket.append(now)
    if len(_hits) > 4096:  # crude cap so the map cannot grow unbounded
        _hits.pop(next(iter(_hits)), None)
    return False


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "claude_active": bool(os.environ.get("ANTHROPIC_API_KEY")),
        "finnhub_active": bool(os.environ.get("FINNHUB_API_KEY")),
    }


@app.get("/api/report/{ticker}")
async def report(ticker: str, request: Request):
    if not TICKER_RE.fullmatch(ticker):
        raise HTTPException(status_code=422, detail="Ticker inválido. Usa 1 a 10 caracteres, por ejemplo AAPL o BRK.B")
    client_ip = request.client.host if request.client else "unknown"
    if _rate_limited(client_ip):
        raise HTTPException(status_code=429, detail="Demasiadas consultas. Espera un momento e intenta de nuevo.")
    try:
        return await build_report(ticker)
    except TickerNotFound:
        raise HTTPException(status_code=404, detail=f"No se encontró el ticker '{ticker.upper()}'. Verifica el símbolo.")
    except UpstreamUnavailable:
        raise HTTPException(status_code=503, detail="La fuente de precios no respondió. El ticker puede existir, intenta de nuevo en unos minutos.")
    except Exception:
        log.exception("report failed for %s", ticker)
        raise HTTPException(status_code=502, detail="Las fuentes de datos no respondieron. Intenta de nuevo en unos minutos.")
