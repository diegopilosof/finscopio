"""Report orchestrator.

Every data source runs concurrently via asyncio.gather over threads
(yfinance is blocking). Each section is isolated: if one source fails,
the report still ships with that section marked as error.
"""

import asyncio
import logging
from datetime import datetime, timezone

import yfinance as yf

from .cache import report_cache
from .services import (
    calendar_events,
    competitors,
    fundamentals,
    insiders,
    news_sentiment,
    options_flow,
    recommendation,
    technicals,
)

log = logging.getLogger("finscopio")


class TickerNotFound(Exception):
    pass


async def _run_section(fn, *args):
    """Run a blocking service in a thread and normalize its envelope."""
    try:
        data = await asyncio.to_thread(fn, *args)
        status = data.pop("_status", "ok") if isinstance(data, dict) else "ok"
        return {"status": status, "data": data, "error": None}
    except Exception as exc:
        log.warning("section %s failed: %s", fn.__module__, exc)
        return {"status": "error", "data": None, "error": str(exc)}


def _get_info(t: yf.Ticker) -> dict:
    try:
        return t.get_info() or {}
    except Exception as exc:
        log.warning("get_info failed: %s", exc)
        return {}


async def build_report(ticker: str) -> dict:
    ticker = ticker.upper().strip()

    cached = report_cache.get(ticker)
    if cached is not None:
        return cached

    t = yf.Ticker(ticker)

    hist = await asyncio.to_thread(lambda: t.history(period="1y", interval="1d", auto_adjust=True))
    if hist is None or hist.empty:
        raise TickerNotFound(ticker)
    info = await asyncio.to_thread(_get_info, t)

    price = float(hist["Close"].dropna().iloc[-1])

    keys = ["fundamentals", "competitors", "insiders", "technicals", "options", "news", "calendar"]
    results = await asyncio.gather(
        _run_section(fundamentals.build, t, info),
        _run_section(competitors.build, ticker, info),
        _run_section(insiders.build, t, info),
        _run_section(technicals.build, hist),
        _run_section(options_flow.build, t),
        _run_section(news_sentiment.build, t, info),
        _run_section(calendar_events.build, t, info),
    )
    sections = dict(zip(keys, results))

    # The recommendation is derived from the already-fetched sections.
    sections["recommendation"] = await _run_section(recommendation.build, sections, info, price)

    report = {
        "ticker": ticker,
        "company": info.get("longName") or info.get("shortName") or ticker,
        "currency": info.get("currency") or "USD",
        "price": round(price, 2),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "sections": sections,
    }
    report_cache.set(ticker, report)
    return report
