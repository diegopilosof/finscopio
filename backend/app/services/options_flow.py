"""Options flow: put/call ratios and most active strikes (nearest expiries)."""

import pandas as pd


def _sum(df: pd.DataFrame, col: str) -> int:
    if df is None or df.empty or col not in df:
        return 0
    return int(df[col].fillna(0).sum())


def _top_strikes(calls: pd.DataFrame, puts: pd.DataFrame, expiry: str, n: int = 3):
    frames = []
    for side, df in (("call", calls), ("put", puts)):
        if df is None or df.empty:
            continue
        sub = df[["strike", "volume", "openInterest"]].copy()
        sub["side"] = side
        frames.append(sub)
    if not frames:
        return []
    merged = pd.concat(frames).fillna(0).sort_values("volume", ascending=False).head(n)
    return [
        {
            "strike": float(r["strike"]),
            "side": r["side"],
            "volume": int(r["volume"]),
            "open_interest": int(r["openInterest"]),
            "expiry": expiry,
        }
        for r in merged.to_dict("records")
    ]


def _interpret(pcr):
    if pcr is None:
        return "no_data"
    if pcr > 1.2:
        return "defensive"      # heavy put positioning, hedging or bearish bets
    if pcr < 0.6:
        return "euphoric"       # call-heavy, bullish or complacent
    return "balanced"


def build(t) -> dict:
    try:
        expiries = list(t.options or [])
    except Exception:
        expiries = []

    if not expiries:
        return {"_status": "partial", "note": "Este ticker no tiene cadena de opciones disponible.",
                "pcr_volume": None, "pcr_open_interest": None, "interpretation": "no_data",
                "top_strikes": [], "expiries_used": []}

    call_vol = put_vol = call_oi = put_oi = 0
    top_strikes = []
    used = expiries[:2]
    for exp in used:
        chain = t.option_chain(exp)
        call_vol += _sum(chain.calls, "volume")
        put_vol += _sum(chain.puts, "volume")
        call_oi += _sum(chain.calls, "openInterest")
        put_oi += _sum(chain.puts, "openInterest")
        if not top_strikes:
            top_strikes = _top_strikes(chain.calls, chain.puts, exp)

    pcr_volume = round(put_vol / call_vol, 2) if call_vol else None
    pcr_oi = round(put_oi / call_oi, 2) if call_oi else None

    return {
        "pcr_volume": pcr_volume,
        "pcr_open_interest": pcr_oi,
        "call_volume": call_vol,
        "put_volume": put_vol,
        "interpretation": _interpret(pcr_volume),
        "top_strikes": top_strikes,
        "expiries_used": used,
    }
