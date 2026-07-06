"""Ownership structure and recent insider transactions (SEC Form 4 via Yahoo)."""

import math

import pandas as pd


def _clean(value):
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    if isinstance(value, pd.Timestamp):
        return value.date().isoformat()
    if hasattr(value, "item"):
        return value.item()
    return value


def _classify(text: str) -> str:
    t = (text or "").lower()
    # Grants and awards are compensation, not conviction. They pollute
    # both the list and the buy/sell signal.
    if "award" in t or "grant" in t or "gift" in t:
        return "grant"
    if "purchase" in t or "buy" in t:
        return "buy"
    if "sale" in t or "sold" in t:
        return "sell"
    return "other"


def build(t, info: dict) -> dict:
    institutional_pct = info.get("heldPercentInstitutions")
    insider_pct = info.get("heldPercentInsiders")

    transactions = []
    try:
        df = t.insider_transactions
    except Exception:
        df = None

    if df is not None and not df.empty:
        for row in df.head(25).to_dict("records"):
            text = row.get("Text") or row.get("Transaction") or ""
            transactions.append({
                "date": _clean(row.get("Start Date")),
                "insider": _clean(row.get("Insider")),
                "position": _clean(row.get("Position")),
                "text": _clean(text),
                "shares": _clean(row.get("Shares")),
                "value": _clean(row.get("Value")),
                "side": _classify(str(text)),
            })

    grants_count = sum(1 for x in transactions if x["side"] == "grant")
    visible = [x for x in transactions if x["side"] != "grant"][:5]

    buys = sum(1 for x in transactions if x["side"] == "buy")
    sells = sum(1 for x in transactions if x["side"] == "sell")
    real = buys + sells
    if real >= 3:
        if buys > sells:
            signal = "net_buying"
        elif sells > buys:
            signal = "net_selling"
        else:
            signal = "mixed"
    elif real > 0:
        signal = "weak"
    else:
        signal = "no_data"

    holders = []
    try:
        hdf = t.institutional_holders
        if hdf is not None and not hdf.empty:
            for row in hdf.head(5).to_dict("records"):
                holders.append({
                    "holder": _clean(row.get("Holder")),
                    "pct_held": _clean(row.get("pctHeld") if "pctHeld" in row else row.get("% Out")),
                    "value": _clean(row.get("Value")),
                })
    except Exception:
        pass

    return {
        "institutional_pct": institutional_pct,
        "insider_pct": insider_pct,
        "transactions": visible,
        "grants_count": grants_count,
        "signal": signal,
        "buys": buys,
        "sells": sells,
        "top_holders": holders,
    }
