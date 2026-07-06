"""Upcoming catalysts: earnings, ex-dividend and dividend payment dates."""

from datetime import date, datetime, timezone


def _to_date(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(value, tz=timezone.utc).date()
    return None


def _event(kind, when):
    d = _to_date(when)
    if d is None:
        return None
    # Compare against UTC today, since epoch-derived dates above are UTC; using
    # local date.today() would flip days_until by one near midnight.
    today_utc = datetime.now(timezone.utc).date()
    return {"type": kind, "date": d.isoformat(), "days_until": (d - today_utc).days}


# Earnings is the catalyst that moves price most, so it leads the list.
_EVENT_PRIORITY = {"earnings": 0, "ex_dividend": 1, "dividend_payment": 2}


def build(t, info: dict) -> dict:
    try:
        cal = t.calendar or {}
    except Exception:
        cal = {}
    if not isinstance(cal, dict):
        cal = {}

    events = []

    earnings_dates = cal.get("Earnings Date") or []
    if earnings_dates:
        events.append(_event("earnings", earnings_dates[0]))

    events.append(_event("ex_dividend", cal.get("Ex-Dividend Date") or info.get("exDividendDate")))
    events.append(_event("dividend_payment", cal.get("Dividend Date")))

    # Upcoming first, with a future earnings always leading; recent past sinks
    # to the end (by recency), old past dropped.
    events = [e for e in events if e and e["days_until"] >= -5]
    events.sort(
        key=lambda e: (
            e["days_until"] < 0,                       # upcoming before past
            _EVENT_PRIORITY.get(e["type"], 9) if e["days_until"] >= 0 else 0,
            abs(e["days_until"]),
        )
    )

    estimates = None
    if cal.get("Earnings Average") is not None:
        estimates = {
            "eps_avg": cal.get("Earnings Average"),
            "eps_low": cal.get("Earnings Low"),
            "eps_high": cal.get("Earnings High"),
            "revenue_avg": cal.get("Revenue Average"),
        }

    return {
        "_status": "ok" if events else "partial",
        "events": events,
        "estimates": estimates,
        "note": None if events else "Sin fechas próximas publicadas para este ticker.",
    }
