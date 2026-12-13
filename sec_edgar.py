import math
import os
import time
from datetime import datetime, timezone
import requests


def get_sec_headers():
    ua = os.environ.get("SEC_USER_AGENT", "").strip()
    if not ua:
        ua = "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)"
    return {
        "User-Agent": ua,
        "Accept-Encoding": "gzip, deflate",
        "Accept": "application/json",
    }


INCOME_TAGS = {
    "revenue": ("USD", False, [
        "RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues",
        "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax",
        "SalesRevenueGoodsNet", "SalesRevenueServicesNet",
        "InterestAndDividendIncomeOperating", "RevenuesNetOfInterestExpense",
        "NetInterestIncome", "FinancialServicesRevenue"
    ]),
    "costOfRevenue": ("USD", False, [
        "CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold",
        "CostOfServices", "CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization"
    ]),
    "grossProfit": ("USD", False, ["GrossProfit"]),
    "rd": ("USD", False, [
        "ResearchAndDevelopmentExpense",
        "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"
    ]),
    "sga": ("USD", False, [
        "SellingGeneralAndAdministrativeExpense",
        "GeneralAndAdministrativeExpense", "SellingAndMarketingExpense"
    ]),
    "da": ("USD", False, [
        "DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "Depreciation"
    ]),
    "opEx": ("USD", False, ["OperatingExpenses", "CostsAndExpenses", "NoninterestExpense"]),
    "opInc": ("USD", False, ["OperatingIncomeLoss"]),
    "interestIncome": ("USD", False, [
        "InterestIncomeOperating", "InvestmentIncomeInterest",
        "InterestAndOtherIncome", "InterestIncomeOther"
    ]),
    "interestExpense": ("USD", False, [
        "InterestExpense", "InterestExpenseDebt", "InterestAndDebtExpense"
    ]),
    "pretaxInc": ("USD", False, [
        "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
        "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"
    ]),
    "taxExpense": ("USD", False, ["IncomeTaxExpenseBenefit"]),
    "netInc": ("USD", False, [
        "NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"
    ]),
    "basicEps": ("USD/shares", False, ["EarningsPerShareBasic"]),
    "eps": ("USD/shares", False, ["EarningsPerShareDiluted", "EarningsPerShareBasic"]),
    "basicShares": ("shares", False, [
        "WeightedAverageNumberOfSharesOutstandingBasic", "CommonStockSharesOutstanding"
    ]),
    "dilutedShares": ("shares", False, [
        "WeightedAverageNumberOfDilutedSharesOutstanding",
        "WeightedAverageNumberOfSharesOutstandingBasic"
    ]),
}

BALANCE_TAGS = {
    "cash": ("USD", False, [
        "CashAndCashEquivalentsAtCarryingValue",
        "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "Cash"
    ]),
    "stInvestments": ("USD", False, [
        "ShortTermInvestments", "MarketableSecuritiesCurrent",
        "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
        "AvailableForSaleSecuritiesCurrent", "HeldToMaturitySecuritiesCurrent",
        "OtherShortTermInvestments"
    ]),
    "cashAndStInvCombined": ("USD", False, ["CashCashEquivalentsAndShortTermInvestments"]),
    "receivables": ("USD", False, [
        "AccountsReceivableNetCurrent", "ReceivablesNetCurrent",
        "AccountsNotesAndLoansReceivableNetCurrent"
    ]),
    "inventory": ("USD", False, ["InventoryNet", "InventoryFinishedGoods", "Inventories"]),
    "otherCurrentAssets": ("USD", False, ["OtherAssetsCurrent", "PrepaidExpenseAndOtherAssetsCurrent"]),
    "currentAssets": ("USD", False, ["AssetsCurrent"]),
    "ppe": ("USD", False, [
        "PropertyPlantAndEquipmentNet",
        "PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization"
    ]),
    "goodwill": ("USD", False, ["Goodwill"]),
    "intangibles": ("USD", False, [
        "IntangibleAssetsNetExcludingGoodwill", "FiniteLivedIntangibleAssetsNet",
        "IntangibleAssetsNetIncludingGoodwill"
    ]),
    "otherAssets": ("USD", False, ["OtherAssetsNoncurrent"]),
    "assets": ("USD", False, ["Assets"]),
    "accountsPayable": ("USD", False, [
        "AccountsPayableCurrent", "AccountsPayableAndAccruedLiabilitiesCurrent"
    ]),
    "stDebt": ("USD", False, ["ShortTermBorrowings", "CommercialPaper"]),
    "debtCurrent": ("USD", False, ["DebtCurrent"]),
    "currLtDebt": ("USD", False, [
        "LongTermDebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent"
    ]),
    "currentLiabilities": ("USD", False, ["LiabilitiesCurrent"]),
    "ltDebt": ("USD", False, [
        "LongTermDebtNoncurrent", "LongTermDebt", "LongTermDebtAndCapitalLeaseObligations"
    ]),
    "totalDebtAlt": ("USD", False, ["DebtAndCapitalLeaseObligations"]),
    "otherLiabilities": ("USD", False, [
        "OtherLiabilitiesNoncurrent", "LiabilitiesOtherThanLongtermDebtNoncurrent"
    ]),
    "liabilities": ("USD", False, ["Liabilities"]),
    "retainedEarnings": ("USD", False, ["RetainedEarningsAccumulatedDeficit"]),
    "equity": ("USD", False, [
        "StockholdersEquity",
        "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"
    ]),
    "tempEquity": ("USD", False, [
        "TemporaryEquityCarryingAmountAttributableToParent",
        "RedeemableNoncontrollingInterestEquityCarryingAmount"
    ]),
    "totalLiabilitiesAndEquity": ("USD", False, ["LiabilitiesAndStockholdersEquity"]),
}

CASHFLOW_TAGS = {
    "netIncomeCf": ("USD", False, ["NetIncomeLoss", "ProfitLoss"]),
    "daCf": ("USD", False, [
        "DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "Depreciation"
    ]),
    "sbc": ("USD", False, ["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"]),
    "workingCapital": ("USD", False, [
        "IncreaseDecreaseInOperatingCapital", "IncreaseDecreaseInOperatingAssetsAndLiabilities"
    ]),
    "ocf": ("USD", False, [
        "NetCashProvidedByUsedInOperatingActivities",
        "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"
    ]),
    "capex": ("USD", True, [
        "PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"
    ]),
    "acquisitions": ("USD", True, [
        "PaymentsToAcquireBusinessesNetOfCashAcquired", "PaymentsToAcquireBusinessesGross"
    ]),
    "investPurchases": ("USD", True, [
        "PaymentsToAcquireInvestments", "PaymentsToAcquireAvailableForSaleSecuritiesDebt",
        "PaymentsToAcquireMarketableSecurities"
    ]),
    "investSales": ("USD", True, [
        "ProceedsFromSaleAndMaturityOfMarketableSecurities",
        "ProceedsFromSaleOfAvailableForSaleSecuritiesDebt",
        "ProceedsFromMaturitiesPrepaymentsAndCallsOfAvailableForSaleSecurities",
        "ProceedsFromSaleOfInvestments"
    ]),
    "icf": ("USD", False, [
        "NetCashProvidedByUsedInInvestingActivities",
        "NetCashProvidedByUsedInInvestingActivitiesContinuingOperations"
    ]),
    "debtIssued": ("USD", False, [
        "ProceedsFromIssuanceOfLongTermDebt", "ProceedsFromDebtNetOfIssuanceCosts",
        "ProceedsFromIssuanceOfDebt"
    ]),
    "debtRepaid": ("USD", True, ["RepaymentsOfLongTermDebt", "RepaymentsOfDebt"]),
    "buybacks": ("USD", True, [
        "PaymentsForRepurchaseOfCommonStock", "PaymentsForRepurchaseOfEquity"
    ]),
    "dividends": ("USD", True, [
        "PaymentsOfDividendsCommonStock", "PaymentsOfDividends", "DividendsCommonStockCash"
    ]),
    "financingCf": ("USD", False, [
        "NetCashProvidedByUsedInFinancingActivities",
        "NetCashProvidedByUsedInFinancingActivitiesContinuingOperations"
    ]),
    "netCashChange": ("USD", False, [
        "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect",
        "CashAndCashEquivalentsPeriodIncreaseDecrease"
    ]),
}

NON_ADDITIVE_Q4 = {"basicEps", "eps", "basicShares", "dilutedShares"}


def clean_num(v):
    if v is None:
        return None
    try:
        f = float(v)
        return None if (math.isnan(f) or math.isinf(f)) else f
    except Exception:
        return None


def adj_fiscal_year(date_str):
    dt = datetime.strptime(date_str[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
    return str(datetime.fromtimestamp(dt.timestamp() - 10 * 86400, tz=timezone.utc).year)


def detect_industry_template(sic):
    try:
        s = int(sic)
    except Exception:
        return "standard"
    if 6000 <= s <= 6299:
        return "bank"
    if 6300 <= s <= 6499:
        return "insurance"
    if 6500 <= s <= 6799:
        return "reit"
    return "standard"


def fetch_submissions_meta(cik, headers):
    time.sleep(0.13)
    url = f"https://data.sec.gov/submissions/CIK{cik}.json"
    r = requests.get(url, headers=headers, timeout=30)
    if r.status_code != 200:
        return {}, {}, r.status_code
    sub = r.json()
    cik_num = str(int(cik))
    recent = sub.get("filings", {}).get("recent", {})
    forms = recent.get("form", [])
    accns = recent.get("accessionNumber", [])
    filed_dates = recent.get("filingDate", [])
    report_dates = recent.get("reportDate", [])
    docs = recent.get("primaryDocument", [])

    filing_map = {}
    for i in range(min(len(forms), len(accns))):
        form = str(forms[i] or "").upper()
        if form not in ("10-K", "10-K/A", "10-Q", "10-Q/A", "20-F", "20-F/A", "40-F", "40-F/A"):
            continue
        accn = accns[i]
        doc = docs[i] if i < len(docs) else ""
        accn_clean = accn.replace("-", "")
        doc_url = f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn_clean}/{doc}" if doc else ""
        filing_map[accn] = {
            "form": form,
            "filingDate": filed_dates[i] if i < len(filed_dates) else "",
            "reportDate": report_dates[i] if i < len(report_dates) else "",
            "url": doc_url,
            "isAmendment": form.endswith("/A"),
        }

    meta = {
        "sic": str(sub.get("sic") or ""),
        "sicDescription": str(sub.get("sicDescription") or ""),
        "industryTemplate": detect_industry_template(sub.get("sic")),
        "exchanges": sub.get("exchanges") or [],
        "website": str(sub.get("website") or ""),
        "fiscalYearEnd": str(sub.get("fiscalYearEnd") or ""),
    }
    return meta, filing_map, 200


def _pick_better(prev, val, prio, filed, end, tag, accn, is_amend):
    if prev is None:
        return True
    _, prev_p, prev_filed, _, _, _, prev_amend = prev
    # Prefer newer amendments or newer filings for the exact same period; otherwise higher tag priority
    if is_amend and not prev_amend and filed >= prev_filed:
        return True
    if prio < prev_p:
        return True
    if prio == prev_p and filed > prev_filed:
        return True
    return False


def extract_metric_all_periods(facts, ns, unit, use_abs, tag_list, is_instant):
    ann = {}
    q_inst = {}
    dur_3m = {}
    ytd_6m = {}
    ytd_9m = {}
    dur_12m = {}

    for prio, tag in enumerate(tag_list):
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
            if val is None or not end:
                continue
            if form not in ("10-K", "10-K/A", "10-Q", "10-Q/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                continue
            v = abs(val) if use_abs else val
            filed = str(item.get("filed", ""))
            accn = str(item.get("accn", ""))
            fp = str(item.get("fp", "")).upper()
            is_amend = form.endswith("/A")
            yr = adj_fiscal_year(end)
            tag_full = f"{ns}:{tag}"
            cand = (v, prio, filed, end[:10], tag_full, accn, is_amend)

            if is_instant:
                if form in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                    if not fp or fp == "FY":
                        if _pick_better(ann.get(yr), *cand[1:]):
                            ann[yr] = cand
                        qk = f"{yr}-Q4"
                        if _pick_better(q_inst.get(qk), *cand[1:]):
                            q_inst[qk] = cand
                elif form in ("10-Q", "10-Q/A") and fp in ("Q1", "Q2", "Q3"):
                    qk = f"{yr}-{fp}"
                    if _pick_better(q_inst.get(qk), *cand[1:]):
                        q_inst[qk] = cand
            else:
                start = item.get("start")
                if not start:
                    continue
                days = (datetime.strptime(end[:10], "%Y-%m-%d") - datetime.strptime(start[:10], "%Y-%m-%d")).days
                if 300 <= days <= 400 and form in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                    if _pick_better(ann.get(yr), *cand[1:]):
                        ann[yr] = cand
                    if _pick_better(dur_12m.get(yr), *cand[1:]):
                        dur_12m[yr] = cand
                elif 70 <= days <= 110 and fp in ("Q1", "Q2", "Q3", "Q4"):
                    qk = f"{yr}-{fp}"
                    if _pick_better(dur_3m.get(qk), *cand[1:]):
                        dur_3m[qk] = cand
                elif 160 <= days <= 200 and fp == "Q2":
                    if _pick_better(ytd_6m.get(yr), *cand[1:]):
                        ytd_6m[yr] = cand
                elif 250 <= days <= 295 and fp == "Q3":
                    if _pick_better(ytd_9m.get(yr), *cand[1:]):
                        ytd_9m[yr] = cand

    return ann, q_inst, dur_3m, ytd_6m, ytd_9m, dur_12m


def resolve_quarterly_duration(mkey, q_inst, dur_3m, ytd_6m, ytd_9m, dur_12m):
    q_out = {}
    q_meta = {}
    q_tags = {}
    q_ends = {}
    q_accns = {}

    for qk, d in dur_3m.items():
        q_out[qk] = d[0]
        q_meta[qk] = "R"
        q_tags[qk] = d[4]
        q_ends[qk] = d[3]
        q_accns[qk] = d[5]

    all_yrs = sorted(set(ytd_6m.keys()) | set(ytd_9m.keys()) | set(dur_12m.keys()) | {k[:4] for k in dur_3m.keys()})
    for yr in all_yrs:
        q1_k, q2_k, q3_k, q4_k = f"{yr}-Q1", f"{yr}-Q2", f"{yr}-Q3", f"{yr}-Q4"
        if q2_k not in q_out and yr in ytd_6m and q1_k in q_out:
            q_out[q2_k] = ytd_6m[yr][0] - q_out[q1_k]
            q_meta[q2_k] = "C"
            q_tags[q2_k] = f"Calculated: 6M YTD ({ytd_6m[yr][4]}) - Q1"
            q_ends[q2_k] = ytd_6m[yr][3]
            q_accns[q2_k] = ytd_6m[yr][5]
        if q3_k not in q_out and yr in ytd_9m and yr in ytd_6m:
            q_out[q3_k] = ytd_9m[yr][0] - ytd_6m[yr][0]
            q_meta[q3_k] = "C"
            q_tags[q3_k] = f"Calculated: 9M YTD ({ytd_9m[yr][4]}) - 6M YTD"
            q_ends[q3_k] = ytd_9m[yr][3]
            q_accns[q3_k] = ytd_9m[yr][5]
        if mkey not in NON_ADDITIVE_Q4 and q4_k not in q_out and yr in dur_12m and yr in ytd_9m:
            q_out[q4_k] = dur_12m[yr][0] - ytd_9m[yr][0]
            q_meta[q4_k] = "C"
            q_tags[q4_k] = f"Calculated: FY ({dur_12m[yr][4]}) - 9M YTD"
            q_ends[q4_k] = dur_12m[yr][3]
            q_accns[q4_k] = dur_12m[yr][5]

    return q_out, q_meta, q_tags, q_ends, q_accns


def apply_derived_lines(inc, bal, cf, meta, tags, periods, template):
    def set_calc(stmt_dict, stmt_name, key, yr, val, formula):
        if stmt_dict.setdefault(key, {}).get(yr) is None and val is not None:
            stmt_dict[key][yr] = val
            meta[stmt_name].setdefault(key, {})[yr] = "C"
            tags.setdefault(key, formula)

    for y in periods:
        # Income Statement derived subtotals
        rev = inc.get("revenue", {}).get(y)
        cor = inc.get("costOfRevenue", {}).get(y)
        if template not in ("bank", "insurance") and rev is not None and cor is not None:
            set_calc(inc, "income", "grossProfit", y, rev - cor, "Calculated: Revenue - Cost of Revenue")

        gp = inc.get("grossProfit", {}).get(y)
        op_inc = inc.get("opInc", {}).get(y)
        if gp is not None and op_inc is not None and template not in ("bank", "insurance"):
            set_calc(inc, "income", "opEx", y, gp - op_inc, "Calculated: Gross Profit - Operating Income")
        else:
            rd = inc.get("rd", {}).get(y)
            sga = inc.get("sga", {}).get(y)
            if rd is not None or sga is not None:
                set_calc(inc, "income", "opEx", y, (rd or 0.0) + (sga or 0.0), "Calculated: R&D + SG&A")

        op_ex = inc.get("opEx", {}).get(y)
        if gp is not None and op_ex is not None:
            set_calc(inc, "income", "opInc", y, gp - op_ex, "Calculated: Gross Profit - Operating Expenses")

        net_i = inc.get("netInc", {}).get(y)
        tax = inc.get("taxExpense", {}).get(y)
        if net_i is not None and tax is not None:
            set_calc(inc, "income", "pretaxInc", y, net_i + tax, "Calculated: Net Income + Income Tax Expense")

        # Derived Q4/period Diluted EPS if missing
        dsh = inc.get("dilutedShares", {}).get(y)
        if net_i is not None and dsh and dsh > 0:
            set_calc(inc, "income", "eps", y, net_i / dsh, "Calculated: Net Income / Diluted Shares")

        # Balance Sheet derived lines
        c = bal.get("cash", {}).get(y)
        sti = bal.get("stInvestments", {}).get(y)
        comb = bal.get("cashAndStInv", {}).get(y)
        if c is not None and sti is not None:
            set_calc(bal, "balance", "cashAndStInv", y, c + sti, "Calculated: Cash + Short-Term Investments")
        elif c is not None and comb is None:
            set_calc(bal, "balance", "cashAndStInv", y, c, "Calculated: Cash & Cash Equivalents")

        ca = bal.get("currentAssets", {}).get(y)
        if ca is not None:
            known_ca = (bal.get("cashAndStInv", {}).get(y) or 0.0) + (bal.get("receivables", {}).get(y) or 0.0) + (bal.get("inventory", {}).get(y) or 0.0)
            if known_ca > 0:
                set_calc(bal, "balance", "otherCurrentAssets", y, max(0.0, ca - known_ca), "Calculated: Current Assets - Cash/ST Inv - AR - Inventory")

        lt_d = bal.get("ltDebt", {}).get(y)
        dc = bal.get("debtCurrent", {}).get(y)
        st_d = bal.get("stDebt", {}).get(y)
        clt_d = bal.get("currLtDebt", {}).get(y)
        short_part = dc if dc is not None else ((st_d or 0.0) + (clt_d or 0.0) if (st_d is not None or clt_d is not None) else None)
        if short_part is not None:
            set_calc(bal, "balance", "stDebt", y, short_part, "Reported/Combined Short-Term & Current LT Debt")
        if lt_d is not None or short_part is not None:
            set_calc(bal, "balance", "debt", y, (lt_d or 0.0) + (short_part or 0.0), "Calculated: Long-Term Debt + Current/ST Debt")

        assets = bal.get("assets", {}).get(y)
        eq = bal.get("equity", {}).get(y)
        temp_eq = bal.get("tempEquity", {}).get(y) or 0.0
        if assets is not None and eq is not None and temp_eq == 0.0:
            set_calc(bal, "balance", "liabilities", y, assets - eq, "Calculated: Total Assets - Shareholders' Equity")

        liab = bal.get("liabilities", {}).get(y)
        if liab is not None and eq is not None:
            set_calc(bal, "balance", "totalLiabilitiesAndEquity", y, liab + eq + temp_eq, "Calculated: Total Liabilities + Equity")

        # Cash Flow derived lines
        ocf = cf.get("ocf", {}).get(y)
        capex = cf.get("capex", {}).get(y)
        if ocf is not None and capex is not None:
            set_calc(cf, "cashflow", "fcf", y, ocf - capex, "Calculated: Operating Cash Flow - CapEx")

        icf = cf.get("icf", {}).get(y)
        fin = cf.get("financingCf", {}).get(y)
        if ocf is not None and icf is not None and fin is not None:
            set_calc(cf, "cashflow", "netCashChange", y, ocf + icf + fin, "Calculated: OCF + Investing CF + Financing CF")


def validate_statements(out):
    checks = []
    template = out.get("industryTemplate", "standard")
    yrs = out.get("years", [])[-5:]
    inc, bal, cf = out.get("income", {}), out.get("balance", {}), out.get("cashflow", {})

    for y in yrs:
        a = bal.get("assets", {}).get(y)
        l = bal.get("liabilities", {}).get(y)
        e = bal.get("equity", {}).get(y)
        te = bal.get("tempEquity", {}).get(y) or 0.0
        if a is not None and l is not None and e is not None:
            diff = abs(a - (l + e + te))
            tol = max(1e6, 0.015 * abs(a))
            checks.append({
                "period": f"FY {y}", "rule": "Balance Sheet Equation",
                "status": "pass" if diff <= tol else "warning",
                "detail": "Assets = Liabilities + Equity" if diff <= tol else f"Difference of {diff:,.0f} (may reflect minority/redeemable equity)"
            })

        ocf = cf.get("ocf", {}).get(y)
        icf = cf.get("icf", {}).get(y)
        fin = cf.get("financingCf", {}).get(y)
        ncc = cf.get("netCashChange", {}).get(y)
        if ocf is not None and icf is not None and fin is not None and ncc is not None:
            diff = abs(ncc - (ocf + icf + fin))
            tol = max(2e6, 0.05 * max(abs(ocf), abs(ncc), 1.0))
            checks.append({
                "period": f"FY {y}", "rule": "Cash Flow Reconciliation",
                "status": "pass" if diff <= tol else "warning",
                "detail": "OCF + ICF + FinCF matches Net Change in Cash" if diff <= tol else f"Diff {diff:,.0f} (FX rate effect on cash or omitted line)"
            })

        rev = inc.get("revenue", {}).get(y)
        cor = inc.get("costOfRevenue", {}).get(y)
        gp = inc.get("grossProfit", {}).get(y)
        if template not in ("bank", "insurance") and rev is not None and cor is not None and gp is not None:
            diff = abs(gp - (rev - cor))
            tol = max(1e6, 0.01 * abs(rev))
            checks.append({
                "period": f"FY {y}", "rule": "Gross Profit Consistency",
                "status": "pass" if diff <= tol else "warning",
                "detail": "Gross Profit = Revenue - Cost of Revenue" if diff <= tol else f"Diff {diff:,.0f}"
            })

        net_i = inc.get("netInc", {}).get(y)
        dsh = inc.get("dilutedShares", {}).get(y)
        eps = inc.get("eps", {}).get(y)
        if net_i is not None and dsh and dsh > 0 and eps is not None:
            implied = net_i / dsh
            diff = abs(eps - implied)
            tol = max(0.10, 0.15 * abs(eps))
            checks.append({
                "period": f"FY {y}", "rule": "EPS Consistency",
                "status": "pass" if diff <= tol else "warning",
                "detail": "Reported EPS aligns with Net Income / Diluted Shares" if diff <= tol else f"Reported {eps:.2f} vs implied {implied:.2f}"
            })

    warnings = sum(1 for c in checks if c["status"] != "pass")
    return {
        "status": "pass" if warnings == 0 else "warning",
        "totalChecks": len(checks),
        "warnings": warnings,
        "checks": checks[-16:],
    }


def fetch_us_sec_complete(tick, name, cik):
    headers = get_sec_headers()
    sub_meta, filing_map, sub_code = fetch_submissions_meta(cik, headers)
    if sub_code == 403:
        return None, 403

    time.sleep(0.13)
    url = f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json"
    r = requests.get(url, headers=headers, timeout=35)
    if r.status_code != 200:
        return None, r.status_code

    all_facts = r.json().get("facts", {})
    ns = "us-gaap" if all_facts.get("us-gaap") else ("ifrs-full" if all_facts.get("ifrs-full") else None)
    if not ns:
        return None, 200
    facts = all_facts[ns]
    template = sub_meta.get("industryTemplate", "standard")

    out = {
        "symbol": f"US:{tick}",
        "ticker": tick,
        "name": name,
        "source": "SEC EDGAR (10-K / 10-Q XBRL)",
        "cik": cik,
        "currency": "USD",
        "unitsNote": "Actual reported units (USD; EPS in USD/share; Shares in count)",
        "sic": sub_meta.get("sic", ""),
        "sicDescription": sub_meta.get("sicDescription", ""),
        "industryTemplate": template,
        "profile": {
            "sector": sub_meta.get("sicDescription", ""),
            "industry": sub_meta.get("sicDescription", ""),
            "website": sub_meta.get("website", ""),
        },
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": {},
        "filings": {},
        "tags": {},
        "meta": {"income": {}, "balance": {}, "cashflow": {}},
        "income": {},
        "balance": {},
        "cashflow": {},
        "quarterly": {
            "periods": [],
            "periodEnds": {},
            "filings": {},
            "meta": {"income": {}, "balance": {}, "cashflow": {}},
            "income": {},
            "balance": {},
            "cashflow": {},
        },
    }

    ann_years = set()
    q_periods = set()

    def process_group(stmt_name, tag_dict, is_instant):
        raw_q = {}
        for mkey, (unit, use_abs, tag_list) in tag_dict.items():
            ann, q_inst, d3, y6, y9, d12 = extract_metric_all_periods(facts, ns, unit, use_abs, tag_list, is_instant)
            # Annual
            s_ann = {}
            for y, cand in ann.items():
                s_ann[y] = cand[0]
                out["meta"][stmt_name].setdefault(mkey, {})[y] = "R"
                out["periodEnds"].setdefault(y, cand[3])
                out["tags"][mkey] = cand[4]
                if cand[5] in filing_map and y not in out["filings"]:
                    out["filings"][y] = filing_map[cand[5]]
                ann_years.add(y)
            out[stmt_name][mkey] = s_ann

            # Quarterly
            if is_instant:
                s_q = {}
                for qk, cand in q_inst.items():
                    s_q[qk] = cand[0]
                    out["quarterly"]["meta"][stmt_name].setdefault(mkey, {})[qk] = "R"
                    out["quarterly"]["periodEnds"].setdefault(qk, cand[3])
                    if cand[5] in filing_map and qk not in out["quarterly"]["filings"]:
                        out["quarterly"]["filings"][qk] = filing_map[cand[5]]
                    q_periods.add(qk)
                raw_q[mkey] = s_q
            else:
                s_q, qm, qt, qe, qa = resolve_quarterly_duration(mkey, q_inst, d3, y6, y9, d12)
                raw_q[mkey] = s_q
                for qk in s_q:
                    out["quarterly"]["meta"][stmt_name].setdefault(mkey, {})[qk] = qm[qk]
                    out["quarterly"]["periodEnds"].setdefault(qk, qe[qk])
                    if qa.get(qk) in filing_map and qk not in out["quarterly"]["filings"]:
                        out["quarterly"]["filings"][qk] = filing_map[qa[qk]]
                    q_periods.add(qk)
        return raw_q

    q_inc = process_group("income", INCOME_TAGS, False)
    q_bal = process_group("balance", BALANCE_TAGS, True)
    q_cf = process_group("cashflow", CASHFLOW_TAGS, False)

    out["quarterly"]["income"] = q_inc
    out["quarterly"]["balance"] = q_bal
    out["quarterly"]["cashflow"] = q_cf

    # Combine investment purchases & sales into net investPurchasesSales
    for tgt, meta_tgt, pset in (
        (out["cashflow"], out["meta"]["cashflow"], ann_years),
        (out["quarterly"]["cashflow"], out["quarterly"]["meta"]["cashflow"], q_periods),
    ):
        pur = tgt.pop("investPurchases", {})
        sal = tgt.pop("investSales", {})
        net_inv = {}
        for p in pset:
            if p in pur or p in sal:
                net_inv[p] = (sal.get(p) or 0.0) - (pur.get(p) or 0.0)
                meta_tgt.setdefault("investPurchasesSales", {})[p] = "C"
        tgt["investPurchasesSales"] = net_inv

    # Handle totalDebtAlt fallback before derived lines
    for b_tgt, m_tgt, pset in (
        (out["balance"], out["meta"]["balance"], ann_years),
        (out["quarterly"]["balance"], out["quarterly"]["meta"]["balance"], q_periods),
    ):
        alt = b_tgt.pop("totalDebtAlt", {})
        b_tgt["debt"] = {}
        for p in pset:
            if p in alt:
                b_tgt["debt"][p] = alt[p]
                m_tgt.setdefault("debt", {})[p] = "R"

    sorted_ann = sorted(ann_years)[-20:]
    sorted_q = sorted(q_periods)[-12:]
    out["years"] = sorted_ann
    out["quarterly"]["periods"] = sorted_q

    apply_derived_lines(out["income"], out["balance"], out["cashflow"], out["meta"], out["tags"], sorted_ann, template)
    apply_derived_lines(
        out["quarterly"]["income"], out["quarterly"]["balance"], out["quarterly"]["cashflow"],
        out["quarterly"]["meta"], out["tags"], sorted_q, template
    )

    out["validation"] = validate_statements(out)
    return (out if out["years"] else None), 200
