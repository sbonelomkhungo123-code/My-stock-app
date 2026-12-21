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
    "revenue": ("USD", False, ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax", "SalesRevenueGoodsNet", "SalesRevenueServicesNet", "RevenuesNetOfInterestExpense", "FinancialServicesRevenue", "InterestAndDividendIncomeOperating"]),
    "costOfRevenue": ("USD", False, ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold", "CostOfServices", "CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization"]),
    "grossProfit": ("USD", False, ["GrossProfit"]),
    "rd": ("USD", False, ["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"]),
    "sga": ("USD", False, ["SellingGeneralAndAdministrativeExpense", "GeneralAndAdministrativeExpense", "SellingAndMarketingExpense"]),
    "da": ("USD", False, ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "Depreciation"]),
    "opEx": ("USD", False, ["OperatingExpenses", "CostsAndExpenses", "NoninterestExpense"]),
    "opInc": ("USD", False, ["OperatingIncomeLoss"]),
    "interestIncome": ("USD", False, ["InterestAndDividendIncomeOperating", "InterestAndFeeIncomeLoansAndLeases", "InterestIncomeOperating", "InvestmentIncomeInterest", "InterestIncomeOther"]),
    "interestExpense": ("USD", False, ["InterestExpense", "InterestExpenseDeposits", "InterestExpenseBorrowings", "InterestExpenseDebt", "InterestAndDebtExpense"]),
    "netInterestIncome": ("USD", False, ["InterestIncomeExpenseNet", "InterestIncomeExpenseAfterProvisionForLoanLoss"]),
    "creditProvision": ("USD", False, ["ProvisionForLoanLeaseAndOtherLosses", "ProvisionForLoanLossesExpensed", "ProvisionForCreditLosses"]),
    "nonInterestIncome": ("USD", False, ["NoninterestIncome"]),
    "nonInterestExpense": ("USD", False, ["NoninterestExpense"]),
    "premiumsEarned": ("USD", False, ["PremiumsEarnedNet", "PremiumsWrittenNet"]),
    "investmentIncome": ("USD", False, ["NetInvestmentIncome", "InvestmentIncomeNet", "InterestAndDividendIncomeOperating"]),
    "investmentGains": ("USD", False, ["GainLossOnInvestments", "MarketableSecuritiesGainLoss", "RealizedInvestmentGainsLosses", "UnrealizedGainLossOnInvestments"]),
    "policyholderBenefits": ("USD", False, ["PolicyholderBenefitsAndClaimsIncurredNet", "BenefitsLossesAndExpenses"]),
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
    "cash": ("USD", False, ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents", "CashAndDueFromBanks", "Cash"]),
    "stInvestments": ("USD", False, ["ShortTermInvestments", "MarketableSecuritiesCurrent", "AvailableForSaleSecuritiesDebtSecuritiesCurrent", "AvailableForSaleSecuritiesCurrent", "HeldToMaturitySecuritiesCurrent", "OtherShortTermInvestments"]),
    "cashAndStInvCombined": ("USD", False, ["CashCashEquivalentsAndShortTermInvestments"]),
    "totalInvestments": ("USD", False, ["InvestmentsInDebtAndMarketableEquitySecuritiesAndCertainTradingAssets", "MarketableSecurities", "AvailableForSaleSecuritiesDebtSecurities", "AvailableForSaleSecurities", "Investments"]),
    "netLoans": ("USD", False, ["LoansAndLeasesReceivableNetReportedAmount", "LoansAndLeasesReceivableNetOfAllowance", "NotesReceivableNet"]),
    "deposits": ("USD", False, ["Deposits", "InterestBearingDepositLiabilities"]),
    "insuranceReserves": ("USD", False, ["LiabilityForClaimsAndClaimsAdjustmentExpense", "UnearnedPremiums"]),
    "receivables": ("USD", False, ["AccountsReceivableNetCurrent", "ReceivablesNetCurrent", "AccountsNotesAndLoansReceivableNetCurrent"]),
    "inventory": ("USD", False, ["InventoryNet", "InventoryFinishedGoods", "Inventories"]),
    "currentAssets": ("USD", False, ["AssetsCurrent"]),
    "ppe": ("USD", False, ["PropertyPlantAndEquipmentNet", "PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization"]),
    "goodwill": ("USD", False, ["Goodwill"]),
    "intangibles": ("USD", False, ["IntangibleAssetsNetExcludingGoodwill", "FiniteLivedIntangibleAssetsNet", "IntangibleAssetsNetIncludingGoodwill"]),
    "assets": ("USD", False, ["Assets"]),
    "stDebt": ("USD", False, ["ShortTermBorrowings", "CommercialPaper"]),
    "debtCurrent": ("USD", False, ["DebtCurrent"]),
    "currLtDebt": ("USD", False, ["LongTermDebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent"]),
    "currentLiabilities": ("USD", False, ["LiabilitiesCurrent"]),
    "ltDebt": ("USD", False, ["LongTermDebtNoncurrent", "LongTermDebt", "LongTermDebtAndCapitalLeaseObligations"]),
    "totalDebtAlt": ("USD", False, ["DebtAndCapitalLeaseObligations"]),
    "liabilities": ("USD", False, ["Liabilities"]),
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
    "ocf": ("USD", False, ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"]),
    "capex": ("USD", True, ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"]),
    "acquisitions": ("USD", True, ["PaymentsToAcquireBusinessesNetOfCashAcquired", "PaymentsToAcquireBusinessesGross"]),
    "icf": ("USD", False, ["NetCashProvidedByUsedInInvestingActivities", "NetCashProvidedByUsedInInvestingActivitiesContinuingOperations"]),
    "buybacks": ("USD", True, ["PaymentsForRepurchaseOfCommonStock", "PaymentsForRepurchaseOfEquity"]),
    "dividends": ("USD", True, ["PaymentsOfDividendsCommonStock", "PaymentsOfDividends", "DividendsCommonStockCash"]),
    "financingCf": ("USD", False, ["NetCashProvidedByUsedInFinancingActivities", "NetCashProvidedByUsedInFinancingActivitiesContinuingOperations"]),
    "netCashChange": ("USD", False, ["CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect", "CashAndCashEquivalentsPeriodIncreaseDecrease"]),
}

NON_ADDITIVE_Q4 = {"basicEps", "eps", "basicShares", "dilutedShares"}
SCOPE_DEFAULTS = {"netInc": "parent", "consolidatedNetInc": "consolidated", "nciNetInc": "nci", "equity": "parent", "nciEquity": "nci", "totalEquity": "consolidated"}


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


def detect_industry_template(sic, tick=""):
    if tick in ("BRK-B", "BRK-A"):
        return "insurance"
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


def fetch_submissions_meta(cik, headers, tick=""):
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
        accn, doc = accns[i], docs[i] if i < len(docs) else ""
        filing_map[accn] = {
            "accn": accn, "form": form,
            "filingDate": fdates[i] if i < len(fdates) else "",
            "reportDate": rdates[i] if i < len(rdates) else "",
            "url": f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn.replace('-', '')}/{doc}" if doc else "",
            "isAmendment": form.endswith("/A"),
        }
    return {
        "sic": str(sub.get("sic") or ""),
        "sicDescription": str(sub.get("sicDescription") or ""),
        "industryTemplate": detect_industry_template(sub.get("sic"), tick),
        "website": str(sub.get("website") or ""),
    }, filing_map, 200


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
                    if _pick_better(ann.get(yr), *cand): ann[yr] = cand
                    if _pick_better(q_inst.get(f"{yr}-Q4"), *cand): q_inst[f"{yr}-Q4"] = cand
                elif form in ("10-Q", "10-Q/A") and fp in ("Q1", "Q2", "Q3"):
                    if _pick_better(q_inst.get(f"{yr}-{fp}"), *cand): q_inst[f"{yr}-{fp}"] = cand
            else:
                start = item.get("start")
                if not start:
                    continue
                try:
                    days = (datetime.strptime(end[:10], "%Y-%m-%d") - datetime.strptime(start[:10], "%Y-%m-%d")).days
                except Exception:
                    continue
                if 300 <= days <= 400 and form in ("10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"):
                    if _pick_better(ann.get(yr), *cand): ann[yr] = cand
                    if _pick_better(dur_12m.get(yr), *cand): dur_12m[yr] = cand
                elif 70 <= days <= 110 and fp in ("Q1", "Q2", "Q3", "Q4"):
                    if _pick_better(dur_3m.get(f"{yr}-{fp}"), *cand): dur_3m[f"{yr}-{fp}"] = cand
                elif 160 <= days <= 200 and fp == "Q2":
                    if _pick_better(ytd_6m.get(yr), *cand): ytd_6m[yr] = cand
                elif 250 <= days <= 295 and fp == "Q3":
                    if _pick_better(ytd_9m.get(yr), *cand): ytd_9m[yr] = cand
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
            cell_meta[sn].setdefault(key, {})[yr] = {"s": "C", "t": formula, "l": formula, "scope": SCOPE_DEFAULTS.get(key, "standard"), "v": "calculated" if all_ver else "unverified"}

    for y in periods:
        rev, cor = inc.get("revenue", {}).get(y), inc.get("costOfRevenue", {}).get(y)
        ii, ie = inc.get("interestIncome", {}).get(y), inc.get("interestExpense", {}).get(y)
        if template == "bank":
            if ii is not None and ie is not None:
                set_calc(inc, "income", "netInterestIncome", y, ii - ie, "Calculated: Interest Income - Interest Expense", ("interestIncome", "interestExpense"))
            nii = inc.get("netInterestIncome", {}).get(y)
            non_ii = inc.get("nonInterestIncome", {}).get(y)
            if nii is not None and non_ii is not None:
                set_calc(inc, "income", "revenue", y, nii + non_ii, "Calculated: Net Interest Income + Non-Interest Income", ("netInterestIncome", "nonInterestIncome"))
            elif rev is not None and nii is not None:
                set_calc(inc, "income", "nonInterestIncome", y, rev - nii, "Calculated: Total Revenue - Net Interest Income", ("revenue", "netInterestIncome"))
        elif template != "insurance" and rev is not None and cor is not None:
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

        lt_d, dc, st_d, clt_d = bal.get("ltDebt", {}).get(y), bal.get("debtCurrent", {}).get(y), bal.get("stDebt", {}).get(y), bal.get("currLtDebt", {}).get(y)
        sp = dc if dc is not None else ((st_d or 0.0) + (clt_d or 0.0) if (st_d is not None or clt_d is not None) else None)
        if sp is not None:
            set_calc(bal, "balance", "stDebt", y, sp, "Combined Short-Term & Current LT Debt", ("debtCurrent",))
        if lt_d is not None or sp is not None:
            set_calc(bal, "balance", "debt", y, (lt_d or 0.0) + (sp or 0.0), "Calculated: Long-Term Debt + Short-Term Debt", ("ltDebt", "stDebt"))

        eq, nci_eq, tot_eq = bal.get("equity", {}).get(y), bal.get("nciEquity", {}).get(y), bal.get("totalEquity", {}).get(y)
        if tot_eq is None and eq is not None and nci_eq is not None:
            set_calc(bal, "balance", "totalEquity", y, eq + nci_eq, "Calculated: Parent Equity + NCI", ("equity", "nciEquity
