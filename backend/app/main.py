import logging
import os
import re

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import config  # noqa: F401  (loads .env on import)
from .report import TickerNotFound, build_report

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("finscopio")

app = FastAPI(title="Finscopio API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

# Letters, then optional letters/digits/dot/dash (covers BRK.B, RDS-A, etc.)
TICKER_RE = re.compile(r"^[A-Za-z][A-Za-z0-9.\-]{0,9}$")


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "claude_active": bool(os.environ.get("ANTHROPIC_API_KEY")),
        "finnhub_active": bool(os.environ.get("FINNHUB_API_KEY")),
    }


@app.get("/api/report/{ticker}")
async def report(ticker: str):
    if not TICKER_RE.match(ticker):
        raise HTTPException(status_code=422, detail="Ticker inválido. Usa 1 a 10 caracteres, por ejemplo AAPL o BRK.B")
    try:
        return await build_report(ticker)
    except TickerNotFound:
        raise HTTPException(status_code=404, detail=f"No se encontró el ticker '{ticker.upper()}'. Verifica el símbolo.")
    except Exception:
        log.exception("report failed for %s", ticker)
        raise HTTPException(status_code=502, detail="Las fuentes de datos no respondieron. Intenta de nuevo en unos minutos.")
