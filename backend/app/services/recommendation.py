"""Rule-based recommendation engine.

Combines trend, RSI, sentiment, options positioning, insider signal and
financial health into a score, then derives entry, take profit and stop
loss levels per risk profile using ATR as the volatility unit.
"""

from __future__ import annotations


def _get(sections: dict, name: str) -> dict:
    section = sections.get(name) or {}
    return section.get("data") or {}


def _score(tech: dict, news: dict, opts: dict, ins: dict, health: dict) -> tuple[int, list]:
    score = 0
    drivers = []

    def add(points, label):
        nonlocal score
        score += points
        drivers.append({"label": label, "points": points})

    if tech.get("dist_sma200") is not None:
        add(15 if tech["dist_sma200"] > 0 else -15,
            "Precio sobre la media de 200 días" if tech["dist_sma200"] > 0 else "Precio bajo la media de 200 días")
    if tech.get("dist_sma50") is not None:
        add(10 if tech["dist_sma50"] > 0 else -10,
            "Precio sobre la media de 50 días" if tech["dist_sma50"] > 0 else "Precio bajo la media de 50 días")

    rsi = tech.get("rsi14")
    if rsi is not None:
        if rsi < 30:
            add(10, f"RSI {rsi} en sobreventa, posible rebote")
        elif rsi > 70:
            add(-10, f"RSI {rsi} en sobrecompra")

    s = news.get("sentiment_score")
    if s is not None:
        if s > 0.25:
            add(10, "Sentimiento de noticias positivo")
        elif s < -0.25:
            add(-10, "Sentimiento de noticias negativo")

    pcr = opts.get("pcr_volume")
    if pcr is not None:
        if pcr > 1.2:
            add(-5, f"Put/Call {pcr}: posicionamiento defensivo")
        elif pcr < 0.6:
            add(5, f"Put/Call {pcr}: apetito comprador en opciones")

    signal = ins.get("signal")
    if signal == "net_buying":
        add(10, "Insiders comprando en neto")
    elif signal == "net_selling":
        add(-10, "Insiders vendiendo en neto")

    if health.get("is_profitable"):
        add(5, "Empresa rentable")
    runway = health.get("runway_months")
    if runway is not None:
        if runway < 12:
            add(-15, f"Runway crítico: {runway} meses de caja")
        elif runway < 24:
            add(-5, f"Runway ajustado: {runway} meses de caja")

    pe_fwd = health.get("pe_forward")
    if pe_fwd is not None and pe_fwd > 0:
        if pe_fwd < 15:
            add(5, f"Valuación contenida (P/E forward {round(pe_fwd, 1)})")
        elif pe_fwd > 40:
            add(-5, f"Valuación exigente (P/E forward {round(pe_fwd, 1)})")

    return score, drivers


def _levels(entry: float, atr: float, tp_mult: float, sl_mult: float) -> dict:
    take_profit = entry + tp_mult * atr
    stop_loss = max(entry - sl_mult * atr, 0.01)
    risk = entry - stop_loss
    reward = take_profit - entry
    return {
        "entry": round(entry, 2),
        "take_profit": round(take_profit, 2),
        "stop_loss": round(stop_loss, 2),
        "risk_reward": round(reward / risk, 1) if risk > 0 else None,
    }


def build(sections: dict, info: dict, price: float) -> dict:
    tech = _get(sections, "technicals")
    news = _get(sections, "news")
    opts = _get(sections, "options")
    ins = _get(sections, "insiders")
    health = _get(sections, "fundamentals").get("health") or {}

    score, drivers = _score(tech, news, opts, ins, health)

    if score >= 25:
        rating = "buy"
    elif score <= -15:
        rating = "sell"
    else:
        rating = "hold"

    atr = tech.get("atr14") or round(price * 0.02, 2)
    sma50 = tech.get("sma50")
    beta = health.get("beta")
    dividend_yield = health.get("dividend_yield")
    high_52w = tech.get("high_52w")

    # Conservative: always waits for a pullback below the current price. The
    # thesis must describe only what was actually computed.
    if sma50 is None:
        cons_entry = price * 0.97
        cons_thesis = "Prioriza preservación de capital. Sin media de 50 días disponible (historial corto), espera un retroceso del 3% antes de entrar."
    elif sma50 < price:
        cons_entry = sma50
        cons_thesis = "Prioriza preservación de capital. Espera el retroceso hacia la media de 50 días antes de entrar y sal con disciplina."
    else:
        cons_entry = price * 0.97
        cons_thesis = "Prioriza preservación de capital. Con el precio por debajo de su media de 50 días, espera un retroceso del 3% para mejorar el punto de entrada."
    conservative = {
        "profile": "conservative",
        **_levels(cons_entry, atr, tp_mult=4.0, sl_mult=2.0),
        "horizon": "6 a 18 meses",
        "fit": "good" if (beta is not None and beta < 1.1 and (dividend_yield or 0) > 0.015 and health.get("is_profitable")) else
               "poor" if (beta is not None and beta > 1.4) or health.get("runway_months") is not None else "neutral",
        "thesis": cons_thesis,
    }

    moderate = {
        "profile": "moderate",
        **_levels(price * 0.99, atr, tp_mult=6.0, sl_mult=2.5),
        "horizon": "12 a 24 meses",
        "fit": "good" if rating != "sell" else "neutral",
        "thesis": "Crecimiento estructural. Acumula cerca del precio actual y deja correr la tendencia de fondo.",
    }

    near_high = high_52w is not None and price >= high_52w * 0.95
    aggr_entry = high_52w * 1.01 if near_high else price
    aggressive = {
        "profile": "aggressive",
        **_levels(aggr_entry, atr, tp_mult=8.0, sl_mult=3.0),
        "horizon": "1 a 6 meses",
        "fit": "good" if tech.get("trend") == "uptrend" else "neutral",
        "thesis": ("Momentum. Compra la ruptura del máximo de 52 semanas con volumen y corta rápido si falla."
                   if near_high else
                   "Momentum y catalizadores de corto plazo. Requiere gestión activa del stop."),
        "options_note": ("Put/Call elevado: primas de puts caras, considera vender spreads en vez de comprar calls."
                         if (opts.get("pcr_volume") or 0) > 1.2 else None),
    }

    return {
        "rating": rating,
        "score": score,
        "drivers": drivers,
        "profiles": [conservative, moderate, aggressive],
        "disclaimer": "Análisis generado con reglas cuantitativas sobre datos públicos. No es asesoría financiera.",
    }
