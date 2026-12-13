import csv
import io
import json
import os
from datetime import datetime, timezone
import requests
import yfinance as yf

from sec_edgar import (
    get_sec_headers,
    clean_num,
    apply_derived_lines,
    validate_statements,
    fetch_us_sec_complete,
)

OUT_DIR = "data"
os.makedirs(OUT_DIR, exist_ok=True)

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

YF_INCOME_MAP = [
    ("revenue", ["Total Revenue", "Operating Revenue"], False),
    ("costOfRevenue", ["Cost Of Revenue", "Reconciled Cost Of Revenue"], False),
    ("grossProfit", ["Gross Profit"], False),
    ("rd", ["Research And Development"], False),
    ("sga", ["Selling General And Administration"], False),
    ("da", ["Reconciled Depreciation", "Depreciation And Amortization In Income Statement"], False),
    ("opEx", ["Operating Expense"], False),
    ("opInc", ["Operating Income", "EBIT"], False),
    ("interestIncome", ["Interest Income", "Interest Income Non Operating"], False),
    ("interestExpense", ["Interest Expense", "Interest Expense Non Operating"], False),
    ("pretaxInc", ["Pretax Income"], False),
    ("taxExpense", ["Tax Provision"], False),
    ("netInc", ["Net Income", "Net Income Common Stockholders"], False),
    ("basicEps", ["Basic EPS"], False),
    ("eps", ["Diluted EPS", "Basic EPS"], False),
    ("basicShares", ["Basic Average Shares"], False),
    ("dilutedShares", ["Diluted Average Shares"], False),
]

YF_BALANCE_MAP = [
    ("cash", ["Cash And Cash Equivalents"], False),
    ("stInvestments", ["Other Short Term Investments"], False),
    ("cashAndStInv", ["Cash Cash Equivalents And Short Term Investments"], False),
    ("receivables", ["Accounts Receivable", "Receivables"], False),
    ("inventory", ["Inventory"], False),
    ("otherCurrentAssets", ["Other Current Assets"], False),
    ("currentAssets", ["Current Assets"], False),
    ("ppe", ["Net PPE"], False),
    ("goodwill", ["Goodwill"], False),
    ("intangibles", ["Other Intangible Assets", "Goodwill And Other Intangible Assets"], False),
    ("otherAssets", ["Other Non Current Assets"], False),
    ("assets", ["Total Assets"], False),
    ("accountsPayable", ["Accounts Payable", "Payables"], False),
    ("stDebt", ["Current Debt", "Current Debt And Capital Lease Obligation"], False),
    ("currentLiabilities", ["Current Liabilities"], False),
    ("ltDebt", ["Long Term Debt", "Long Term Debt And Capital Lease Obligation"], False),
    ("otherLiabilities", ["Other Non Current Liabilities"], False),
    ("liabilities", ["Total Liabilities Net Minority Interest", "Total Liabilities"], False),
    ("retainedEarnings", ["Retained Earnings"], False),
    ("equity", ["Stockholders Equity", "Common Stock Equity", "Total Equity Gross Minority Interest"], False),
    ("debt", ["Total Debt"], False),
]

YF_CASHFLOW_MAP = [
    ("netIncomeCf", ["Net Income From Continuing Operations"], False),
    ("daCf", ["Depreciation And Amortization", "Depreciation Amortization Depletion"], False),
    ("sbc", ["Stock Based Compensation"], False),
    ("workingCapital", ["Change In Working Capital"], False),
    ("ocf", ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"], False),
    ("capex", ["Capital Expenditure"], True),
    ("acquisitions", ["Net Business Purchase And Sale", "Purchase Of Business"], True),
    ("investPurchasesSales", ["Net Investment Purchase And Sale"], False),
    ("icf", ["Investing Cash Flow", "Cash Flow From Continuing Investing Activities"], False),
    ("debtIssued", ["Issuance Of Debt", "Long Term Debt Issuance"], False),
    ("debtRepaid", ["Repayment Of Debt", "Long Term Debt Payments"], True),
    ("buybacks", ["Repurchase Of Capital Stock", "Common Stock Payments"], True),
    ("dividends", ["Cash Dividends Paid", "Common Stock Dividend Paid"], True),
    ("financingCf", ["Financing Cash Flow", "Cash Flow From Continuing Financing Activities"], False),
    ("netCashChange", ["Changes In Cash"], False),
    ("fcf", ["Free Cash Flow"], False),
]


def fetch_sec_directory():
    headers = get_sec_headers()
    directory = {}
    try:
        r = requests.get("https://www.sec.gov/files/company_tickers_exchange.json", headers=headers, timeout=25)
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
        r2 = requests.get("https://www.sec.gov/files/company_tickers.json", headers=headers, timeout=25)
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


def _col_to_period(col, is_quarterly):
    dstr = str(col)[:10]
    dt = datetime.strptime(dstr, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    adj = datetime.fromtimestamp(dt.timestamp() - 10 * 86400, tz=timezone.utc)
    if not is_quarterly:
        return str(adj.year), dstr
    q = (adj.month - 1) // 3 + 1
    return f"{adj.year}-Q{q}", dstr


def _extract_yf_block(inc, bal, cf, is_quarterly):
    stmt_data = {"income": {}, "balance": {}, "cashflow": {}}
    meta = {"income": {}, "balance": {}, "cashflow": {}}
    ends = {}
    tags = {}
    periods = set()

    mapping = [
        ("income", inc, YF_INCOME_MAP),
        ("balance", bal, YF_BALANCE_MAP),
        ("cashflow", cf, YF_CASHFLOW_MAP),
    ]
    for sname, df, items in mapping:
        for mkey, cands, use_abs in items:
            series = {}
            if df is not None and not df.empty:
                for row_name in cands:
                    if row_name in df.index:
                        for col, val in df.loc[row_name].items():
                            v = clean_num(val)
                            if v is not None:
                                pk, dstr = _col_to_period(col, is_quarterly)
                                series[pk] = abs(v) if use_abs else v
                                ends.setdefault(pk, dstr)
                                meta[sname].setdefault(mkey, {})[pk] = "R"
                                periods.add(pk)
                        if series:
                            tags[mkey] = f"Yahoo Finance ({row_name})"
                            break
            stmt_data[sname][mkey] = series

    return stmt_data, meta, ends, tags, sorted(periods)


def fetch_yfinance(symbol, yf_ticker, name, default_currency="USD", source_label="Yahoo Finance"):
    t = yf.Ticker(yf_ticker)
    currency = default_currency
    profile = {}
    try:
        info = t.info or {}
        currency = info.get("financialCurrency") or default_currency
        price_raw = clean_num(info.get("currentPrice") or info.get("regularMarketPrice"))
        if price_raw is not None and info.get("currency") == "ZAc" and currency == "ZAR":
            price_raw = price_raw / 100.0
        sector = info.get("sector") or ""
        industry = info.get("industry") or ""
        profile = {
            "price": price_raw,
            "marketCap": clean_num(info.get("marketCap")),
            "sector": sector,
            "industry": industry,
            "description": info.get("longBusinessSummary") or "",
            "sharesOutstanding": clean_num(info.get("sharesOutstanding")),
        }
    except Exception:
        pass

    sec_low = (profile.get("sector") or "").lower()
    ind_low = (profile.get("industry") or "").lower()
    template = "bank" if ("bank" in ind_low or "capital markets" in ind_low) else ("insurance" if "insurance" in ind_low else ("reit" if "reit" in ind_low or "real estate" in sec_low else "standard"))

    ann_data, ann_meta, ann_ends, ann_tags, ann_periods = _extract_yf_block(
        t.income_stmt, t.balance_sheet, t.cashflow, False
    )
    if not ann_periods:
        return None

    apply_derived_lines(ann_data["income"], ann_data["balance"], ann_data["cashflow"], ann_meta, ann_tags, ann_periods, template)

    q_data, q_meta, q_ends, q_tags, q_periods = _extract_yf_block(
        t.quarterly_income_stmt, t.quarterly_balance_sheet, t.quarterly_cashflow, True
    )
    if q_periods:
        apply_derived_lines(q_data["income"], q_data["balance"], q_data["cashflow"], q_meta, q_tags, q_periods, template)

    out = {
        "symbol": symbol,
        "ticker": yf_ticker.replace(".JO", ""),
        "name": name,
        "source": source_label,
        "currency": currency,
        "unitsNote": f"Actual reported units ({currency})",
        "industryTemplate": template,
        "profile": profile,
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": ann_ends,
        "tags": ann_tags,
        "meta": ann_meta,
        "income": ann_data["income"],
        "balance": ann_data["balance"],
        "cashflow": ann_data["cashflow"],
        "years": ann_periods,
        "quarterly": {
            "periods": q_periods[-12:],
            "periodEnds": q_ends,
            "meta": q_meta,
            "income": q_data["income"],
            "balance": q_data["balance"],
            "cashflow": q_data["cashflow"],
        },
    }
    out["validation"] = validate_statements(out)
    return out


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

    extra_raw = os.environ.get("EXTRA_TICKER", "").strip().upper()
    if extra_raw:
        for extra in [x.strip() for x in extra_raw.split(",") if x.strip()]:
            if extra.endswith(".JO"):
                base = extra[:-3]
                if not any(s[0] == f"JSE:{base}" for s in JSE_STOCKS):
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
                data, code = fetch_us_sec_complete(tick, sec_info.get("name") or name, cik)
                if code == 403:
                    sec_403_streak += 1
                    print(f"SEC 403 on {tick} ({sec_403_streak}/3)")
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
