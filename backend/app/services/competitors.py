"""Direct competitor comparison.

With FINNHUB_API_KEY set (backend/.env), peers come from the Finnhub
API for any ticker in the world. Without key, or if the call fails,
falls back to the curated map below.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import yfinance as yf

from .. import config  # noqa: F401  (loads .env on import)

log = logging.getLogger("finscopio")

PEER_MAP = {
    "AAPL": ["MSFT", "GOOGL", "SSNLF"],
    "MSFT": ["AAPL", "GOOGL", "ORCL"],
    "GOOGL": ["META", "MSFT", "AMZN"],
    "GOOG": ["META", "MSFT", "AMZN"],
    "AMZN": ["WMT", "GOOGL", "BABA"],
    "META": ["GOOGL", "SNAP", "PINS"],
    "NVDA": ["AMD", "INTC", "AVGO"],
    "AMD": ["NVDA", "INTC", "QCOM"],
    "INTC": ["AMD", "NVDA", "TXN"],
    "TSLA": ["BYDDY", "GM", "F"],
    "F": ["GM", "TSLA", "STLA"],
    "GM": ["F", "TSLA", "STLA"],
    "NFLX": ["DIS", "WBD", "PARA"],
    "DIS": ["NFLX", "WBD", "CMCSA"],
    "CRM": ["MSFT", "ORCL", "NOW"],
    "ORCL": ["MSFT", "SAP", "CRM"],
    "PLTR": ["SNOW", "AI", "MDB"],
    "SNOW": ["MDB", "PLTR", "DDOG"],
    "SOFI": ["ALLY", "LC", "AFRM"],
    "AFRM": ["PYPL", "SOFI", "SQ"],
    "PYPL": ["SQ", "AFRM", "V"],
    "SQ": ["PYPL", "AFRM", "V"],
    "V": ["MA", "AXP", "PYPL"],
    "MA": ["V", "AXP", "PYPL"],
    "JPM": ["BAC", "WFC", "C"],
    "BAC": ["JPM", "WFC", "C"],
    "KO": ["PEP", "KDP", "MNST"],
    "PEP": ["KO", "KDP", "MDLZ"],
    "XOM": ["CVX", "SHEL", "BP"],
    "CVX": ["XOM", "SHEL", "COP"],
    "JNJ": ["PFE", "MRK", "ABBV"],
    "PFE": ["MRK", "JNJ", "BMY"],
    "MRK": ["PFE", "ABBV", "LLY"],
    "LLY": ["NVO", "MRK", "PFE"],
    "UNH": ["ELV", "CI", "HUM"],
    "WMT": ["COST", "TGT", "AMZN"],
    "COST": ["WMT", "TGT", "BJ"],
    "NIO": ["XPEV", "LI", "TSLA"],
    "RIVN": ["LCID", "TSLA", "F"],
    "LCID": ["RIVN", "TSLA", "NIO"],
    "COIN": ["HOOD", "MSTR", "SQ"],
    "HOOD": ["COIN", "SCHW", "IBKR"],
    "UBER": ["LYFT", "DASH", "GRAB"],
    "ABNB": ["BKNG", "EXPE", "MAR"],
    "SHOP": ["AMZN", "ETSY", "WIX"],
    "BA": ["EADSY", "LMT", "RTX"],
    "T": ["VZ", "TMUS", "CMCSA"],
    "VZ": ["T", "TMUS", "CMCSA"],
    "DLO": ["PAYO", "PAGS", "STNE"],
    "PAYO": ["PYPL", "DLO", "RELY"],
    "PAGS": ["STNE", "NU", "DLO"],
    "STNE": ["PAGS", "NU", "DLO"],
    "NU": ["SOFI", "PAGS", "STNE"],
    "MELI": ["AMZN", "SE", "SHOP"],
    "GLOB": ["EPAM", "ACN", "DAVA"],
}


def _finnhub_peers(ticker: str) -> list[str] | None:
    """Returns peer symbols, [] if queried and genuinely none, or None if the
    query could not run (no key or transport failure). Callers check the key
    separately to word the note correctly."""
    key = os.environ.get("FINNHUB_API_KEY")
    if not key:
        return None
    url = (
        "https://finnhub.io/api/v1/stock/peers?"
        + urllib.parse.urlencode({"symbol": ticker, "token": key})
    )
    try:
        with urllib.request.urlopen(url, timeout=8) as resp:
            data = json.loads(resp.read().decode())
    except Exception as exc:
        # None == "could not query" (falls back to the map), distinct from the
        # empty list below which means "queried, genuinely no peers".
        log.warning("finnhub peers failed for %s: %s", ticker, exc)
        return None
    if not isinstance(data, list):
        return None
    return [p for p in data if p and p != ticker][:3]


def _peer_row(symbol: str) -> dict | None:
    try:
        info = yf.Ticker(symbol).get_info() or {}
    except Exception:
        return None
    if not info.get("shortName") and not info.get("longName"):
        return None
    return {
        "ticker": symbol,
        "name": info.get("shortName") or info.get("longName"),
        "pe_ratio": info.get("trailingPE"),
        "revenue_growth_yoy": info.get("revenueGrowth"),
        "operating_margin": info.get("operatingMargins"),
        "market_cap": info.get("marketCap"),
    }


def build(ticker: str, info: dict) -> dict:
    self_row = {
        "ticker": ticker,
        "name": info.get("shortName") or info.get("longName") or ticker,
        "pe_ratio": info.get("trailingPE"),
        "revenue_growth_yoy": info.get("revenueGrowth"),
        "operating_margin": info.get("operatingMargins"),
        "market_cap": info.get("marketCap"),
        "is_self": True,
    }

    has_key = bool(os.environ.get("FINNHUB_API_KEY"))
    finnhub_result = _finnhub_peers(ticker)
    peers = finnhub_result or []
    source = "finnhub" if peers else "map"
    if not peers:
        peers = PEER_MAP.get(ticker, [])[:3]
    if not peers:
        if not has_key:
            note = "Sin competidores mapeados para este ticker. Agrega FINNHUB_API_KEY en backend/.env para cobertura total."
        elif finnhub_result is None:
            note = "Finnhub no respondió y este ticker no está en el mapa curado. Intenta de nuevo en unos minutos."
        else:
            note = "Finnhub no tiene competidores registrados para este ticker y tampoco está en el mapa curado. Suele pasar con empresas muy nicho o de listado reciente."
        return {"_status": "partial", "rows": [self_row], "source": source, "note": note}

    # Fetch the peer rows concurrently; each is an independent Yahoo round-trip,
    # so serial fetching made this section the report's slowest leg.
    with ThreadPoolExecutor(max_workers=len(peers)) as pool:
        peer_rows = list(pool.map(_peer_row, peers))
    rows = [self_row] + [r for r in peer_rows if r]
    return {"rows": rows, "source": source, "note": None}
