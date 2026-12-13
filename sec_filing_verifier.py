import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime
from html.parser import HTMLParser
import requests

MONTHS = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
    "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}


def _sec_get(url, headers, timeout=25):
    time.sleep(0.12)
    r = requests.get(url, headers=headers, timeout=timeout)
    if r.status_code == 429:
        time.sleep(2.5)
        r = requests.get(url, headers=headers, timeout=timeout)
    return r


def parse_sec_date(text):
    t = re.sub(r"\s+", " ", (text or "").strip())
    m = re.search(r"([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})", t)
    if m:
        mon = MONTHS.get(m.group(1).lower())
        if mon:
            return f"{int(m.group(3)):04d}-{mon:02d}-{int(m.group(2)):02d}"
    m2 = re.search(r"(\d{4})-(\d{2})-(\d{2})", t)
    if m2:
        return m2.group(0)
    m3 = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", t)
    if m3:
        return f"{int(m3.group(3)):04d}-{int(m3.group(1)):02d}-{int(m3.group(2)):02d}"
    return ""


def parse_r_num(text):
    s = re.sub(r"\[[^\]]*\]", "", (text or "")).strip()
    s = s.replace("\xa0", " ").replace("$", "").replace(",", "").strip()
    if not s or s in ("-", "—", "–", "N/A", "n/a"):
        return None
    neg = False
    if s.startswith("(") and s.endswith(")"):
        neg = True
        s = s[1:-1].strip()
    elif s.startswith("-"):
        neg = True
        s = s[1:].strip()
    try:
        v = float(s)
        return -v if neg else v
    except Exception:
        return None


class _RTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_report_table = False
        self.table_depth = 0
        self.in_tr = False
        self.in_cell = False
        self.cell_tag = ""
        self.cell_attrs = {}
        self.cell_text = []
        self.cell_defref = ""
        self.cur_row = []
        self.rows = []
        self.cur_auth_id = None
        self.in_auth_table = False
        self.auth_depth = 0
        self.in_auth_td = False
        self.auth_td_text = []
        self.auth_cells = []
        self.auth_map = {}

    def handle_starttag(self, tag, attrs):
        ad = dict(attrs)
        cls = ad.get("class", "")
        if tag == "table":
            if "report" in cls.split() and not self.in_report_table:
                self.in_report_table = True
                self.table_depth = 1
            elif self.in_report_table:
                self.table_depth += 1
            if "authRefData" in cls.split() and ad.get("id", "").startswith("defref_"):
                self.in_auth_table = True
                self.auth_depth = 1
                self.cur_auth_id = ad["id"]
                self.auth_cells = []
            elif self.in_auth_table:
                self.auth_depth += 1
        elif self.in_report_table:
            if tag == "tr":
                self.in_tr = True
                self.cur_row = []
            elif tag in ("th", "td") and self.in_tr:
                self.in_cell = True
                self.cell_tag = tag
                self.cell_attrs = ad
                self.cell_text = []
                self.cell_defref = ""
            elif tag == "a" and self.in_cell:
                oc = ad.get("onclick", "")
                m = re.search(r"Show\.showAR\(\s*this\s*,\s*['\"]([^'\"]+)['\"]", oc)
                if m:
                    self.cell_defref = m.group(1)
        elif self.in_auth_table and tag == "td":
            self.in_auth_td = True
            self.auth_td_text = []

    def handle_endtag(self, tag):
        if tag == "table":
            if self.in_report_table:
                self.table_depth -= 1
                if self.table_depth <= 0:
                    self.in_report_table = False
            if self.in_auth_table:
                self.auth_depth -= 1
                if self.auth_depth <= 0:
                    self.in_auth_table = False
                    if self.cur_auth_id:
                        self._commit_auth(self.cur_auth_id, self.auth_cells)
                    self.cur_auth_id = None
        elif self.in_report_table:
            if tag in ("th", "td") and self.in_cell:
                txt = re.sub(r"\s+", " ", "".join(self.cell_text)).strip()
                self.cur_row.append({
                    "tag": self.cell_tag,
                    "class": self.cell_attrs.get("class", ""),
                    "colspan": int(self.cell_attrs.get("colspan") or 1),
                    "rowspan": int(self.cell_attrs.get("rowspan") or 1),
                    "text": txt,
                    "defref": self.cell_defref,
                })
                self.in_cell = False
            elif tag == "tr" and self.in_tr:
                if self.cur_row:
                    self.rows.append(self.cur_row)
                self.in_tr = False
        elif self.in_auth_table and tag == "td" and self.in_auth_td:
            self.auth_cells.append(re.sub(r"\s+", " ", "".join(self.auth_td_text)).strip())
            self.in_auth_td = False

    def handle_data(self, data):
        if self.in_cell:
            self.cell_text.append(data)
        elif self.in_auth_td:
            self.auth_td_text.append(data)

    def _commit_auth(self, defref_id, cells):
        info = {}
        for i in range(0, len(cells) - 1, 2):
            info[cells[i].rstrip(":").strip().lower()] = cells[i + 1].strip()
        raw_name = info.get("name", "")
        ns_pref = info.get("namespace prefix", "")
        concept = ""
        if ns_pref and raw_name.startswith(ns_pref):
            concept = f"{ns_pref.rstrip('_')}:{raw_name[len(ns_pref):]}"
        elif "_" in raw_name:
            p, loc = raw_name.split("_", 1)
            concept = f"{p}:{loc}"
        elif defref_id.startswith("defref_") and "_" in defref_id[7:]:
            base = defref_id[7:].split("=", 1)[0]
            p, loc = base.split("_", 1)
            concept = f"{p}:{loc}"
        self.auth_map[defref_id] = {
            "concept": concept,
            "dataType": info.get("data type", "").lower(),
        }


def _detect_scales(header_text):
    low = (header_text or "").lower()
    money_scale = 1.0
    if re.search(r"in\s+billions", low):
        money_scale = 1e9
    elif re.search(r"in\s+millions", low):
        money_scale = 1e6
    elif re.search(r"in\s+thousands", low):
        money_scale = 1e3

    share_scale = 1.0
    if re.search(r"shares\s+in\s+billions", low):
        share_scale = 1e9
    elif re.search(r"shares\s+in\s+millions", low):
        share_scale = 1e6
    elif re.search(r"shares\s+in\s+thousands", low):
        share_scale = 1e3
    return money_scale, share_scale


def _parse_dur_label(text):
    low = (text or "").lower()
    m = re.search(r"(\d+)\s*months?\s+ended", low)
    if m:
        return f"{int(m.group(1))}M"
    if "year ended" in low or "12 months" in low:
        return "12M"
    if "quarter ended" in low or "three months" in low:
        return "3M"
    if "nine months" in low:
        return "9M"
    if "six months" in low:
        return "6M"
    return ""


def parse_r_statement(html_text, is_balance=False):
    parser = _RTableParser()
    parser.feed(html_text)
    th_rows = [r for r in parser.rows if any(c["tag"] == "th" for c in r)]
    if not th_rows:
        return None

    tl_text = th_rows[0][0]["text"]
    money_scale, share_scale = _detect_scales(tl_text)

    col_durs, col_dates = [], []
    if len(th_rows) == 1:
        for c in th_rows[0][1:]:
            col_dates.append(parse_sec_date(c["text"]))
            col_durs.append("instant" if is_balance else (_parse_dur_label(c["text"]) or "12M"))
    else:
        row0 = th_rows[0][1:] if th_rows[0][0]["rowspan"] >= 2 or "tl" in th_rows[0][0]["class"] else th_rows[0]
        for c in row0:
            dur = _parse_dur_label(c["text"])
            for _ in range(c["colspan"]):
                col_durs.append(dur)
        row1 = th_rows[-1]
        if row1 and "tl" in row1[0]["class"]:
            row1 = row1[1:]
        for c in row1:
            col_dates.append(parse_sec_date(c["text"]))

    if not col_dates:
        return None

    parsed_rows = []
    for r in parser.rows:
        if any(c["tag"] == "th" for c in r):
            continue
        first = r[0]
        if "pl" not in first["class"] or not first["defref"]:
            continue
        defref = first["defref"]
        auth = parser.auth_map.get(defref, {})
        concept = auth.get("concept", "")
        if not concept and defref.startswith("defref_") and "_" in defref[7:]:
            p, loc = defref[7:].split("=", 1)[0].split("_", 1)
            concept = f"{p}:{loc}"
        dtype = auth.get("dataType", "")
        is_per_share = ("pershare" in dtype) or ("per share" in first["text"].lower()) or ("per common share" in first["text"].lower())
        is_shares = ("shares" in dtype) or ("weighted average" in first["text"].lower() and "share" in first["text"].lower())

        vals = {}
        num_cells = [c for c in r[1:] if "fn" not in c["class"] and "text" not in c["class"]]
        for idx, c in enumerate(num_cells):
            if idx >= len(col_dates):
                break
            raw_v = parse_r_num(c["text"])
            if raw_v is None:
                continue
            scale = 1.0 if is_per_share else (share_scale if is_shares else money_scale)
            dur = col_durs[idx] if idx < len(col_durs) else ("instant" if is_balance else "")
            vals[(dur, col_dates[idx])] = raw_v * scale

        if vals:
            parsed_rows.append({
                "label": first["text"], "concept": concept, "isDim": "=" in defref,
                "isPerShare": is_per_share, "isShares": is_shares, "vals": vals,
            })

    return {
        "headerText": tl_text, "moneyScale": money_scale, "shareScale": share_scale,
        "cols": list(zip(col_durs, col_dates)), "rows": parsed_rows,
    }


def locate_statement_rfiles(cik, accn, headers):
    cik_num = str(int(cik))
    base_url = f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn.replace('-', '')}"
    r = _sec_get(f"{base_url}/FilingSummary.xml", headers)
    if r.status_code != 200:
        return {}
    try:
        root = ET.fromstring(r.content)
    except Exception:
        return {}

    found = {}
    for rep in root.findall(".//Report"):
        if (rep.findtext("MenuCategory") or "").strip().lower() != "statements":
            continue
        short = (rep.findtext("ShortName") or "").strip()
        long_n = (rep.findtext("LongName") or "").strip()
        hfile = (rep.findtext("HtmlFileName") or "").strip()
        comb = f"{short} {long_n}".lower()
        if not hfile or "parenthetical" in comb:
            continue
        if "cash" not in found and "cash flow" in comb:
            found["cashflow"] = (hfile, f"{base_url}/{hfile}")
        elif "balance" not in found and any(k in comb for k in ("balance sheet", "financial position", "financial condition")):
            found["balance"] = (hfile, f"{base_url}/{hfile}")
        elif "income" not in found and any(k in comb for k in ("operations", "income", "earnings", "profit and loss")) and not any(x in comb for x in ("comprehensive", "equity", "stockholders", "shareholders", "cash")):
            found["income"] = (hfile, f"{base_url}/{hfile}")
    return found


LABEL_RULES = {
    "revenue": ({"us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax", "us-gaap:Revenues", "us-gaap:SalesRevenueNet", "us-gaap:RevenueFromContractWithCustomerIncludingAssessedTax"}, [r"^(total\s+)?(sales|revenues?|net sales|operating revenues?)(\s+and\s+other\s+revenues?)?$"], [r"cost of", r"deferred", r"receivable"]),
    "costOfRevenue": ({"us-gaap:CostOfRevenue", "us-gaap:CostOfGoodsAndServicesSold", "us-gaap:CostOfGoodsSold"}, [r"^costs?\s+(applicable\s+to\s+)?(sales|revenues?|goods\s+sold|products\s+sold)"], [r"gross", r"depreciation"]),
    "grossProfit": ({"us-gaap:GrossProfit"}, [r"^gross\s+(profit|margin|income)"], []),
    "rd": ({"us-gaap:ResearchAndDevelopmentExpense"}, [r"^research\s+and\s+development"], []),
    "sga": ({"us-gaap:SellingGeneralAndAdministrativeExpense"}, [r"^selling,\s*general\s+and\s+administrative"], []),
    "opInc": ({"us-gaap:OperatingIncomeLoss"}, [r"^(operating\s+income|income\s+\(loss\)\s+from\s+operations|operating\s+profit)"], [r"non.?operating", r"before"]),
    "consolidatedNetInc": ({"us-gaap:ProfitLoss"}, [r"^(consolidated\s+)?net\s+(income|earnings|loss)(\s+\(loss\))?$", r"^profit\s+of\s+consolidated"], [r"attributable\s+to", r"noncontrolling", r"per\s+share", r"comprehensive"]),
    "nciNetInc": ({"us-gaap:NetIncomeLossAttributableToNoncontrollingInterest", "us-gaap:NetIncomeLossAttributableToNonredeemableNoncontrollingInterest"}, [r"noncontrolling\s+interest", r"minority\s+interest"], [r"comprehensive", r"balance", r"equity", r"per\s+share"]),
    "netInc": ({"us-gaap:NetIncomeLoss", "us-gaap:NetIncomeLossAvailableToCommonStockholdersBasic"}, [r"net\s+(income|earnings|loss).{0,35}attributable\s+to\s+(?!noncontrolling)", r"^net\s+(income|earnings|loss)(\s+attributable\s+to\s+common)?$"], [r"noncontrolling", r"per\s+(common\s+)?share", r"comprehensive", r"before\s+"]),
    "basicEps": ({"us-gaap:EarningsPerShareBasic"}, [r"basic.*per\s+(common\s+)?share", r"per\s+(common\s+)?share.*basic"], [r"diluted", r"weighted", r"shares"]),
    "eps": ({"us-gaap:EarningsPerShareDiluted"}, [r"diluted.*per\s+(common\s+)?share", r"per\s+(common\s+)?share.*diluted"], [r"basic", r"weighted", r"shares"]),
    "cash": ({"us-gaap:CashAndCashEquivalentsAtCarryingValue", "us-gaap:CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents"}, [r"^cash\s+and\s+cash\s+equivalents$"], [r"restricted"]),
    "currentAssets": ({"us-gaap:AssetsCurrent"}, [r"^total\s+current\s+assets$"], []),
    "assets": ({"us-gaap:Assets"}, [r"^total\s+assets$"], [r"current"]),
    "currentLiabilities": ({"us-gaap:LiabilitiesCurrent"}, [r"^total\s+current\s+liabilities$"], []),
    "liabilities": ({"us-gaap:Liabilities"}, [r"^total\s+liabilities$"], [r"current", r"equity", r"stockholders", r"shareholders"]),
    "equity": ({"us-gaap:StockholdersEquity"}, [r"^total\s+.*(stockholders|shareholders|parent).{0,15}equity$"], [r"liabilities", r"noncontrolling", r"including"]),
    "nciEquity": ({"us-gaap:MinorityInterest"}, [r"^noncontrolling\s+interests?"], [r"total"]),
    "totalEquity": ({"us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"}, [r"^total\s+equity$"], [r"liabilities"]),
    "ocf": ({"us-gaap:NetCashProvidedByUsedInOperatingActivities", "us-gaap:NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"}, [r"net\s+cash\s+(provided\s+by|used\s+in)\s+operating\s+activities"], []),
    "capex": ({"us-gaap:PaymentsToAcquirePropertyPlantAndEquipment"}, [r"(capital\s+expenditures|additions\s+to\s+property)"], []),
    "icf": ({"us-gaap:NetCashProvidedByUsedInInvestingActivities", "us-gaap:NetCashProvidedByUsedInInvestingActivitiesContinuingOperations"}, [r"net\s+cash\s+(provided\s+by|used\s+in)\s+investing\s+activities"], []),
    "financingCf": ({"us-gaap:NetCashProvidedByUsedInFinancingActivities", "us-gaap:NetCashProvidedByUsedInFinancingActivitiesContinuingOperations"}, [r"net\s+cash\s+(provided\s+by|used\s+in)\s+financing\s+activities"], []),
}


def _find_matching_col(parsed_stmt, target_end, target_dur):
    if not parsed_stmt or not target_end:
        return None
    try:
        t_dt = datetime.strptime(target_end[:10], "%Y-%m-%d")
    except Exception:
        return None
    for dur, c_date in parsed_stmt["cols"]:
        if not c_date or (target_dur != "any" and dur and dur != target_dur):
            continue
        try:
            c_dt = datetime.strptime(c_date[:10], "%Y-%m-%d")
        except Exception:
            continue
        if abs((c_dt - t_dt).days) <= 7:
            return (dur, c_date)
    return None


def _match_row_in_r(parsed_stmt, mkey, cand_val, cand_tag, col_key):
    rows = [r for r in parsed_stmt["rows"] if not r["isDim"] and col_key in r["vals"]]
    if not rows:
        return None
    if cand_tag and cand_val is not None:
        for r in rows:
            if r["concept"] == cand_tag:
                rv = r["vals"][col_key]
                tol = max(abs(cand_val) * 0.015, parsed_stmt["moneyScale"] * 0.6)
                if abs(rv - cand_val) <= tol:
                    return r, rv
    rule = LABEL_RULES.get(mkey)
    if rule:
        tag_set, inc_pats, exc_pats = rule
        for r in rows:
            if r["concept"] in tag_set:
                return r, r["vals"][col_key]
        for r in rows:
            low = r["label"].lower()
            if any(re.search(ep, low) for ep in exc_pats):
                continue
            if any(re.search(ip, low) for ip in inc_pats):
                return r, r["vals"][col_key]
    if cand_tag:
        for r in rows:
            if r["concept"] == cand_tag:
                return r, r["vals"][col_key]
    return None


def verify_filings_against_r(cik, headers, out, target_filings):
    scope_map = {
        "netInc": "parent", "consolidatedNetInc": "consolidated", "nciNetInc": "nci",
        "equity": "parent", "nciEquity": "nci", "totalEquity": "consolidated",
    }
    for accn, form, fdate, rdate, is_q, period_targets in target_filings:
        rfiles = locate_statement_rfiles(cik, accn, headers)
        if not rfiles:
            continue
        parsed_stmts = {}
        for sname, (hfile, rurl) in rfiles.items():
            resp = _sec_get(rurl, headers)
            if resp.status_code == 200:
                ps = parse_r_statement(resp.text, is_balance=(sname == "balance"))
                if ps:
                    parsed_stmts[sname] = (hfile, rurl, ps)

        for p_key, p_end in period_targets:
            for sname in ("income", "balance", "cashflow"):
                if sname not in parsed_stmts:
                    continue
                hfile, rurl, ps = parsed_stmts[sname]
                dur_needed = "instant" if sname == "balance" else ("3M" if is_q else "12M")
                col_key = _find_matching_col(ps, p_end, dur_needed)
                if not col_key:
                    continue

                stmt_block = out["quarterly"][sname] if is_q else out[sname]
                cell_block = out["quarterly"]["cellMeta"][sname] if is_q else out["cellMeta"][sname]
                all_keys = set(stmt_block.keys()) | ({"consolidatedNetInc", "nciNetInc", "netInc"} if sname == "income" else ({"equity", "nciEquity", "totalEquity"} if sname == "balance" else set()))
                for mkey in list(all_keys):
                    cand_val = stmt_block.get(mkey, {}).get(p_key)
                    existing_cm = cell_block.get(mkey, {}).get(p_key, {})
                    cand_tag = existing_cm.get("t", "")
                    hit = _match_row_in_r(ps, mkey, cand_val, cand_tag, col_key)
                    if not hit:
                        continue
                    row_obj, r_val = hit
                    if cand_val is None or row_obj["concept"] != cand_tag or abs(r_val - cand_val) > max(abs(cand_val) * 0.015, ps["moneyScale"] * 0.6):
                        stmt_block.setdefault(mkey, {})[p_key] = r_val
                    unit_str = "USD / shares" if row_obj["isPerShare"] else ("shares" if row_obj["isShares"] else (
                        "USD ($ in Millions)" if ps["moneyScale"] == 1e6 else ("USD ($ in Thousands)" if ps["moneyScale"] == 1e3 else "USD")
                    ))
                    cell_block.setdefault(mkey, {})[p_key] = {
                        "s": "R",
                        "t": row_obj["concept"] or cand_tag,
                        "l": row_obj["label"],
                        "scope": scope_map.get(mkey, "standard"),
                        "v": "verified",
                        "u": unit_str,
                        "rFile": hfile,
                        "rUrl": rurl,
                    }
