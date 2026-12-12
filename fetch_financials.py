import json
import math
import os
import time
from datetime import datetime, timezone
import requests
import yfinance as yf

OUT_DIR = "data"
os.makedirs(OUT_DIR, exist_ok=True)

SEC_HEADERS = {
    "User-Agent": "FinLensPersonalApp/1.0 personal-research@github.local",
    "Accept": "application/json",
}

US_STOCKS = [
    ("NASDAQ:AAPL", "AAPL", "Apple Inc."),
    ("NASDAQ:MSFT", "MSFT", "Microsoft Corp."),
    ("NASDAQ:NVDA", "NVDA", "NVIDIA Corp."),
    ("NASDAQ:GOOGL", "GOOGL", "Alphabet Inc."),
    ("NASDAQ:AMZN", "AMZN", "Amazon.com Inc."),
    ("NASDAQ:META", "META", "Meta Platforms"),
    ("NASDAQ:TSLA", "TSLA", "Tesla Inc."),
    ("NYSE:BRK.B", "BRK-B", "Berkshire Hathaway"),
    ("NYSE:JPM", "JPM", "JPMorgan Chase"),
    ("NYSE:V", "V", "Visa Inc."),
    ("NYSE:MA", "MA", "Mastercard Inc."),
    ("NYSE:WMT", "WMT", "Walmart Inc."),
    ("NASDAQ:COST", "COST", "Costco Wholesale"),
    ("NYSE:KO", "KO", "The Coca-Cola Co."),
    ("NASDAQ:PEP", "PEP", "PepsiCo Inc."),
    ("NYSE:JNJ", "JNJ", "Johnson & Johnson"),
    ("NYSE:LLY", "LLY", "Eli Lilly & Co."),
    ("NYSE:UNH", "UNH", "UnitedHealth Group"),
    ("NASDAQ:NFLX", "NFLX", "Netflix Inc."),
    ("NASDAQ:AMD", "AMD", "Advanced Micro Devices"),
    ("NASDAQ:AVGO", "AVGO", "Broadcom Inc."),
    ("NYSE:ORCL", "ORCL", "Oracle Corp."),
    ("NYSE:CRM", "CRM", "Salesforce Inc."),
    ("NASDAQ:ADBE", "ADBE", "Adobe Inc."),
    ("NASDAQ:PLTR", "PLTR", "Palantir Technologies"),
    ("NYSE:XOM", "XOM", "Exxon Mobil Corp."),
    ("NYSE:NKE", "NKE", "NIKE Inc."),
    ("NYSE:MCD", "MCD", "McDonald's Corp."),
]

JSE_STOCKS = [
    ("JSE:SBK", "SBK.JO", "Standard Bank Group"),
    ("JSE:NPN", "NPN.JO", "Naspers Ltd"),
    ("JSE:PRX", "PRX.JO", "Prosus N.V."),
    ("JSE:FSR", "FSR.JO", "FirstRand Ltd"),
    ("JSE:CPI", "CPI.JO", "Capitec Bank Holdings"),
    ("JSE:ABG", "ABG.JO", "Absa Group Ltd"),
    ("JSE:NED", "NED.JO", "Nedbank Group"),
    ("JSE:SHP", "SHP.JO", "Shoprite Holdings"),
    ("JSE:MTN", "MTN.JO", "MTN Group Ltd"),
    ("JSE:VOD", "VOD.JO", "Vodacom Group"),
    ("JSE:SOL", "SOL.JO", "Sasol Ltd"),
    ("JSE:BHG", "BHG.JO", "BHP Group Ltd"),
    ("JSE:BTI", "BTI.JO", "British American Tobacco"),
    ("JSE:GLN", "GLN.JO", "Glencore plc"),
    ("JSE:AGL", "AGL.JO", "Anglo American plc"),
    ("JSE:CFR", "CFR.JO", "Richemont"),
    ("JSE:BID", "BID.JO", "Bidcorp"),
    ("JSE:BVT", "BVT.JO", "Bidvest Group"),
    ("JSE:DSY", "DSY.JO", "Discovery Ltd"),
    ("JSE:SLM", "SLM.JO", "Sanlam Ltd"),
    ("JSE:OMU", "OMU.JO", "Old Mutual Ltd"),
    ("JSE:WHL", "WHL.JO", "Woolworths Holdings"),
    ("JSE:CLS", "CLS.JO", "Clicks Group"),
    ("JSE:MRP", "MRP.JO", "Mr Price Group"),
    ("JSE:TFG", "TFG.JO", "The Foschini Group"),
    ("JSE:PPH", "PPH.JO", "Pepkor Holdings"),
    ("JSE:TBS", "TBS.JO", "Tiger Brands"),
    ("JSE:GFI", "GFI.JO", "Gold Fields Ltd"),
    ("JSE:HAR", "HAR.JO", "Harmony Gold"),
    ("JSE:SSW", "SSW.JO", "Sibanye Stillwater"),
    ("JSE:IMP", "IMP.JO", "Impala Platinum"),
    ("JSE:EXX", "EXX.JO", "Exxaro Resources"),
    ("JSE:APN", "APN.JO", "Aspen Pharmacare"),
    ("JSE:GRT", "GRT.JO", "Growthpoint Properties"),
    ("JSE:PPE", "PPE.JO", "Purple Group"),
]

SEC_TAGS = {
    "income": {
        "revenue": ("duration", "USD", False, [
            "RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues",
            "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax",
            "SalesRevenueGoodsNet", "SalesRevenueServicesNet",
            "InterestAndDividendIncomeOperating", "RevenuesNetOfInterestExpense"
        ]),
        "grossProfit": ("duration", "USD", False, ["GrossProfit"]),
        "opInc": ("duration", "USD", False, ["OperatingIncomeLoss"]),
        "netInc": ("duration", "USD", False, ["NetIncomeLoss", "ProfitLoss"]),
        "eps": ("duration", "USD/shares", False, ["EarningsPerShareDiluted", "EarningsPerShareBasic"]),
    },
    "balance": {
        "assets": ("instant", "USD", False, ["Assets"]),
        "cash": ("instant", "USD", False, [
            "CashAndCashEquivalentsAtCarryingValue",
            "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents"
        ]),
        "liabilities": ("instant", "USD", False, ["Liabilities"]),
        "debt": ("instant", "USD", False, [
            "LongTermDebtNoncurrent", "LongTermDebt", "LongTermDebtAndCapitalLeaseObligations"
        ]),
        "equity": ("instant", "USD", False, [
            "StockholdersEquity",
            "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"
        ]),
    },
    "cashflow": {
        "ocf": ("duration", "USD", False, [
            "NetCashProvidedByUsedInOperatingActivities",
            "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"
        ]),
        "capex": ("duration", "USD", True, [
            "PaymentsToAcquirePropertyPlantAndEquipment",
            "PaymentsToAcquireProductiveAssets"
        ]),
    },
}


def clean_num(v):
    if v is None:
        return None
    try:
        f = float(v)
        if math.isnan(f) or math.isinf(f):
            return None
        return f
    except Exception:
        return None


def adj_fiscal_year(date_str):
    dt = datetime.strptime(date_str[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
    return str(datetime.fromtimestamp(dt.timestamp() - 10 * 86400, tz=timezone.utc).year)


def extract_sec_series(facts, kind, unit, use_abs, tag_list):
    by_yr = {}
    for p, tag in enumerate(tag_list):
        node = facts.get(tag)
        if not node:
            continue
        units = node.get("units", {})
        items = units.get(unit) or (units.get("USD / shares") if unit == "USD/shares" else None)
        if not items:
            continue
        for item in items:
            val = clean_num(item.get("val"))
            end = item.get("end")
            form = str(item.get("form", "")).upper()
            if val is None or not end or form not in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F"):
                continue
            if kind == "duration":
                start = item.get("start")
                if not start:
                    continue
                d0 = datetime.strptime(start[:10], "%Y-%m-%d")
                d1 = datetime.strptime(end[:10], "%Y-%m-%d")
                days = (d1 - d0).days
                if days < 300 or days > 400:
                    continue
            else:
                fp = item.get("fp")
                if fp and fp != "FY":
                    continue
            yr = adj_fiscal_year(end)
            filed = item.get("filed", "")
            prev = by_yr.get(yr)
            if not prev or p < prev[1] or (p == prev[1] and filed > prev[2]):
                by_yr[yr] = (abs(val) if use_abs else val, p, filed)
    return {yr: data[0] for yr, data in by_yr.items()}


def fetch_sec_cik_map():
    r = requests.get("https://www.sec.gov/files/company_tickers.json", headers=SEC_HEADERS, timeout=30)
    r.raise_for_status()
    raw = r.json()
    return {str(v["ticker"]).upper(): str(v["cik_str"]).zfill(10) for v in raw.values()}


def fetch_us_sec(symbol, sec_ticker, name, cik_map):
    cik = cik_map.get(sec_ticker.upper())
    if not cik:
        return None
    time.sleep(0.16)
    url = f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json"
    r = requests.get(url, headers=SEC_HEADERS, timeout=40)
    if r.status_code != 200:
        return None
    data = r.json()
    facts = data.get("facts", {}).get("us-gaap") or data.get("facts", {}).get("ifrs-full") or {}
    if not facts:
        return None

    out = {
        "symbol": symbol,
        "ticker": symbol.split(":")[1],
        "name": name,
        "source": "SEC EDGAR (10-K)",
        "cik": cik,
        "currency": "USD",
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "income": {},
        "balance": {},
        "cashflow": {},
    }
    years = set()
    for stmt, metrics in SEC_TAGS.items():
        for mkey, (kind, unit, use_abs, tags) in metrics.items():
            series = extract_sec_series(facts, kind, unit, use_abs, tags)
            out[stmt][mkey] = series
            years.update(series.keys())

    # Free Cash Flow = Operating CF - CapEx
    fcf = {}
    for y in years:
        ocf = out["cashflow"].get("ocf", {}).get(y)
        capex = out["cashflow"].get("capex", {}).get(y)
        if ocf is not None and capex is not None:
            fcf[y] = ocf - capex
    out["cashflow"]["fcf"] = fcf
    out["years"] = sorted(years)[-20:]
    return out if out["years"] else None


def extract_yf_row(df, candidates, use_abs=False):
    out = {}
    if df is None or df.empty:
        return out
    for row_name in candidates:
        if row_name in df.index:
            row = df.loc[row_name]
            for col, val in row.items():
                v = clean_num(val)
                if v is not None:
                    yr = str(col)[:4]
                    out[yr] = abs(v) if use_abs else v
            if out:
                return out
    return out


def fetch_yfinance(symbol, yf_ticker, name, default_currency="USD", source_label="Yahoo Finance"):
    t = yf.Ticker(yf_ticker)
    currency = default_currency
    try:
        info = t.info or {}
        currency = info.get("financialCurrency") or info.get("currency") or default_currency
    except Exception:
        pass

    inc = t.income_stmt
    bal = t.balance_sheet
    cf = t.cashflow

    out = {
        "symbol": symbol,
        "ticker": symbol.split(":")[1],
        "name": name,
        "source": source_label,
        "currency": currency,
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "income": {
            "revenue": extract_yf_row(inc, ["Total Revenue", "Operating Revenue"]),
            "grossProfit": extract_yf_row(inc, ["Gross Profit"]),
            "opInc": extract_yf_row(inc, ["Operating Income", "EBIT"]),
            "netInc": extract_yf_row(inc, ["Net Income", "Net Income Common Stockholders"]),
            "eps": extract_yf_row(inc, ["Diluted EPS", "Basic EPS"]),
        },
        "balance": {
            "assets": extract_yf_row(bal, ["Total Assets"]),
            "cash": extract_yf_row(bal, ["Cash And Cash Equivalents", "Cash Cash Equivalents And Short Term Investments"]),
            "liabilities": extract_yf_row(bal, ["Total Liabilities Net Minority Interest", "Total Liabilities"]),
            "debt": extract_yf_row(bal, ["Total Debt", "Long Term Debt"]),
            "equity": extract_yf_row(bal, ["Stockholders Equity", "Common Stock Equity", "Total Equity Gross Minority Interest"]),
        },
        "cashflow": {
            "ocf": extract_yf_row(cf, ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"]),
            "capex": extract_yf_row(cf, ["Capital Expenditure"], use_abs=True),
            "fcf": extract_yf_row(cf, ["Free Cash Flow"]),
        },
    }

    years = set()
    for stmt in ("income", "balance", "cashflow"):
        for series in out[stmt].values():
            years.update(series.keys())
    out["years"] = sorted(years)
    return out if out["years"] else None


def save_stock(payload):
    fname = payload["symbol"].replace(":", "_") + ".json"
    path = os.path.join(OUT_DIR, fname)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, allow_nan=False, separators=(",", ":"))


def main():
    manifest = {}
    cik_map = {}
    try:
        cik_map = fetch_sec_cik_map()
    except Exception as e:
        print("SEC cik map error:", e)

    extra = os.environ.get("EXTRA_TICKER", "").strip().upper()
    if extra:
        if extra.endswith(".JO"):
            base = extra[:-3]
            JSE_STOCKS.append((f"JSE:{base}", extra, base))
        else:
            US_STOCKS.append((f"NASDAQ:{extra}", extra.replace(".", "-"), extra))

    for sym, sec_tick, name in US_STOCKS:
        try:
            data = fetch_us_sec(sym, sec_tick, name, cik_map)
            if not data:
                data = fetch_yfinance(sym, sec_tick, name, "USD", "Yahoo Finance")
            if data:
                save_stock(data)
                manifest[sym] = {"name": name, "source": data["source"], "years": len(data["years"])}
                print("OK US:", sym, len(data["years"]), "yrs")
        except Exception as e:
            print("ERR US:", sym, e)

    for sym, yf_tick, name in JSE_STOCKS:
        try:
            data = fetch_yfinance(sym, yf_tick, name, "ZAR", "JSE / Yahoo Finance")
            if data:
                save_stock(data)
                manifest[sym] = {"name": name, "source": data["source"], "years": len(data["years"])}
                print("OK JSE:", sym, len(data["years"]), "yrs")
        except Exception as e:
            print("ERR JSE:", sym, e)

    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
