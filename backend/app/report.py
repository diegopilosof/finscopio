"""Report orchestrator.

Every data source runs concurrently via asyncio.gather over threads
(yfinance is blocking). Each section is isolated: if one source fails,
the report still ships with that section marked as error.
"""

import asyncio
import logging
import urllib.error
from datetime import datetime, timezone

import requests
import yfinance as yf

# A genuine transport failure -> the price source is down (503). yfinance also
# raises odd non-network errors (e.g. TypeError) for unknown symbols, which we
# treat as "ticker not found" (404) instead.
NETWORK_ERRORS = (
    urllib.error.URLError,
    TimeoutError,
    ConnectionError,
    requests.exceptions.RequestException,
)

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


class UpstreamUnavailable(Exception):
    """Price source failed (not the same as an unknown ticker)."""


async def _run_section(fn, *args):
    """Run a blocking service in a thread and normalize its envelope."""
    try:
        data = await asyncio.to_thread(fn, *args)
        status = data.pop("_status", "ok") if isinstance(data, dict) else "ok"
        return {"status": status, "data": data, "error": None}
    except Exception as exc:
        # Log the detail server-side; never leak internal exception text to the client.
        log.warning("section %s failed: %s", fn.__module__, exc)
        return {"status": "error", "data": None, "error": "unavailable"}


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

    # history and get_info are independent; fetch them concurrently so a cold
    # report does not pay both latencies serially before the section fan-out.
    # An empty frame means the symbol is unknown; an exception means the price
    # source is down. These are different failures and must not be conflated.
    hist_task = asyncio.create_task(asyncio.to_thread(lambda: t.history(period="1y", interval="1d", auto_adjust=True)))
    info_task = asyncio.create_task(asyncio.to_thread(_get_info, t))
    try:
        hist = await hist_task
    except NETWORK_ERRORS as exc:
        info_task.cancel()
        log.warning("price source unavailable for %s: %s", ticker, exc)
        raise UpstreamUnavailable(ticker) from exc
    except Exception as exc:
        # yfinance raises non-network errors (TypeError, etc.) for unknown symbols.
        info_task.cancel()
        log.info("history failed, treating as unknown ticker %s: %s", ticker, exc)
        raise TickerNotFound(ticker) from exc
    if hist is None or hist.empty:
        info_task.cancel()
        raise TickerNotFound(ticker)
    info = await info_task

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
