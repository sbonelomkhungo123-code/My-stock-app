import math
import os
import time
from datetime import datetime, timezone
import requests

from sec_filing_verifier import verify_filings_against_r


def get_sec_headers():
    ua = os.environ.get("SEC_USER_AGENT", "").strip()
    if not ua:
        ua = "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)"
    return {"User-Agent": ua, "Accept-Encoding": "gzip, deflate", "Accept": "application/json"}


INCOME_TAGS = {
    "revenue": ("USD", False, ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax", "SalesRevenueGoodsNet", "SalesRevenueServicesNet", "InterestAndDividendIncomeOperating", "RevenuesNetOfInterestExpense", "NetInterestIncome", "FinancialServicesRevenue"]),
    "costOfRevenue": ("USD", False, ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold", "CostOfServices", "CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization"]),
    "grossProfit": ("USD", False, ["GrossProfit"]),
    "rd": ("USD", False, ["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"]),
    "sga": ("USD", False, ["SellingGeneralAndAdministrativeExpense", "GeneralAndAdministrativeExpense", "SellingAndMarketingExpense"]),
    "da": ("USD", False, ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "Depreciation"]),
    "opEx": ("USD", False, ["OperatingExpenses", "CostsAndExpenses", "NoninterestExpense"]),
    "opInc": ("USD", False, ["OperatingIncomeLoss"]),
    "interestIncome": ("USD", False, ["InterestIncomeOperating", "InvestmentIncomeInterest", "InterestAndOtherIncome", "InterestIncomeOther"]),
    "interestExpense": ("USD", False, ["InterestExpense", "InterestExpenseDebt", "InterestAndDebtExpense"]),
    "pretaxInc": ("USD", False, ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"]),
    "taxExpense": ("USD", False, ["IncomeTaxExpenseBenefit"]),
    "consolidatedNetInc": ("USD", False, ["ProfitLoss"]),
    "nciNetInc": ("USD", False, ["NetIncomeLossAttributableToNoncontrollingInterest", "NetIncomeLossAttributableToNonredeemableNoncontrollingInterest"]),
    "netInc": ("USD", False, ["NetIncomeLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"]),
    "basicEps": ("USD/shares", False, ["EarningsPerShareBasic"]),
    "eps": ("USD/shares", False, ["EarningsPerShareDiluted", "EarningsPerShareBasic"]),
    "basicShares": ("shares", False, ["WeightedAverageNumberOfSharesOutstandingBasic", "CommonStockSharesOutstanding"]),
    "dilutedShares": ("shares", False, ["WeightedAverageNumberOfDilutedSharesOutstanding", "WeightedAverageNumberOfSharesOutstandingBasic"]),
}

BALANCE_TAGS = {
    "cash": ("USD", False, ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "Cash"]),
    "stInvestments": ("USD", False, ["ShortTermInvestments", "MarketableSecuritiesCurrent", "AvailableForSaleSecuritiesDebtSecuritiesCurrent", "AvailableForSaleSecuritiesCurrent", "HeldToMaturitySecuritiesCurrent", "OtherShortTermInvestments"]),
    "cashAndStInvCombined": ("USD", False, ["CashCashEquivalentsAndShortTermInvestments"]),
    "receivables": ("USD", False, ["AccountsReceivableNetCurrent", "ReceivablesNetCurrent", "AccountsNotesAndLoansReceivableNetCurrent"]),
    "inventory": ("USD", False, ["InventoryNet", "InventoryFinishedGoods", "Inventories"]),
    "otherCurrentAssets": ("USD", False, ["OtherAssetsCurrent", "PrepaidExpenseAndOtherAssetsCurrent"]),
    "currentAssets": ("USD", False, ["AssetsCurrent"]),
    "ppe": ("USD", False, ["PropertyPlantAndEquipmentNet", "PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization"]),
    "goodwill": ("USD", False, ["Goodwill"]),
    "intangibles": ("USD", False, ["IntangibleAssetsNetExcludingGoodwill", "FiniteLivedIntangibleAssetsNet", "IntangibleAssetsNetIncludingGoodwill"]),
    "otherAssets": ("USD", False, ["OtherAssetsNoncurrent"]),
    "assets": ("USD", False, ["Assets"]),
    "accountsPayable": ("USD", False, ["AccountsPayableCurrent", "AccountsPayableAndAccruedLiabilitiesCurrent"]),
    "stDebt": ("USD", False, ["ShortTermBorrowings", "CommercialPaper"]),
    "debtCurrent": ("USD", False, ["DebtCurrent"]),
    "currLtDebt": ("USD", False, ["LongTermDebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent"]),
    "currentLiabilities": ("USD", False, ["LiabilitiesCurrent"]),
    "ltDebt": ("USD", False, ["LongTermDebtNoncurrent", "LongTermDebt", "LongTermDebtAndCapitalLeaseObligations"]),
    "totalDebtAlt": ("USD", False, ["DebtAndCapitalLeaseObligations"]),
    "otherLiabilities": ("USD", False, ["OtherLiabilitiesNoncurrent", "LiabilitiesOtherThanLongtermDebtNoncurrent"]),
    "liabilities": ("USD", False, ["Liabilities"]),
    "retainedEarnings": ("USD", False, ["RetainedEarningsAccumulatedDeficit"]),
    "equity": ("USD", False, ["StockholdersEquity"]),
    "nciEquity": ("USD", False, ["MinorityInterest"]),
    "totalEquity": ("USD", False, ["StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"]),
    "tempEquity": ("USD", False, ["TemporaryEquityCarryingAmountAttributableToParent", "RedeemableNoncontrollingInterestEquityCarryingAmount"]),
    "totalLiabilitiesAndEquity": ("USD", False, ["LiabilitiesAndStockholdersEquity"]),
}

CASHFLOW_TAGS = {
    "netIncomeCf": ("USD", False, ["ProfitLoss", "NetIncomeLoss"]),
    "daCf": ("USD", False, ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "Depreciation"]),
    "sbc": ("USD", False, ["ShareBasedCompensation", "AllocatedShareBasedCompensationExpense"]),
    "workingCapital": ("USD", False, ["IncreaseDecreaseInOperatingCapital", "IncreaseDecreaseInOperatingAssetsAndLiabilities"]),
    "ocf": ("USD", False, ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"]),
    "capex": ("USD", True, ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"]),
    "acquisitions": ("USD", True, ["PaymentsToAcquireBusinessesNetOfCashAcquired", "PaymentsToAcquireBusinessesGross"]),
    "investPurchases": ("USD", True, ["PaymentsToAcquireInvestments", "PaymentsToAcquireAvailableForSaleSecuritiesDebt", "PaymentsToAcquireMarketableSecurities"]),
    "investSales": ("USD", True, ["ProceedsFromSaleAndMaturityOfMarketableSecurities", "ProceedsFromSaleOfAvailableForSaleSecuritiesDebt", "ProceedsFromMaturitiesPrepaymentsAndCallsOfAvailableForSaleSecurities", "ProceedsFromSaleOfInvestments"]),
    "icf": ("USD", False, ["NetCashProvidedByUsedInInvestingActivities", "NetCashProvidedByUsedInInvestingActivitiesContinuingOperations"]),
    "debtIssued": ("USD", False, ["ProceedsFromIssuanceOfLongTermDebt", "ProceedsFromDebtNetOfIssuanceCosts", "ProceedsFromIssuanceOfDebt"]),
    "debtRepaid": ("USD", True, ["RepaymentsOfLongTermDebt", "RepaymentsOfDebt"]),
    "buybacks": ("USD", True, ["PaymentsForRepurchaseOfCommonStock", "PaymentsForRepurchaseOfEquity"]),
    "dividends": ("USD", True, ["PaymentsOfDividendsCommonStock", "PaymentsOfDividends", "DividendsCommonStockCash"]),
    "financingCf": ("USD", False, ["NetCashProvidedByUsedInFinancingActivities", "NetCashProvidedByUsedInFinancingActivitiesContinuingOperations"]),
    "netCashChange": ("USD", False, ["CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect", "CashAndCashEquivalentsPeriodIncreaseDecrease"]),
}

NON_ADDITIVE_Q4 = {"basicEps", "eps", "basicShares", "dilutedShares"}
SCOPE_DEFAULTS = {
    "netInc": "parent", "consolidatedNetInc": "consolidated", "nciNetInc": "nci",
    "equity": "parent", "nciEquity": "nci", "totalEquity": "consolidated",
}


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
    time.sleep(0.12)
    r = requests.get(f"https://data.sec.gov/submissions/CIK{cik}.json", headers=headers, timeout=30)
    if r.status_code != 200:
        return {}, {}, r.status_code
    sub = r.json()
    cik_num = str(int(cik))
    recent = sub.get("filings", {}).get("recent", {})
    forms, accns = recent.get("form", []), recent.get("accessionNumber", [])
    fdates, rdates, docs = recent.get("filingDate", []), recent.get("reportDate", []), recent.get("primaryDocument", [])

    filing_map = {}
    for i in range(min(len(forms), len(accns))):
        form = str(forms[i] or "").upper()
        if form not in ("10-K", "10-K/A", "10-Q", "10-Q/A", "20-F", "20-F/A", "40-F", "40-F/A"):
            continue
        accn = accns[i]
        doc = docs[i] if i < len(docs) else ""
        filing_map[accn] = {
            "accn": accn, "form": form,
            "filingDate": fdates[i] if i < len(fdates) else "",
            "reportDate": rdates[i] if i < len(rdates) else "",
            "url": f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn.replace('-', '')}/{doc}" if doc else "",
            "isAmendment": form.endswith("/A"),
        }

    meta = {
        "sic": str(sub.get("sic") or ""),
        "sicDescription": str(sub.get("sicDescription") or ""),
        "industryTemplate": detect_industry_template(sub.get("sic")),
        "website": str(sub.get("website") or ""),
    }
    return meta, filing_map, 200


def _pick_better(prev, val, prio, filed, end, tag, accn, is_amend):
    if prev is None:
        return True
    _, prev_p, prev_filed, _, _, _, prev_amend = prev
    if prio < prev_p:
        return True
    if prio == prev_p and ((is_amend and not prev_amend and filed >= prev_filed) or filed > prev_filed):
        return True
    return False


def extract_metric_all_periods(facts, ns, unit, use_abs, tag_list, is_instant):
    ann, q_inst, dur_3m, ytd_6m, ytd_9m, dur_12m = {}, {}, {}, {}, {}, {}
    for prio, tag in enumerate(tag_list):
        node = facts.get(tag)
        if not node:
            continue
        units = node.get("units", {})
        items = units.get(unit) or (units.get("USD / shares") if unit == "USD/shares" else None)
        if not items:
            continue
        for item in items:
            val, end, form = clean_num(item.get("val")), item.get("end"), str(item.get("form", "")).upper()
            if val is None or not end or form not in ("10-K", "10-K/A", "10-Q", "10-Q/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                continue
            v = abs(val) if use_abs else val
            filed, accn, fp, is_amend = str(item.get("filed", "")), str(item.get("accn", "")), str(item.get("fp", "")).upper(), form.endswith("/A")
            try:
                yr = adj_fiscal_year(end)
            except Exception:
                continue
            cand = (v, prio, filed, end[:10], f"{ns}:{tag}", accn, is_amend)

            if is_instant:
                if form in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A") and (not fp or fp == "FY"):
                    if _pick_better(ann.get(yr), *cand):
                        ann[yr] = cand
                    if _pick_better(q_inst.get(f"{yr}-Q4"), *cand):
                        q_inst[f"{yr}-Q4"] = cand
                elif form in ("10-Q", "10-Q/A") and fp in ("Q1", "Q2", "Q3"):
                    if _pick_better(q_inst.get(f"{yr}-{fp}"), *cand):
                        q_inst[f"{yr}-{fp}"] = cand
            else:
                start = item.get("start")
                if not start:
                    continue
                try:
                    days = (datetime.strptime(end[:10], "%Y-%m-%d") - datetime.strptime(start[:10], "%Y-%m-%d")).days
                except Exception:
                    continue
                if 300 <= days <= 400 and form in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                    if _pick_better(ann.get(yr), *cand):
                        ann[yr] = cand
                    if _pick_better(dur_12m.get(yr), *cand):
                        dur_12m[yr] = cand
                elif 70 <= days <= 110 and fp in ("Q1", "Q2", "Q3", "Q4"):
                    if _pick_better(dur_3m.get(f"{yr}-{fp}"), *cand):
                        dur_3m[f"{yr}-{fp}"] = cand
                elif 160 <= days <= 200 and fp == "Q2":
                    if _pick_better(ytd_6m.get(yr), *cand):
                        ytd_6m[yr] = cand
                elif 250 <= days <= 295 and fp == "Q3":
                    if _pick_better(ytd_9m.get(yr), *cand):
                        ytd_9m[yr] = cand
    return ann, q_inst, dur_3m, ytd_6m, ytd_9m, dur_12m


def resolve_quarterly_duration(mkey, dur_3m, ytd_6m, ytd_9m, dur_12m):
    q_out, q_meta, q_tags, q_ends, q_accns = {}, {}, {}, {}, {}
    for qk, d in dur_3m.items():
        q_out[qk], q_meta[qk], q_tags[qk], q_ends[qk], q_accns[qk] = d[0], "R", d[4], d[3], d[5]

    for yr in sorted(set(ytd_6m.keys()) | set(ytd_9m.keys()) | set(dur_12m.keys()) | {k[:4] for k in dur_3m.keys()}):
        q1, q2, q3, q4 = f"{yr}-Q1", f"{yr}-Q2", f"{yr}-Q3", f"{yr}-Q4"
        if q2 not in q_out and yr in ytd_6m and q1 in q_out:
            q_out[q2], q_meta[q2], q_tags[q2], q_ends[q2], q_accns[q2] = ytd_6m[yr][0] - q_out[q1], "C", f"Calculated: 6M YTD ({ytd_6m[yr][4]}) - Q1", ytd_6m[yr][3], ytd_6m[yr][5]
        if q3 not in q_out and yr in ytd_9m and yr in ytd_6m:
            q_out[q3], q_meta[q3], q_tags[q3], q_ends[q3], q_accns[q3] = ytd_9m[yr][0] - ytd_6m[yr][0], "C", f"Calculated: 9M YTD ({ytd_9m[yr][4]}) - 6M YTD", ytd_9m[yr][3], ytd_9m[yr][5]
        if mkey not in NON_ADDITIVE_Q4 and q4 not in q_out and yr in dur_12m and yr in ytd_9m:
            q_out[q4], q_meta[q4], q_tags[q4], q_ends[q4], q_accns[q4] = dur_12m[yr][0] - ytd_9m[yr][0], "C", f"Calculated: FY ({dur_12m[yr][4]}) - 9M YTD", dur_12m[yr][3], dur_12m[yr][5]
    return q_out, q_meta, q_tags, q_ends, q_accns


def apply_derived_lines(inc, bal, cf, meta, cell_meta, tags, periods, template):
    def set_calc(sd, sn, key, yr, val, formula, inputs=()):
        if sd.setdefault(key, {}).get(yr) is None and val is not None:
            sd[key][yr] = val
            meta[sn].setdefault(key, {})[yr] = "C"
            tags.setdefault(key, formula)
            all_ver = bool(inputs) and all(cell_meta[sn].get(ik, {}).get(yr, {}).get("v") in ("verified", "calculated") for ik in inputs if sd.get(ik, {}).get(yr) is not None)
            cell_meta[sn].setdefault(key, {})[yr] = {
                "s": "C", "t": formula, "l": formula, "scope": SCOPE_DEFAULTS.get(key, "standard"),
                "v": "calculated" if all_ver else "unverified",
            }

    for y in periods:
        rev, cor = inc.get("revenue", {}).get(y), inc.get("costOfRevenue", {}).get(y)
        if template not in ("bank", "insurance") and rev is not None and cor is not None:
            set_calc(inc, "income", "grossProfit", y, rev - cor, "Calculated: Revenue - Cost of Revenue", ("revenue", "costOfRevenue"))

        gp, op_inc = inc.get("grossProfit", {}).get(y), inc.get("opInc", {}).get(y)
        if gp is not None and op_inc is not None and template not in ("bank", "insurance"):
            set_calc(inc, "income", "opEx", y, gp - op_inc, "Calculated: Gross Profit - Operating Income", ("grossProfit", "opInc"))
        else:
            rd, sga = inc.get("rd", {}).get(y), inc.get("sga", {}).get(y)
            if rd is not None or sga is not None:
                set_calc(inc, "income", "opEx", y, (rd or 0.0) + (sga or 0.0), "Calculated: R&D + SG&A", ("rd", "sga"))

        op_ex = inc.get("opEx", {}).get(y)
        if gp is not None and op_ex is not None:
            set_calc(inc, "income", "opInc", y, gp - op_ex, "Calculated: Gross Profit - Operating Expenses", ("grossProfit", "opEx"))

        net_i, nci_i, cons_i = inc.get("netInc", {}).get(y), inc.get("nciNetInc", {}).get(y), inc.get("consolidatedNetInc", {}).get(y)
        if cons_i is None and net_i is not None and nci_i is not None:
            set_calc(inc, "income", "consolidatedNetInc", y, net_i + abs(nci_i) if nci_i < 0 else net_i + nci_i, "Calculated: Parent Net Income + NCI", ("netInc", "nciNetInc"))
        elif net_i is None and cons_i is not None and nci_i is not None:
            set_calc(inc, "income", "netInc", y, cons_i + nci_i if nci_i < 0 else cons_i - nci_i, "Calculated: Consolidated Net Income - NCI", ("consolidatedNetInc", "nciNetInc"))

        tax = inc.get("taxExpense", {}).get(y)
        if net_i is not None and tax is not None:
            set_calc(inc, "income", "pretaxInc", y, (cons_i if cons_i is not None else net_i) + tax, "Calculated: Net Income + Tax Expense", ("netInc", "taxExpense"))

        dsh = inc.get("dilutedShares", {}).get(y)
        if net_i is not None and dsh and dsh > 0:
            set_calc(inc, "income", "eps", y, net_i / dsh, "Calculated: Net Income / Diluted Shares", ("netInc", "dilutedShares"))

        c, sti, comb = bal.get("cash", {}).get(y), bal.get("stInvestments", {}).get(y), bal.get("cashAndStInv", {}).get(y)
        if c is not None and sti is not None:
            set_calc(bal, "balance", "cashAndStInv", y, c + sti, "Calculated: Cash + Short-Term Investments", ("cash", "stInvestments"))
        elif c is not None and comb is None:
            set_calc(bal, "balance", "cashAndStInv", y, c, "Calculated: Cash & Cash Equivalents", ("cash",))

        ca = bal.get("currentAssets", {}).get(y)
        if ca is not None:
            kca = (bal.get("cashAndStInv", {}).get(y) or 0.0) + (bal.get("receivables", {}).get(y) or 0.0) + (bal.get("inventory", {}).get(y) or 0.0)
            if kca > 0:
                set_calc(bal, "balance", "otherCurrentAssets", y, max(0.0, ca - kca), "Calculated: Current Assets - Cash/ST Inv - AR - Inv", ("currentAssets",))

        lt_d, dc, st_d, clt_d = bal.get("ltDebt", {}).get(y), bal.get("debtCurrent", {}).get(y), bal.get("stDebt", {}).get(y), bal.get("currLtDebt", {}).get(y)
        sp = dc if dc is not None else ((st_d or 0.0) + (clt_d or 0.0) if (st_d is not None or clt_d is not None) else None)
        if sp is not None:
            set_calc(bal, "balance", "stDebt", y, sp, "Combined Short-Term & Current LT Debt", ("debtCurrent",))
        if lt_d is not None or sp is not None:
            set_calc(bal, "balance", "debt", y, (lt_d or 0.0) + (sp or 0.0), "Calculated: Long-Term Debt + Short-Term Debt", ("ltDebt", "stDebt"))

        eq, nci_eq, tot_eq = bal.get("equity", {}).get(y), bal.get("nciEquity", {}).get(y), bal.get("totalEquity", {}).get(y)
        if tot_eq is None and eq is not None and nci_eq is not None:
            set_calc(bal, "balance", "totalEquity", y, eq + nci_eq, "Calculated: Parent Equity + NCI", ("equity", "nciEquity"))
        elif tot_eq is None and eq is not None:
            set_calc(bal, "balance", "totalEquity", y, eq, "Parent Stockholders' Equity", ("equity",))

        assets, temp_eq = bal.get("assets", {}).get(y), (bal.get("tempEquity", {}).get(y) or 0.0)
        eff_eq = bal.get("totalEquity", {}).get(y) if bal.get("totalEquity", {}).get(y) is not None else eq
        if assets is not None and eff_eq is not None and temp_eq == 0.0:
            set_calc(bal, "balance", "liabilities", y, assets - eff_eq, "Calculated: Total Assets - Total Equity", ("assets", "totalEquity"))

        liab = bal.get("liabilities", {}).get(y)
        if liab is not None and eff_eq is not None:
            set_calc(bal, "balance", "totalLiabilitiesAndEquity", y, liab + eff_eq + temp_eq, "Calculated: Total Liabilities + Total Equity", ("liabilities", "totalEquity"))

        ocf, capex, icf, fin = cf.get("ocf", {}).get(y), cf.get("capex", {}).get(y), cf.get("icf", {}).get(y), cf.get("financingCf", {}).get(y)
        if ocf is not None and capex is not None:
            set_calc(cf, "cashflow", "fcf", y, ocf - capex, "Calculated: Operating Cash Flow - CapEx", ("ocf", "capex"))
        if ocf is not None and icf is not None and fin is not None:
            set_calc(cf, "cashflow", "netCashChange", y, ocf + icf + fin, "Calculated: OCF + Investing CF + Financing CF", ("ocf", "icf", "financingCf"))


def validate_statements(out):
    checks = []
    template = out.get("industryTemplate", "standard")
    is_sec = "SEC EDGAR" in (out.get("source") or "")
    yrs = out.get("years", [])[-3:]
    q_pers = (out.get("quarterly", {}).get("periods") or [])[-2:]

    def check_block(periods, inc, bal, cf, cm, pfx):
        ver, unver = 0, 0
        for p in periods:
            if is_sec:
                matched, missed = [], []
                for sn, mk in (("income", "revenue"), ("income", "netInc"), ("balance", "assets"), ("balance", "equity"), ("cashflow", "ocf")):
                    val = (inc if sn == "income" else (bal if sn == "balance" else cf)).get(mk, {}).get(p)
                    if val is None:
                        continue
                    vstat = cm.get(sn, {}).get(mk, {}).get(p, {}).get("v", "unverified")
                    if vstat in ("verified", "calculated"):
                        matched.append(mk); ver += 1
                    else:
                        missed.append(mk); unver += 1
                if missed:
                    checks.append({"period": f"{pfx}{p}", "rule": "SEC Filing Fact Verification", "status": "unverified", "detail": f"Unverified vs filing face: {', '.join(missed)}"})
                elif matched:
                    checks.append({"period": f"{pfx}{p}", "rule": "SEC Filing Fact Verification", "status": "pass", "detail": f"Matched {len(matched)} core facts (tag, label, period & amount) to SEC filing"})

            cons_ni, par_ni, nci_ni = inc.get("consolidatedNetInc", {}).get(p), inc.get("netInc", {}).get(p), inc.get("nciNetInc", {}).get(p)
            if cons_ni is not None and par_ni is not None and nci_ni is not None:
                diff = abs(abs(cons_ni - par_ni) - abs(nci_ni))
                tol = max(1e6, 0.015 * max(abs(cons_ni), 1.0))
                checks.append({"period": f"{pfx}{p}", "rule": "Net Income Consolidation", "status": "pass" if diff <= tol else "warning", "detail": "Consolidated = Parent + NCI" if diff <= tol else f"Diff {diff:,.0f}"})

            a, l = bal.get("assets", {}).get(p), bal.get("liabilities", {}).get(p)
            teq = bal.get("totalEquity", {}).get(p) if bal.get("totalEquity", {}).get(p) is not None else bal.get("equity", {}).get(p)
            tmp = bal.get("tempEquity", {}).get(p) or 0.0
            if a is not None and l is not None and teq is not None:
                diff, tol = abs(a - (l + teq + tmp)), max(1e6, 0.015 * abs(a))
                checks.append({"period": f"{pfx}{p}", "rule": "Balance Sheet Equation", "status": "pass" if diff <= tol else "warning", "detail": "Assets = Liabilities + Total Equity" if diff <= tol else f"Diff {diff:,.0f}"})

            ocf, icf, fin, ncc = cf.get("ocf", {}).get(p), cf.get("icf", {}).get(p), cf.get("financingCf", {}).get(p), cf.get("netCashChange", {}).get(p)
            if ocf is not None and icf is not None and fin is not None and ncc is not None:
                diff, tol = abs(ncc - (ocf + icf + fin)), max(2e6, 0.05 * max(abs(ocf), abs(ncc), 1.0))
                checks.append({"period": f"{pfx}{p}", "rule": "Cash Flow Reconciliation", "status": "pass" if diff <= tol else "warning", "detail": "OCF + ICF + FinCF matches Net Cash Change" if diff <= tol else f"Diff {diff:,.0f} (FX or omitted item)"})

            rev, cor, gp = inc.get("revenue", {}).get(p), inc.get("costOfRevenue", {}).get(p), inc.get("grossProfit", {}).get(p)
            if template not in ("bank", "insurance") and rev is not None and cor is not None and gp is not None:
                diff, tol = abs(gp - (rev - cor)), max(1e6, 0.01 * abs(rev))
                checks.append({"period": f"{pfx}{p}", "rule": "Gross Profit Consistency", "status": "pass" if diff <= tol else "warning", "detail": "Gross Profit = Revenue - Cost of Revenue" if diff <= tol else f"Diff {diff:,.0f}"})

            dsh, eps = inc.get("dilutedShares", {}).get(p), inc.get("eps", {}).get(p)
            if par_ni is not None and dsh and dsh > 0 and eps is not None:
                diff, tol = abs(eps - (par_ni / dsh)), max(0.10, 0.15 * abs(eps))
                checks.append({"period": f"{pfx}{p}", "rule": "EPS Consistency", "status": "pass" if diff <= tol else "warning", "detail": "Diluted EPS aligns with Parent Net Income / Shares" if diff <= tol else f"Reported {eps:.2f} vs implied {par_ni/dsh:.2f}"})
        return ver, unver

    v1, u1 = check_block(yrs, out.get("income", {}), out.get("balance", {}), out.get("cashflow", {}), out.get("cellMeta", {}), "FY ")
    qb = out.get("quarterly", {})
    v2, u2 = check_block(q_pers, qb.get("income", {}), qb.get("balance", {}), qb.get("cashflow", {}), qb.get("cellMeta", {}), "")
    tot_v, tot_u = v1 + v2, u1 + u2
    warns = sum(1 for c in checks if c["status"] == "warning")
    unv_chk = sum(1 for c in checks if c["status"] == "unverified")

    if not is_sec:
        status, label = "unverified", "Unverified (Non-SEC)"
    elif unv_chk > 0 or tot_v == 0:
        status, label = "unverified", ("Unverified" if tot_v == 0 else f"Partially Unverified ({tot_u})")
    elif warns > 0:
        status, label = "warning", f"{warns} Flagged"
    else:
        status, label = "pass", "All Passed"

    return {"status": status, "badgeLabel": label, "verifiedFacts": tot_v, "unverifiedFacts": tot_u, "totalChecks": len(checks), "warnings": warns + unv_chk, "checks": checks[-24:]}


def fetch_us_sec_complete(tick, name, cik):
    headers = get_sec_headers()
    sub_meta, filing_map, sub_code = fetch_submissions_meta(cik, headers)
    if sub_code == 403:
        return None, 403
    time.sleep(0.12)
    r = requests.get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json", headers=headers, timeout=35)
    if r.status_code != 200:
        return None, r.status_code

    all_facts = r.json().get("facts", {})
    ns = "us-gaap" if all_facts.get("us-gaap") else ("ifrs-full" if all_facts.get("ifrs-full") else None)
    if not ns:
        return None, 200
    facts, template = all_facts[ns], sub_meta.get("industryTemplate", "standard")

    out = {
        "symbol": f"US:{tick}", "ticker": tick, "name": name, "source": "SEC EDGAR (10-K / 10-Q XBRL)",
        "cik": cik, "currency": "USD", "unitsNote": "Actual reported units (USD; EPS in USD/share; Shares in count)",
        "sic": sub_meta.get("sic", ""), "sicDescription": sub_meta.get("sicDescription", ""), "industryTemplate": template,
        "profile": {"sector": sub_meta.get("sicDescription", ""), "industry": sub_meta.get("sicDescription", ""), "website": sub_meta.get("website", "")},
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "periodEnds": {}, "filings": {}, "tags": {},
        "meta": {"income": {}, "balance": {}, "cashflow": {}},
        "cellMeta": {"income": {}, "balance": {}, "cashflow": {}},
        "income": {}, "balance": {}, "cashflow": {},
        "quarterly": {"periods": [], "periodEnds": {}, "filings": {}, "meta": {"income": {}, "balance": {}, "cashflow": {}}, "cellMeta": {"income": {}, "balance": {}, "cashflow": {}}, "income": {}, "balance": {}, "cashflow": {}},
    }

    ann_years, q_periods = set(), set()

    def process_group(sname, tag_dict, is_instant):
        raw_q = {}
        for mkey, (unit, use_abs, tag_list) in tag_dict.items():
            ann, q_inst, d3, y6, y9, d12 = extract_metric_all_periods(facts, ns, unit, use_abs, tag_list, is_instant)
            s_ann = {}
            for y, c in ann.items():
                s_ann[y] = c[0]
                out["meta"][sname].setdefault(mkey, {})[y] = "R"
                out["cellMeta"][sname].setdefault(mkey, {})[y] = {"s": "R", "t": c[4], "l": mkey, "scope": SCOPE_DEFAULTS.get(mkey, "standard"), "v": "unverified", "u": unit}
                out["periodEnds"].setdefault(y, c[3])
                out["tags"][mkey] = c[4]
                if c[5] in filing_map and y not in out["filings"]:
                    out["filings"][y] = filing_map[c[5]]
                ann_years.add(y)
            out[sname][mkey] = s_ann

            if is_instant:
                s_q = {}
                for qk, c in q_inst.items():
                    s_q[qk] = c[0]
                    out["quarterly"]["meta"][sname].setdefault(mkey, {})[qk] = "R"
                    out["quarterly"]["cellMeta"][sname].setdefault(mkey, {})[qk] = {"s": "R", "t": c[4], "l": mkey, "scope": SCOPE_DEFAULTS.get(mkey, "standard"), "v": "unverified", "u": unit}
                    out["quarterly"]["periodEnds"].setdefault(qk, c[3])
                    if c[5] in filing_map and qk not in out["quarterly"]["filings"]:
                        out["quarterly"]["filings"][qk] = filing_map[c[5]]
                    q_periods.add(qk)
                raw_q[mkey] = s_q
            else:
                s_q, qm, qt, qe, qa = resolve_quarterly_duration(mkey, d3, y6, y9, d12)
                raw_q[mkey] = s_q
                for qk in s_q:
                    out["quarterly"]["meta"][sname].setdefault(mkey, {})[qk] = qm[qk]
                    out["quarterly"]["cellMeta"][sname].setdefault(mkey, {})[qk] = {"s": qm[qk], "t": qt[qk], "l": mkey, "scope": SCOPE_DEFAULTS.get(mkey, "standard"), "v": "calculated" if qm[qk] == "C" else "unverified", "u": unit}
                    out["quarterly"]["periodEnds"].setdefault(qk, qe[qk])
                    if qa.get(qk) in filing_map and qk not in out["quarterly"]["filings"]:
                        out["quarterly"]["filings"][qk] = filing_map[qa[qk]]
                    q_periods.add(qk)
        return raw_q

    out["quarterly"]["income"] = process_group("income", INCOME_TAGS, False)
    out["quarterly"]["balance"] = process_group("balance", BALANCE_TAGS, True)
    out["quarterly"]["cashflow"] = process_group("cashflow", CASHFLOW_TAGS, False)

    for tgt, meta_tgt, pset in ((out["cashflow"], out["meta"]["cashflow"], ann_years), (out["quarterly"]["cashflow"], out["quarterly"]["meta"]["cashflow"], q_periods)):
        pur, sal, net_inv = tgt.pop("investPurchases", {}), tgt.pop("investSales", {}), {}
        for p in pset:
            if p in pur or p in sal:
                net_inv[p] = (sal.get(p) or 0.0) - (pur.get(p) or 0.0)
                meta_tgt.setdefault("investPurchasesSales", {})[p] = "C"
        tgt["investPurchasesSales"] = net_inv

    for b_tgt, m_tgt, cm_tgt, pset in ((out["balance"], out["meta"]["balance"], out["cellMeta"]["balance"], ann_years), (out["quarterly"]["balance"], out["quarterly"]["meta"]["balance"], out["quarterly"]["cellMeta"]["balance"], q_periods)):
        alt = b_tgt.pop("totalDebtAlt", {})
        b_tgt["debt"] = {}
        for p in pset:
            if p in alt:
                b_tgt["debt"][p] = alt[p]
                m_tgt.setdefault("debt", {})[p] = "R"
                cm_tgt.setdefault("debt", {})[p] = {"s": "R", "t": f"{ns}:DebtAndCapitalLeaseObligations", "l": "debt", "scope": "standard", "v": "unverified", "u": "USD"}

    sorted_ann, sorted_q = sorted(ann_years)[-20:], sorted(q_periods)[-12:]
    out["years"], out["quarterly"]["periods"] = sorted_ann, sorted_q

    # Verify latest 10-K + latest 2 10-Qs directly against SEC R*.htm filings
    target_filings = []
    ann_by_accn = {}
    for y in sorted_ann[-3:]:
        f = out["filings"].get(y)
        if f and f.get("accn"):
            ann_by_accn.setdefault(f["accn"], (f["accn"], f["form"], f["filingDate"], f["reportDate"], False, []))[5].append((y, out["periodEnds"].get(y, "")))
    if ann_by_accn:
        latest_ann = sorted(ann_by_accn.values(), key=lambda x: x[2])[-1]
        target_filings.append(latest_ann)

    q_by_accn = {}
    for qk in sorted_q[-4:]:
        f = out["quarterly"]["filings"].get(qk)
        if f and f.get("accn") and "10-Q" in f.get("form", ""):
            q_by_accn.setdefault(f["accn"], (f["accn"], f["form"], f["filingDate"], f["reportDate"], True, []))[5].append((qk, out["quarterly"]["periodEnds"].get(qk, "")))
    for q_tup in sorted(q_by_accn.values(), key=lambda x: x[2])[-2:]:
        target_filings.append(q_tup)

    if target_filings:
        verify_filings_against_r(cik, headers, out, target_filings)
    out["verifiedAccns"] = [tf[0] for tf in target_filings]

    apply_derived_lines(out["income"], out["balance"], out["cashflow"], out["meta"], out["cellMeta"], out["tags"], sorted_ann, template)
    apply_derived_lines(out["quarterly"]["income"], out["quarterly"]["balance"], out["quarterly"]["cashflow"], out["quarterly"]["meta"], out["quarterly"]["cellMeta"], out["tags"], sorted_q, template)

    out["validation"] = validate_statements(out)
    return (out if out["years"] else None), 200
