import math
import os
import time
from datetime import datetime, timezone
import requests

from sec_filing_verifier import verify_filings_against_r
from sec_tags import (
    INCOME_TAGS,
    BALANCE_TAGS,
    CASHFLOW_TAGS,
    NON_ADDITIVE_Q4,
    SCOPE_DEFAULTS,
)


def get_sec_headers():
    ua = os.environ.get("SEC_USER_AGENT", "").strip()
    if not ua:
        ua = "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)"
    return {"User-Agent": ua, "Accept-Encoding": "gzip, deflate", "Accept": "application/json"}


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
            nii, non_ii = inc.get("netInterestIncome", {}).get(y), inc.get("nonInterestIncome", {}).get(y)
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
    checks, template = [], out.get("industryTemplate", "standard")
    has_sec = bool(out.get("cik")) and "SEC" in (out.get("source") or "")
    yrs, q_pers = out.get("years", [])[-3:], (out.get("quarterly", {}).get("periods") or [])[-2:]

    def check_block(periods, inc, bal, cf, cm, pfx):
        ver, unver = 0, 0
        for p in periods:
            if has_sec:
                matched, missed = [], []
                for sn, mk in (("income", "revenue"), ("income", "netInc"), ("balance", "assets"), ("balance", "equity"), ("cashflow", "ocf")):
                    val = (inc if sn == "income" else (bal if sn == "balance" else cf)).get(mk, {}).get(p)
                    if val is None:
                        continue
                    if cm.get(sn, {}).get(mk, {}).get(p, {}).get("v", "unverified") in ("verified", "calculated"):
                        matched.append(mk); ver += 1
                    else:
                        missed.append(mk); unver += 1
                if missed:
                    checks.append({"period": f"{pfx}{p}", "rule": "SEC Filing Fact Verification", "status": "unverified", "detail": f"Unverified vs SEC face: {', '.join(missed)}"})
                elif matched:
                    checks.append({"period": f"{pfx}{p}", "rule": "SEC Filing Fact Verification", "status": "pass", "detail": f"Matched {len(matched)} core facts to SEC filing"})
            cons_ni, par_ni, nci_ni = inc.get("consolidatedNetInc", {}).get(p), inc.get("netInc", {}).get(p), inc.get("nciNetInc", {}).get(p)
            if cons_ni is not None and par_ni is not None and nci_ni is not None:
                diff, tol = abs(abs(cons_ni - par_ni) - abs(nci_ni)), max(1e6, 0.015 * max(abs(cons_ni), 1.0))
                checks.append({"period": f"{pfx}{p}", "rule": "Net Income Consolidation", "status": "pass" if diff <= tol else "warning", "detail": "Consolidated = Parent + NCI" if diff <= tol else f"Diff {diff:,.0f}"})
            a, l = bal.get("assets", {}).get(p), bal.get("liabilities", {}).get(p)
            teq = bal.get("totalEquity", {}).get(p) if bal.get("totalEquity", {}).get(p) is not None else bal.get("equity", {}).get(p)
            tmp = bal.get("tempEquity", {}).get(p) or 0.0
            if a is not None and l is not None and teq is not None:
                diff, tol = abs(a - (l + teq + tmp)), max(1e6, 0.015 * abs(a))
                checks.append({"period": f"{pfx}{p}", "rule": "Balance Sheet Equation", "status": "pass" if diff <= tol else "warning", "detail": "Assets = Liabilities + Total Equity" if diff <= tol else f"Diff {diff:,.0f}"})
            rev, cor, gp = inc.get("revenue", {}).get(p), inc.get("costOfRevenue", {}).get(p), inc.get("grossProfit", {}).get(p)
            if template not in ("bank", "insurance") and rev is not None and cor is not None and gp is not None:
                diff, tol = abs(gp - (rev - cor)), max(1e6, 0.01 * abs(rev))
                checks.append({"period": f"{pfx}{p}", "rule": "Gross Profit Consistency", "status": "pass" if diff <= tol else "warning", "detail": "Gross Profit = Revenue - Cost of Revenue" if diff <= tol else f"Diff {diff:,.0f}"})
        return ver, unver

    v1, u1 = check_block(yrs, out.get("income", {}), out.get("balance", {}), out.get("cashflow", {}), out.get("cellMeta", {}), "FY ")
    qb = out.get("quarterly", {})
    v2, u2 = check_block(q_pers, qb.get("income", {}), qb.get("balance", {}), qb.get("cashflow", {}), qb.get("cellMeta", {}), "")
    tot_v, tot_u, warns, unv_chk = v1 + v2, u1 + u2, sum(1 for c in checks if c["status"] == "warning"), sum(1 for c in checks if c["status"] == "unverified")
    status, label = ("unverified", "Unverified (Non-SEC)") if not has_sec else (("unverified", "Unverified" if tot_v == 0 else f"Partially Unverified ({tot_u})") if (unv_chk > 0 or tot_v == 0) else (("warning", f"{warns} Flagged") if warns > 0 else ("pass", "All Passed")))
    return {"status": status, "badgeLabel": label, "verifiedFacts": tot_v, "unverifiedFacts": tot_u, "totalChecks": len(checks), "warnings": warns + unv_chk, "checks": checks[-24:]}


def fetch_us_sec_complete(tick, name, cik):
    headers = get_sec_headers()
    sub_meta, filing_map, sub_code = fetch_submissions_meta(cik, headers, tick)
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
        "periodEnds": {}, "filings": {}, "tags": {}, "meta": {"income": {}, "balance": {}, "cashflow": {}},
        "cellMeta": {"income": {}, "balance": {}, "cashflow": {}}, "income": {}, "balance": {}, "cashflow": {},
        "quarterly": {"periods": [], "periodEnds": {}, "filings": {}, "meta": {"income": {}, "balance": {}, "cashflow": {}}, "cellMeta": {"income": {}, "balance": {}, "cashflow": {}}, "income": {}, "balance": {}, "cashflow": {}},
    }
    ann_years, q_periods = set(), set()

    def process_group(sname, tag_dict, is_instant):
        raw_q = {}
        for mkey, (unit, use_abs, tag_list) in tag_dict.items():
            ann, q_inst, d3, y6, y9, d12 = extract_metric_all_periods(facts, ns, unit, use_abs, tag_list, is_instant)
            s_ann = {}
            for y, c in ann.items():
                s_ann[y] = c[0]; out["meta"][sname].setdefault(mkey, {})[y] = "R"
                out
