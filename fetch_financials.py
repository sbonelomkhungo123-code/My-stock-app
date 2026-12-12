import csv
import io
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
    "User-Agent": "FinLens Research researcher@example.com",
    "Accept-Encoding": "gzip, deflate",
    "Accept": "application/json",
}

EXTRA_US_TICKERS = [
    "PLTR", "NFLX", "AMD", "AVGO", "ADBE", "CRM", "INTC", "QCOM", "MU", "ARM",
    "SHOP", "SNOW", "CRWD", "DDOG", "NET", "MDB", "ZS", "PANW", "FTNT", "MRVL",
    "ASML", "TSM", "BABA", "PDD", "JD", "MELI", "NU", "SE", "GRAB", "SPOT",
    "UBER", "ABNB", "COIN", "HOOD", "SOFI", "AFRM", "PYPL", "RIVN", "LCID",
    "RKLB", "ASTS", "MSTR", "GME", "RDDT", "DKNG", "ROKU", "SNAP", "PINS", "ZM",
    "LLY", "NVO", "MRNA", "ISRG", "BRK-B", "JPM", "BAC", "GS", "MS", "V", "MA"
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
        "cash": ("instant", "USD", False, [
            "CashAndCashEquivalentsAtCarryingValue",
            "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "Cash"
        ]),
        "stInvestments": ("instant", "USD", False, [
            "ShortTermInvestments", "MarketableSecuritiesCurrent",
            "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
            "AvailableForSaleSecuritiesCurrent", "HeldToMaturitySecuritiesCurrent",
            "OtherShortTermInvestments"
        ]),
        "cashAndStInvCombined": ("instant", "USD", False, ["CashCashEquivalentsAndShortTermInvestments"]),
        "assets": ("instant", "USD", False, ["Assets"]),
        "liabilities": ("instant", "USD", False, ["Liabilities"]),
        "equity": ("instant", "USD", False, [
            "StockholdersEquity",
            "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"
        ]),
        "ltDebt": ("instant", "USD", False, [
            "LongTermDebtNoncurrent", "LongTermDebt", "LongTermDebtAndCapitalLeaseObligations"
        ]),
        "stDebt": ("instant", "USD", False, [
            "ShortTermBorrowings", "DebtCurrent", "LongTermDebtCurrent", "CommercialPaper"
        ]),
        "totalDebtAlt": ("instant", "USD", False, ["DebtAndCapitalLeaseObligations"]),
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


def extract_sec_series(facts, ns_prefix, kind, unit, use_abs, tag_list):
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
                by_yr[yr] = (abs(val) if use_abs else val, p, filed, end[:10], f"{ns_prefix}:{tag}")
    series = {yr: d[0] for yr, d in by_yr.items()}
    ends = {yr: d[3] for yr, d in by_yr.items()}
    tags_used = {yr: d[4] for yr, d in by_yr.items()}
    return series, ends, tags_used


def fetch_sec_directory():
    directory = {}
    try:
        r = requests.get("https://www.sec.gov/files/company_tickers_exchange.json", headers=SEC_HEADERS, timeout=25)
        if r.status_code == 200:
            raw = r.json()
            fields = raw.get("fields", [])
            idx_cik = fields.index("cik")
            idx_name = fields.index("name")
            idx_tick = fields.index("ticker")
            idx_exch = fields.index("exchange")
            for row in raw.get("data", []):
                tick = str(row[idx_tick] or "").strip().upper()
                if not tick:
                    continue
                exch_raw = str(row[idx_exch] or "").strip().upper()
                exch = "NASDAQ" if "NASDAQ" in exch_raw else ("NYSE" if exch_raw == "NYSE" else ("AMEX" if "NYSE" in exch_raw else (exch_raw or "US")))
                directory[tick] = {
                    "cik": str(row[idx_cik]).zfill(10),
                    "name": str(row[idx_name] or tick).strip(),
                    "ticker": tick,
                    "exchange": exch,
                }
            return directory
        print("company_tickers_exchange status:", r.status_code)
    except Exception as e:
        print("company_tickers_exchange err:", e)

    try:
        r2 = requests.get("https://www.sec.gov/files/company_tickers.json", headers=SEC_HEADERS, timeout=25)
        if r2.status_code == 200:
            for item in r2.json().values():
                tick = str(item.get("ticker") or "").strip().upper()
                if tick:
                    directory[tick] = {
                        "cik": str(item["cik_str"]).zfill(10),
                        "name": str(item.get("title") or tick).strip(),
                        "ticker": tick,
                        "exchange": "US",
                    }
    except Exception as e:
        print("company_tickers err:", e)

    return directory


def fetch_sp500_tickers():
    try:
        r = requests.get(
            "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv",
            timeout=25,
        )
        r.raise_for_status()
        reader = csv.DictReader(io.StringIO(r.text))
        out = []
        for row in reader:
            sym = (row.get("Symbol") or "").strip().upper().replace(".", "-")
            sec = (row.get("Security") or sym).strip()
            cik_raw = (row.get("CIK") or "").strip()
            cik = cik_raw.zfill(10) if cik_raw.isdigit() else None
            if sym:
                out.append((sym, sec, cik))
        return out
    except Exception as e:
        print("SP500 list error:", e)
        return []


def fetch_us_sec(tick, name, cik):
    time.sleep(0.14)
    url = f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json"
    r = requests.get(url, headers=SEC_HEADERS, timeout=35)
    if r.status_code != 200:
        return None, r.status_code
    data = r.json()
    all_facts = data.get("facts", {})
    ns = "us-gaap" if all_facts.get("us-gaap") else ("ifrs-full" if all_facts.get("ifrs-full") else None)
    if not ns:
        return None, 200
    facts = all_facts[ns]

    out = {
        "symbol": f"US:{tick}",
        "ticker": tick,
        "name": name,
        "source": "SEC EDGAR (10-K XBRL)",
        "cik": cik,
        "currency": "USD",
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": {},
        "tags": {},
        "income": {},
        "balance": {},
        "cashflow": {},
    }

    years = set()
    raw_bal = {}
    for stmt, metrics in SEC_TAGS.items():
        for mkey, (kind, unit, use_abs, tags) in metrics.items():
            series, ends, tags_used = extract_sec_series(facts, ns, kind, unit, use_abs, tags)
            for y, e in ends.items():
                out["periodEnds"].setdefault(y, e)
            if stmt == "balance":
                raw_bal[mkey] = (series, tags_used)
            else:
                out[stmt][mkey] = series
                if tags_used:
                    out["tags"][mkey] = tags_used[max(tags_used.keys())]
            years.update(series.keys())

    for bkey in ("cash", "stInvestments", "assets", "liabilities", "equity"):
        s, tu = raw_bal.get(bkey, ({}, {}))
        out["balance"][bkey] = s
        if tu:
            out["tags"][bkey] = tu[max(tu.keys())]

    cash_st = {}
    comb_s, comb_tu = raw_bal.get("cashAndStInvCombined", ({}, {}))
    for y in years:
        c = out["balance"]["cash"].get(y)
        sti = out["balance"]["stInvestments"].get(y)
        if c is not None and sti is not None:
            cash_st[y] = c + sti
            out["tags"].setdefault("cashAndStInv", "Computed: Cash + Short-Term Investments")
        elif comb_s.get(y) is not None:
            cash_st[y] = comb_s[y]
            out["tags"].setdefault("cashAndStInv", comb_tu.get(y, "us-gaap:CashCashEquivalentsAndShortTermInvestments"))
        elif c is not None:
            cash_st[y] = c
            out["tags"].setdefault("cashAndStInv", out["tags"].get("cash", ""))
    out["balance"]["cashAndStInv"] = cash_st

    for y in years:
        if out["balance"]["liabilities"].get(y) is None:
            a = out["balance"]["assets"].get(y)
            eq = out["balance"]["equity"].get(y)
            if a is not None and eq is not None:
                out["balance"]["liabilities"][y] = a - eq
                out["tags"].setdefault("liabilities", "Computed: Total Assets - Stockholders Equity")

    debt = {}
    lt_s, lt_tu = raw_bal.get("ltDebt", ({}, {}))
    st_s, st_tu = raw_bal.get("stDebt", ({}, {}))
    alt_s, alt_tu = raw_bal.get("totalDebtAlt", ({}, {}))
    for y in years:
        if alt_s.get(y) is not None:
            debt[y] = alt_s[y]
            out["tags"].setdefault("debt", alt_tu.get(y, "Total Debt"))
        elif lt_s.get(y) is not None or st_s.get(y) is not None:
            debt[y] = (lt_s.get(y) or 0.0) + (st_s.get(y) or 0.0)
            out["tags"].setdefault("debt", f"{lt_tu.get(y, 'LongTermDebt')} + {st_tu.get(y, 'ShortTermDebt')}")
    out["balance"]["debt"] = debt

    fcf = {}
    for y in years:
        ocf = out["cashflow"].get("ocf", {}).get(y)
        capex = out["cashflow"].get("capex", {}).get(y)
        if ocf is not None and capex is not None:
            fcf[y] = ocf - capex
    out["cashflow"]["fcf"] = fcf
    out["tags"]["fcf"] = "Computed: Operating Cash Flow - CapEx"

    out["years"] = sorted(years)[-20:]
    return (out if out["years"] else None), 200


def extract_yf_row(df, candidates, use_abs=False):
    out = {}
    used_name = None
    ends = {}
    if df is None or df.empty:
        return out, ends, used_name
    for row_name in candidates:
        if row_name in df.index:
            row = df.loc[row_name]
            for col, val in row.items():
                v = clean_num(val)
                if v is not None:
                    dstr = str(col)[:10]
                    yr = dstr[:4]
                    out[yr] = abs(v) if use_abs else v
                    ends[yr] = dstr
            if out:
                used_name = f"Yahoo Finance ({row_name})"
                return out, ends, used_name
    return out, ends, used_name


def fetch_yfinance(symbol, yf_ticker, name, default_currency="USD", source_label="Yahoo Finance"):
    t = yf.Ticker(yf_ticker)
    currency = default_currency
    try:
        info = t.info or {}
        currency = info.get("financialCurrency") or info.get("currency") or default_currency
    except Exception:
        pass

    inc, bal, cf = t.income_stmt, t.balance_sheet, t.cashflow
    period_ends = {}
    tags = {}

    def grab(df, key, cands, use_abs=False):
        s, ends, uname = extract_yf_row(df, cands, use_abs)
        for y, e in ends.items():
            period_ends.setdefault(y, e)
        if uname:
            tags[key] = uname
        return s

    cash = grab(bal, "cash", ["Cash And Cash Equivalents"])
    st_inv = grab(bal, "stInvestments", ["Other Short Term Investments"])
    comb_cash = grab(bal, "cashAndStInv", ["Cash Cash Equivalents And Short Term Investments"])

    all_bal_yrs = set(cash.keys()) | set(comb_cash.keys()) | set(st_inv.keys())
    for y in all_bal_yrs:
        if st_inv.get(y) is None and comb_cash.get(y) is not None and cash.get(y) is not None:
            st_inv[y] = max(0.0, comb_cash[y] - cash[y])
            tags.setdefault("stInvestments", "Computed: Combined Cash & ST Inv - Cash")
        if comb_cash.get(y) is None and cash.get(y) is not None:
            comb_cash[y] = cash[y] + (st_inv.get(y) or 0.0)
            tags.setdefault("cashAndStInv", "Computed: Cash + Short-Term Investments")

    out = {
        "symbol": symbol,
        "ticker": yf_ticker.replace(".JO", ""),
        "name": name,
        "source": source_label,
        "currency": currency,
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": period_ends,
        "tags": tags,
        "income": {
            "revenue": grab(inc, "revenue", ["Total Revenue", "Operating Revenue"]),
            "grossProfit": grab(inc, "grossProfit", ["Gross Profit"]),
            "opInc": grab(inc, "opInc", ["Operating Income", "EBIT"]),
            "netInc": grab(inc, "netInc", ["Net Income", "Net Income Common Stockholders"]),
            "eps": grab(inc, "eps", ["Diluted EPS", "Basic EPS"]),
        },
        "balance": {
            "cash": cash,
            "stInvestments": st_inv,
            "cashAndStInv": comb_cash,
            "assets": grab(bal, "assets", ["Total Assets"]),
            "liabilities": grab(bal, "liabilities", ["Total Liabilities Net Minority Interest", "Total Liabilities"]),
            "equity": grab(bal, "equity", ["Stockholders Equity", "Common Stock Equity", "Total Equity Gross Minority Interest"]),
            "debt": grab(bal, "debt", ["Total Debt", "Long Term Debt"]),
        },
        "cashflow": {
            "ocf": grab(cf, "ocf", ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"]),
            "capex": grab(cf, "capex", ["Capital Expenditure"], use_abs=True),
            "fcf": grab(cf, "fcf", ["Free Cash Flow"]),
        },
    }

    years = set()
    for stmt in ("income", "balance", "cashflow"):
        for series in out[stmt].values():
            years.update(series.keys())
    out["years"] = sorted(years)
    return out if out["years"] else None


def save_json(filename, payload):
    with open(os.path.join(OUT_DIR, filename), "w", encoding="utf-8") as f:
        json.dump(payload, f, allow_nan=False, separators=(",", ":"))


def main():
    directory = fetch_sec_directory()
    sp500 = fetch_sp500_tickers()

    targets = {}
    for tick, name, sp_cik in sp500:
        targets[tick] = (name, sp_cik)
        if tick not in directory and sp_cik:
            directory[tick] = {"cik": sp_cik, "name": name, "ticker": tick, "exchange": "NYSE"}

    for tick in EXTRA_US_TICKERS:
        if tick not in targets:
            info = directory.get(tick, {})
            targets[tick] = (info.get("name", tick), info.get("cik"))
            if tick not in directory:
                directory[tick] = {"cik": "", "name": tick, "ticker": tick, "exchange": "NASDAQ"}

    extra = os.environ.get("EXTRA_TICKER", "").strip().upper()
    if extra:
        if extra.endswith(".JO"):
            base = extra[:-3]
            JSE_STOCKS.append((f"JSE:{base}", extra, base))
        else:
            t_clean = extra.replace(".", "-")
            info = directory.get(t_clean, {})
            targets[t_clean] = (info.get("name", t_clean), info.get("cik"))

    preloaded_us = set()
    sec_403_streak = 0
    sec_enabled = True

    for tick, (name, sp_cik) in targets.items():
        try:
            sec_info = directory.get(tick, {})
            cik = sec_info.get("cik") or sp_cik
            data = None
            if sec_enabled and cik:
                data, code = fetch_us_sec(tick, sec_info.get("name") or name, cik)
                if code == 403:
                    sec_403_streak += 1
                    if sec_403_streak >= 3:
                        print("SEC returned 403 3x, switching remaining US tickers to yfinance fallback.")
                        sec_enabled = False
                else:
                    sec_403_streak = 0

            if not data:
                data = fetch_yfinance(f"US:{tick}", tick, name, "USD", "Yahoo Finance (yfinance)")
            if data:
                save_json(f"US_{tick}.json", data)
                preloaded_us.add(tick)
        except Exception as e:
            print("ERR US:", tick, e)

    for sym, yf_tick, name in JSE_STOCKS:
        try:
            data = fetch_yfinance(sym, yf_tick, name, "ZAR", "Yahoo Finance (JSE)")
            if data:
                save_json(sym.replace(":", "_") + ".json", data)
        except Exception as e:
            print("ERR JSE:", sym, e)

    dir_rows = []
    for tick, info in directory.items():
        has_data = 1 if tick in preloaded_us else 0
        dir_rows.append([tick, info["name"], info["exchange"], has_data])
    dir_rows.sort(key=lambda r: (-r[3], r[0]))
    save_json("us_directory.json", dir_rows)
    print(f"Done: {len(preloaded_us)} US preloaded, {len(dir_rows)} US searchable.")


if __name__ == "__main__":
    main()
