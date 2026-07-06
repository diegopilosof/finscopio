"""Price momentum: moving averages, RSI, ATR, 52-week range, sparkline."""

import math

import pandas as pd


def _rsi(close: pd.Series, period: int = 14):
    delta = close.diff()
    gain = delta.clip(lower=0).rolling(period).mean()
    loss = (-delta.clip(upper=0)).rolling(period).mean()
    rs = gain / loss.replace(0, math.nan)
    rsi = 100 - (100 / (1 + rs))
    value = rsi.iloc[-1]
    return None if pd.isna(value) else round(float(value), 1)


def _atr(hist: pd.DataFrame, period: int = 14):
    high, low, close = hist["High"], hist["Low"], hist["Close"]
    prev_close = close.shift(1)
    tr = pd.concat([high - low, (high - prev_close).abs(), (low - prev_close).abs()], axis=1).max(axis=1)
    value = tr.rolling(period).mean().iloc[-1]
    return None if pd.isna(value) else round(float(value), 2)


def _pct_change(close: pd.Series, sessions: int):
    if len(close) <= sessions:
        return None
    past = float(close.iloc[-1 - sessions])
    return round((float(close.iloc[-1]) / past - 1), 4) if past else None


def _sma(close: pd.Series, period: int):
    if len(close) < period:
        return None
    return round(float(close.rolling(period).mean().iloc[-1]), 2)


def build(hist: pd.DataFrame) -> dict:
    close = hist["Close"].dropna()
    price = float(close.iloc[-1])

    sma50 = _sma(close, 50)
    sma200 = _sma(close, 200)

    dist_sma50 = round(price / sma50 - 1, 4) if sma50 else None
    dist_sma200 = round(price / sma200 - 1, 4) if sma200 else None

    if sma50 and sma200:
        if price > sma50 > sma200:
            trend = "uptrend"
        elif price < sma50 < sma200:
            trend = "downtrend"
        else:
            trend = "mixed"
    else:
        trend = "unknown"

    high_52w = round(float(close.max()), 2)
    low_52w = round(float(close.min()), 2)
    range_position = round((price - low_52w) / (high_52w - low_52w), 4) if high_52w > low_52w else None

    # ~6 months of closes, downsampled for a light payload
    tail = close.tail(126)
    step = max(1, len(tail) // 60)
    sparkline = [
        {"d": idx.date().isoformat(), "c": round(float(val), 2)}
        for idx, val in tail.iloc[::step].items()
    ]

    return {
        "price": round(price, 2),
        "sma50": sma50,
        "sma200": sma200,
        "dist_sma50": dist_sma50,
        "dist_sma200": dist_sma200,
        "trend": trend,
        "rsi14": _rsi(close),
        "atr14": _atr(hist),
        "high_52w": high_52w,
        "low_52w": low_52w,
        "range_position_52w": range_position,
        "returns": {
            "1d": _pct_change(close, 1),
            "1m": _pct_change(close, 21),
            "3m": _pct_change(close, 63),
            "1y": _pct_change(close, min(len(close) - 1, 251)),
        },
        "sparkline": sparkline,
    }
