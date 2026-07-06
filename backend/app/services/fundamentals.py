"""Business profile, financial health, cash burn and runway."""


def _cap_class(market_cap):
    if market_cap is None:
        return None
    if market_cap >= 200e9:
        return "mega"
    if market_cap >= 10e9:
        return "large"
    if market_cap >= 2e9:
        return "mid"
    if market_cap >= 300e6:
        return "small"
    return "micro"


def _normalize_yield(dy):
    # yfinance has shipped dividendYield both as fraction (0.03) and percent (3.0)
    if dy is None:
        return None
    return dy / 100 if dy > 0.5 else dy


def build(t, info: dict) -> dict:
    market_cap = info.get("marketCap")

    profile = {
        "name": info.get("longName") or info.get("shortName"),
        "sector": info.get("sector"),
        "industry": info.get("industry"),
        "summary": (info.get("longBusinessSummary") or "")[:700],
        "website": info.get("website"),
        "employees": info.get("fullTimeEmployees"),
        "country": info.get("country"),
        "market_cap": market_cap,
        "cap_class": _cap_class(market_cap),
    }

    net_income = info.get("netIncomeToCommon")
    fcf = info.get("freeCashflow")
    ocf = info.get("operatingCashflow")
    cash = info.get("totalCash")

    # None (not False) when the data is missing, so the UI can hide the card
    # instead of asserting "no rentable" for a company whose numbers failed to load.
    is_profitable = None if net_income is None else net_income > 0

    monthly_burn = None
    runway_months = None
    if is_profitable is False:
        flows = [f for f in (fcf, ocf) if f is not None]
        worst_flow = min(flows) if flows else None
        if worst_flow is not None and worst_flow < 0:
            monthly_burn = abs(worst_flow) / 12
            if cash:
                runway_months = round(cash / monthly_burn, 1)

    health = {
        "is_profitable": is_profitable,
        "net_income": net_income,
        "revenue": info.get("totalRevenue"),
        "revenue_growth_yoy": info.get("revenueGrowth"),
        "gross_margin": info.get("grossMargins"),
        "operating_margin": info.get("operatingMargins"),
        "profit_margin": info.get("profitMargins"),
        "total_cash": cash,
        "total_debt": info.get("totalDebt"),
        "free_cash_flow": fcf,
        "monthly_burn": monthly_burn,
        "runway_months": runway_months,
        "pe_trailing": info.get("trailingPE"),
        "pe_forward": info.get("forwardPE"),
        "price_to_sales": info.get("priceToSalesTrailing12Months"),
        "beta": info.get("beta"),
        "dividend_yield": _normalize_yield(info.get("dividendYield")),
    }

    return {"profile": profile, "health": health}
