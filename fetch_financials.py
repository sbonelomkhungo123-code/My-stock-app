import csv
import io
import json
import os
import time
from datetime import datetime, timezone
import requests
import yfinance as yf

from sec_edgar import (
    get_sec_headers,
    clean_num,
    apply_derived_lines,
    validate_statements,
    fetch_us_sec_complete,
    SCOPE_DEFAULTS,
)
from sec_13f import build_13f_database

OUT_DIR = "data"
os.makedirs(OUT_DIR, exist_ok=True)

EXTRA_US_TICKERS = [
    "PLTR", "NFLX", "AMD", "AVGO", "ADBE", "CRM", "INTC", "QCOM", "MU", "ARM",
    "SHOP", "SNOW", "CRWD", "DDOG", "NET", "MDB", "ZS", "PANW", "FTNT", "MRVL",
    "ASML", "TSM", "BABA", "PDD", "JD", "MELI", "NU", "SE", "GRAB", "SPOT",
    "UBER", "ABNB", "COIN", "HOOD", "SOFI", "AFRM", "PYPL", "RIVN", "LCID",
    "RKLB", "ASTS", "MSTR", "GME", "RDDT", "DKNG", "ROKU", "SNAP", "PINS", "ZM",
    "LLY", "NVO", "MRNA", "ISRG", "BRK-B", "JPM", "BAC", "WFC", "C", "GS", "MS", "V", "MA"
]

YF_INCOME_MAP = [
    ("revenue", ["Total Revenue", "Operating Revenue"], False),
    ("costOfRevenue", ["Cost Of Revenue", "Reconciled Cost Of Revenue"], False),
    ("grossProfit", ["Gross Profit"], False),
    ("rd", ["Research And Development"], False),
    ("sga", ["Selling General And Administration"], False),
    ("da", ["Reconciled Depreciation", "Depreciation And Amortization In Income Statement"], False),
    ("opEx", ["Operating Expense", "Non Interest Expense"], False),
    ("opInc", ["Operating Income", "EBIT"], False),
    ("interestIncome", ["Interest Income", "Interest Income Non Operating"], False),
    ("interestExpense", ["Interest Expense", "Interest Expense Non Operating"], False),
    ("netInterestIncome", ["Net Interest Income"], False),
    ("nonInterestIncome", ["Non Interest Income"], False),
    ("creditProvision", ["Credit Losses Provision", "Provision For Credit Losses"], False),
    ("nonInterestExpense", ["Non Interest Expense"], False),
    ("premiumsEarned", ["Total Premiums Earned"], False),
    ("policyholderBenefits", ["Net Policyholder Benefits And Claims"], False),
    ("pretaxInc", ["Pretax Income"], False),
    ("taxExpense", ["Tax Provision"], False),
    ("consolidatedNetInc", ["Net Income Including Noncontrolling Interests"], False),
    ("nciNetInc", ["Minority Interests"], False),
    ("netInc", ["Net Income", "Net Income Common Stockholders"], False),
    ("basicEps", ["Basic EPS"], False),
    ("eps", ["Diluted EPS", "Basic EPS"], False),
    ("basicShares", ["Basic Average Shares"], False),
    ("dilutedShares", ["Diluted Average Shares"], False),
    ("ebitda", ["EBITDA", "Normalized EBITDA"], False),
    ("totalOpEx", ["Total Expenses"], False),
]

YF_BALANCE_MAP = [
    ("cash", ["Cash And Cash Equivalents", "Cash Cash Equivalents And Federal Funds Sold"], False),
    ("stInvestments", ["Other Short Term Investments"], False),
    ("cashAndStInv", ["Cash Cash Equivalents And Short Term Investments"], False),
    ("totalInvestments", ["Investments And Advances", "Available For Sale Securities"], False),
    ("netLoans", ["Net Loan"], False),
    ("deposits", ["Total Deposits"], False),
    ("receivables", ["Accounts Receivable", "Receivables"], False),
    ("inventory", ["Inventory"], False),
    ("currentAssets", ["Current Assets"], False),
    ("ppe", ["Net PPE"], False),
    ("goodwill", ["Goodwill"], False),
    ("intangibles", ["Other Intangible Assets", "Goodwill And Other Intangible Assets"], False),
    ("assets", ["Total Assets"], False),
    ("stDebt", ["Current Debt", "Current Debt And Capital Lease Obligation"], False),
    ("currentLiabilities", ["Current Liabilities"], False),
    ("ltDebt", ["Long Term Debt", "Long Term Debt And Capital Lease Obligation"], False),
    ("liabilities", ["Total Liabilities Net Minority Interest", "Total Liabilities"], False),
    ("equity", ["Stockholders Equity", "Common Stock Equity"], False),
    ("nciEquity", ["Minority Interest"], False),
    ("totalEquity", ["Total Equity Gross Minority Interest"], False),
    ("debt", ["Total Debt"], False),
]

YF_CASHFLOW_MAP = [
    ("netIncomeCf", ["Net Income From Continuing Operations"], False),
    ("daCf", ["Depreciation And Amortization", "Depreciation Amortization Depletion"], False),
    ("sbc", ["Stock Based Compensation"], False),
    ("ocf", ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"], False),
    ("capex", ["Capital Expenditure"], True),
    ("acquisitions", ["Net Business Purchase And Sale", "Purchase Of Business"], True),
    ("icf", ["Investing Cash Flow", "Cash Flow From Continuing Investing Activities"], False),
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
            idx_cik, idx_name, idx_tick, idx_exch = fields.index("cik"), fields.index("name"), fields.index("ticker"), fields.index("exchange")
            for row in raw.get("data", []):
                tick = str(row[idx_tick] or "").strip().upper()
                if not tick:
                    continue
                exch_raw = str(row[idx_exch] or "").strip().upper()
                exch = "NASDAQ" if "NASDAQ" in exch_raw else ("NYSE" if exch_raw == "NYSE" else ("AMEX" if "NYSE" in exch_raw else (exch_raw or "US")))
                directory[tick] = {"cik": str(row[idx_cik]).zfill(10), "name": str(row[idx_name] or tick).strip(), "ticker": tick, "exchange": exch}
            return directory
    except Exception as e:
        print("company_tickers_exchange err:", e)
    try:
        r2 = requests.get("https://www.sec.gov/files/company_tickers.json", headers=headers, timeout=25)
        if r2.status_code == 200:
            for item in r2.json().values():
                tick = str(item.get("ticker") or "").strip().upper()
                if tick:
                    directory[tick] = {"cik": str(item["cik_str"]).zfill(10), "name": str(item.get("title") or tick).strip(), "ticker": tick, "exchange": "US"}
    except Exception as e:
        print("company_tickers err:", e)
    return directory


def fetch_sp500_tickers():
    try:
        r = requests.get("https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv", timeout=25)
        r.raise_for_status()
        out = []
        for row in csv.DictReader(io.StringIO(r.text)):
            sym = (row.get("Symbol") or "").strip().upper().replace(".", "-")
            sec = (row.get("Security") or sym).strip()
            cik_raw = (row.get("CIK") or "").strip()
            if sym:
                out.append((sym, sec, cik_raw.zfill(10) if cik_raw.isdigit() else None))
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
    return f"{adj.year}-Q{(adj.month - 1) // 3 + 1}", dstr


def _extract_yf_block(inc, bal, cf, is_quarterly, currency="USD"):
    stmt_data = {"income": {}, "balance": {}, "cashflow": {}}
    meta = {"income": {}, "balance": {}, "cashflow": {}}
    cell_meta = {"income": {}, "balance": {}, "cashflow": {}}
    ends, tags, periods = {}, {}, set()

    for sname, df, items in (("income", inc, YF_INCOME_MAP), ("balance", bal, YF_BALANCE_MAP), ("cashflow", cf, YF_CASHFLOW_MAP)):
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
                                cell_meta[sname].setdefault(mkey, {})[pk] = {
                                    "s": "R", "t": f"Yahoo Finance: {row_name}", "l": row_name,
                                    "scope": SCOPE_DEFAULTS.get(mkey, "standard"), "v": "unverified", "u": currency, "src": "Yahoo Finance",
                                }
                                periods.add(pk)
                        if series:
                            tags[mkey] = f"Yahoo Finance ({row_name})"
                            break
            stmt_data[sname][mkey] = series
    return stmt_data, meta, cell_meta, ends, tags, sorted(periods)


def fetch_yf_statements(tick, name, template="standard"):
    time.sleep(0.18)
    t = yf.Ticker(tick)
    ann_data, ann_meta, ann_cm, ann_ends, ann_tags, ann_periods = _extract_yf_block(t.income_stmt, t.balance_sheet, t.cashflow, False, "USD")
    q_data, q_meta, q_cm, q_ends, q_tags, q_periods = _extract_yf_block(t.quarterly_income_stmt, t.quarterly_balance_sheet, t.quarterly_cashflow, True, "USD")
    if not ann_periods and not q_periods:
        return None
    return {
        "symbol": f"US:{tick}", "ticker": tick, "name": name, "source": "Yahoo Finance (yfinance)",
        "currency": "USD", "unitsNote": "Actual reported units (USD)", "industryTemplate": template,
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": ann_ends, "tags": ann_tags, "meta": ann_meta, "cellMeta": ann_cm,
        "income": ann_data["income"], "balance": ann_data["balance"], "cashflow": ann_data["cashflow"],
        "years": ann_periods,
        "quarterly": {"periods": q_periods[-20:], "periodEnds": q_ends, "meta": q_meta, "cellMeta": q_cm, "income": q_data["income"], "balance": q_data["balance"], "cashflow": q_data["cashflow"]},
    }


def merge_yf_primary_with_sec(yf_out, sec_out):
    if not yf_out and not sec_out:
        return None
    if not yf_out:
        return sec_out
    if not sec_out:
        tmpl = yf_out.get("industryTemplate", "standard")
        apply_derived_lines(yf_out["income"], yf_out["balance"], yf_out["cashflow"], yf_out["meta"], yf_out["cellMeta"], yf_out["tags"], yf_out["years"], tmpl)
        if yf_out["quarterly"]["periods"]:
            apply_derived_lines(yf_out["quarterly"]["income"], yf_out["quarterly"]["balance"], yf_out["quarterly"]["cashflow"], yf_out["quarterly"]["meta"], yf_out["quarterly"]["cellMeta"], yf_out["tags"], yf_out["quarterly"]["periods"], tmpl)
        yf_out["validation"] = validate_statements(yf_out)
        return yf_out

    template = sec_out.get("industryTemplate") or yf_out.get("industryTemplate") or "standard"
    out = dict(sec_out)
    out["source"] = "Yahoo Finance (Primary) + SEC EDGAR (Backfill & Verification)"

    def merge_block(yf_blk, sec_blk, p_list_key):
        merged_periods = sorted(set(yf_blk.get(p_list_key, [])) | set(sec_blk.get(p_list_key, [])))
        limit = 20
        merged_periods = merged_periods[-limit:]
        sec_blk[p_list_key] = merged_periods
        for k, v in yf_blk.get("periodEnds", {}).items():
            sec_blk.setdefault("periodEnds", {}).setdefault(k, v)
        for sname in ("income", "balance", "cashflow"):
            all_keys = set(sec_blk.get(sname, {}).keys()) | set(yf_blk.get(sname, {}).keys())
            for mk in all_keys:
                y_ser = yf_blk.get(sname, {}).get(mk, {})
                s_ser = sec_blk.get(sname, {}).setdefault(mk, {})
                y_cm = yf_blk.get("cellMeta", {}).get(sname, {}).get(mk, {})
                s_cm = sec_blk.get("cellMeta", {}).setdefault(sname, {}).setdefault(mk, {})
                y_m = yf_blk.get("meta", {}).get(sname, {}).get(mk, {})
                s_m = sec_blk.get("meta", {}).setdefault(sname, {}).setdefault(mk, {})
                for p, val in y_ser.items():
                    if val is None:
                        continue
                    sec_val = s_ser.get(p)
                    sec_cell = s_cm.get(p, {})
                    # Keep SEC R-file verified metadata/links if SEC matches Yahoo Finance within 2%
                    if sec_val is not None and sec_cell.get("v") == "verified" and abs(val - sec_val) <= max(1e6, 0.02 * max(abs(val), 1.0)):
                        s_ser[p] = val
                        s_m[p] = y_m.get(p, "R")
                        s_cm[p] = {**sec_cell, "src": "Yahoo Finance + SEC Verified"}
                    elif p not in s_ser or s_ser[p] is None or p in yf_blk.get(p_list_key, []):
                        s_ser[p] = val
                        s_m[p] = y_m.get(p, "R")
                        yc = dict(y_cm.get(p, {}))
                        if sec_cell.get("rUrl"):
                            yc["rUrl"] = sec_cell["rUrl"]; yc["rFile"] = sec_cell.get("rFile", "")
                        s_cm[p] = yc

    merge_block(yf_out, out, "years")
    merge_block(yf_out["quarterly"], out["quarterly"], "periods")
    apply_derived_lines(out["income"], out["balance"], out["cashflow"], out["meta"], out["cellMeta"], out["tags"], out["years"], template)
    apply_derived_lines(out["quarterly"]["income"], out["quarterly"]["balance"], out["quarterly"]["cashflow"], out["quarterly"]["meta"], out["quarterly"]["cellMeta"], out["tags"], out["quarterly"]["periods"], template)
    out["validation"] = validate_statements(out)
    return out


def save_json(filename, payload):
    with open(os.path.join(OUT_DIR, filename), "w", encoding="utf-8") as f:
        json.dump(payload, f, allow_nan=False, separators=(",", ":"))


def main():
    directory = fetch_sec_directory()
    if os.environ.get("ONLY_13F", "").strip() == "1":
        build_13f_database(directory, OUT_DIR)
        return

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
            t_clean = extra.replace(".", "-")
            info = directory.get(t_clean, {})
            targets[t_clean] = (info.get("name", t_clean), info.get("cik"))

    preloaded_us, sec_403_streak, sec_enabled, yf_enabled = set(), 0, True, True
    for tick, (name, sp_cik) in targets.items():
        try:
            sec_info = directory.get(tick, {})
            cik = sec_info.get("cik") or sp_cik
            yf_data, sec_data = None, None
            if yf_enabled:
                try:
                    yf_data = fetch_yf_statements(tick, sec_info.get("name") or name, "insurance" if tick in ("BRK-B", "BRK-A") else "standard")
                except Exception as ye:
                    if "Too Many Requests" in str(ye) or "429" in str(ye):
                        print("Yahoo Finance rate limit hit, using SEC EDGAR for remaining tickers.")
                        yf_enabled = False
            if sec_enabled and cik:
                sec_data, code = fetch_us_sec_complete(tick, sec_info.get("name") or name, cik)
                if code == 403:
                    sec_403_streak += 1
                    if sec_403_streak >= 3:
                        sec_enabled = False
                else:
                    sec_403_streak = 0
            merged = merge_yf_primary_with_sec(yf_data, sec_data)
            if merged:
                save_json(f"US_{tick}.json", merged)
                preloaded_us.add(tick)
        except Exception as e:
            print("ERR US:", tick, e)

    dir_rows = [[tick, info["name"], info["exchange"], 1 if tick in preloaded_us else 0] for tick, info in directory.items()]
    dir_rows.sort(key=lambda r: (-r[3], r[0]))
    save_json("us_directory.json", dir_rows)
    build_13f_database(directory, OUT_DIR)
    print(f"Done: {len(preloaded_us)} US preloaded, {len(dir_rows)} US searchable.")


if __name__ == "__main__":
    main()
