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
    return {"type": kind, "date": d.isoformat(), "days_until": (d - date.today()).days}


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

    # Upcoming first (soonest on top), recent past at the end, old past dropped
    events = [e for e in events if e and e["days_until"] >= -5]
    events.sort(key=lambda e: (e["days_until"] < 0, abs(e["days_until"])))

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
