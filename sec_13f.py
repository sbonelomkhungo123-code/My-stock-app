import json
import os
import re
import statistics
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
import requests

from sec_edgar import get_sec_headers

INVESTORS = [
    {"id": "berkshire", "name": "Berkshire Hathaway Inc.", "manager": "Warren Buffett / Greg Abel", "ciks": ["0001067983"], "style": "Value / Compounders"},
    {"id": "pabrai", "name": "Dalal Street LLC", "manager": "Mohnish Pabrai", "ciks": ["0001549575"], "style": "Concentrated Deep Value"},
    {"id": "himalaya", "name": "Himalaya Capital Management", "manager": "Li Lu", "ciks": ["0001709323"], "style": "Long-Term Value"},
    {"id": "pershing", "name": "Pershing Square", "manager": "Bill Ackman", "ciks": ["0002026053", "0001336528"], "style": "Concentrated Activist Quality"},
    {"id": "baupost", "name": "Baupost Group LLC", "manager": "Seth Klarman", "ciks": ["0001061768"], "style": "Margin-of-Safety Value"},
    {"id": "scion", "name": "Scion Asset Management", "manager": "Michael Burry", "ciks": ["0001649339"], "style": "Contrarian / Deep Value"},
    {"id": "fundsmith", "name": "Fundsmith LLP", "manager": "Terry Smith", "ciks": ["0001569205"], "style": "Quality Compounders"},
    {"id": "tci", "name": "TCI Fund Management Ltd", "manager": "Chris Hohn", "ciks": ["0001647251"], "style": "Concentrated Quality"},
    {"id": "appaloosa", "name": "Appaloosa LP", "manager": "David Tepper", "ciks": ["0001656456"], "style": "Opportunistic Macro & Value"},
    {"id": "akre", "name": "Akre Capital Management", "manager": "Chuck Akre / John Neff", "ciks": ["0001112520"], "style": "Compounding Machines"},
    {"id": "thirdpoint", "name": "Third Point LLC", "manager": "Dan Loeb", "ciks": ["0001040273"], "style": "Event-Driven / Activist"},
    {"id": "oaktree", "name": "Oaktree Capital Management", "manager": "Howard Marks", "ciks": ["0000949509"], "style": "Distressed & Value"},
    {"id": "duquesne", "name": "Duquesne Family Office", "manager": "Stanley Druckenmiller", "ciks": ["0001536411"], "style": "Macro & Growth"},
    {"id": "valleyforge", "name": "Valley Forge Capital", "manager": "Dev Kantesaria", "ciks": ["0001697868"], "style": "Predictable Compounders"},
]

CUSIP_TICKER_OVERRIDES = {
    "037833100": "AAPL", "594918104": "MSFT", "67066G104": "NVDA", "02079K305": "GOOGL",
    "02079K107": "GOOG", "023135106": "AMZN", "30303M102": "META", "88160R101": "TSLA",
    "084670702": "BRK-B", "084670108": "BRK-A", "025816109": "AXP", "191216100": "KO",
    "060505104": "BAC", "166764100": "CVX", "674599105": "OXY", "615369105": "MCO",
    "H1467J104": "CB", "874039100": "TSM", "01609W102": "BABA", "722304102": "PDD",
    "76131D103": "QSR", "112585104": "BN", "92826C839": "V", "57636Q104": "MA",
    "90353T100": "UBER", "369604301": "GE", "78409V104": "SPGI", "595112103": "MU",
}


def _norm_name(s):
    s = re.sub(r"[^A-Z0-9 ]", " ", (s or "").upper())
    s = re.sub(r"\b(INC|INCORPORATED|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLC|LP|LLC|NV|SA|AG|SPA|THE|HOLDINGS|HLDGS|GROUP|DEL|DE|CL|CLASS|COM|COMMON|STOCK|SHS|ORD|ADS|SPONSORED|ADR|NEW|SER|A|B|C)\b", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _build_name_lookup(sec_directory):
    by_name = {}
    for tick, info in (sec_directory or {}).items():
        n = _norm_name(info.get("name", ""))
        if n and n not in by_name:
            by_name[n] = tick
    return by_name


def _sec_get(url, headers, timeout=25):
    time.sleep(0.12)
    r = requests.get(url, headers=headers, timeout=timeout)
    if r.status_code == 429:
        time.sleep(2.5)
        r = requests.get(url, headers=headers, timeout=timeout)
    return r


def _date_to_quarter(date_str):
    try:
        dt = datetime.strptime(date_str[:10], "%Y-%m-%d")
        q = (dt.month - 1) // 3 + 1
        return f"{dt.year}-Q{q}"
    except Exception:
        return date_str[:7]


def _get_13f_filings_for_cik(cik, headers):
    r = _sec_get(f"https://data.sec.gov/submissions/CIK{cik}.json", headers)
    if r.status_code != 200:
        return []
    sub = r.json()
    rec = sub.get("filings", {}).get("recent", {})
    forms, accns = rec.get("form", []), rec.get("accessionNumber", [])
    fdates, rdates, docs = rec.get("filingDate", []), rec.get("reportDate", []), rec.get("primaryDocument", [])
    cik_num = str(int(cik))
    out = []
    for i in range(min(len(forms), len(accns))):
        form = str(forms[i] or "").upper()
        if form not in ("13F-HR", "13F-HR/A"):
            continue
        accn = accns[i]
        rdate = rdates[i] if i < len(rdates) else ""
        fdate = fdates[i] if i < len(fdates) else ""
        doc = docs[i] if i < len(docs) else ""
        if not rdate:
            continue
        out.append({
            "cik": cik,
            "cikNum": cik_num,
            "accn": accn,
            "form": form,
            "isAmendment": form.endswith("/A"),
            "filingDate": fdate,
            "reportDate": rdate,
            "quarter": _date_to_quarter(rdate),
            "coverUrl": f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn.replace('-', '')}/{doc}" if doc else "",
        })
    return out


def _find_infotable_xml(cik_num, accn, headers):
    base = f"https://www.sec.gov/Archives/edgar/data/{cik_num}/{accn.replace('-', '')}"
    r = _sec_get(f"{base}/index.json", headers)
    if r.status_code != 200:
        return None, None
    items = r.json().get("directory", {}).get("item", [])
    xmls = [it["name"] for it in items if it.get("name", "").lower().endswith(".xml") and "primary_doc" not in it["name"].lower()]
    xmls.sort(key=lambda n: (0 if any(k in n.lower() for k in ("info", "table", "13f")) else 1, n))
    for name in xmls:
        xurl = f"{base}/{name}"
        xr = _sec_get(xurl, headers)
        if xr.status_code == 200 and b"informationtable" in xr.content.lower():
            return xurl, xr.content
    return None, None


def _parse_infotable_xml(xml_bytes, name_lookup):
    try:
        root = ET.fromstring(xml_bytes)
    except Exception:
        return []

    raw_rows = []
    for elem in root.iter():
        if elem.tag.split("}")[-1].lower() != "infotable":
            continue
        rec = {}
        for child in elem:
            t = child.tag.split("}")[-1].lower()
            if t == "shrsorprnamt":
                for sub in child:
                    st = sub.tag.split("}")[-1].lower()
                    rec[st] = (sub.text or "").strip()
            else:
                rec[t] = (child.text or "").strip()
        cusip = (rec.get("cusip") or "").strip().upper()
        if not cusip:
            continue
        try:
            val = float((rec.get("value") or "0").replace(",", ""))
            shares = float((rec.get("sshprnamt") or "0").replace(",", ""))
        except Exception:
            continue
        if shares <= 0 and val <= 0:
            continue
        put_call = (rec.get("putcall") or "").strip().upper()
        sh_type = (rec.get("sshprnamttype") or "SH").strip().upper()
        issuer = (rec.get("nameofissuer") or "").strip()
        raw_rows.append({
            "cusip": cusip, "issuer": issuer, "title": (rec.get("titleofclass") or "").strip(),
            "value": val, "shares": shares, "shType": sh_type, "putCall": put_call,
        })

    if not raw_rows:
        return []

    # Aggregate multi-line rows (same cusip + putCall)
    agg = {}
    for r in raw_rows:
        k = (r["cusip"], r["putCall"])
        if k not in agg:
            agg[k] = dict(r)
        else:
            agg[k]["value"] += r["value"]
            agg[k]["shares"] += r["shares"]

    rows = list(agg.values())
    # Auto-detect $1,000s vs $1s reporting scale via implied share price across SH common stock lines
    ratios = [r["value"] / r["shares"] for r in rows if r["shType"] == "SH" and not r["putCall"] and r["shares"] > 0 and r["value"] > 0]
    scale = 1000.0 if (ratios and statistics.median(ratios) < 1.5) else 1.0

    for r in rows:
        r["value"] = round(r["value"] * scale, 2)
        ticker = CUSIP_TICKER_OVERRIDES.get(r["cusip"]) or name_lookup.get(_norm_name(r["issuer"])) or ""
        r["ticker"] = ticker

    total_val = sum(r["value"] for r in rows)
    for r in rows:
        r["weight"] = round((r["value"] / total_val) * 100, 2) if total_val > 0 else 0.0
    rows.sort(key=lambda x: -x["value"])
    return rows


def _attach_qoq_changes(quarters_chron):
    for i, q in enumerate(quarters_chron):
        if i == 0:
            for h in q["holdings"]:
                h["status"] = "held"
                h["prevShares"] = None
                h["sharesDiff"] = None
                h["sharesPct"] = None
            q["exited"] = []
            continue

        prev_map = {(h["cusip"], h["putCall"]): h for h in quarters_chron[i - 1]["holdings"]}
        cur_keys = set()
        for h in q["holdings"]:
            k = (h["cusip"], h["putCall"])
            cur_keys.add(k)
            p = prev_map.get(k)
            if not p:
                h["status"] = "new"
                h["prevShares"] = 0
                h["sharesDiff"] = h["shares"]
                h["sharesPct"] = None
            else:
                ps = p["shares"]
                diff = h["shares"] - ps
                h["prevShares"] = ps
                h["sharesDiff"] = diff
                h["sharesPct"] = round((diff / ps) * 100, 2) if ps > 0 else None
                if diff > 0:
                    h["status"] = "increased"
                elif diff < 0:
                    h["status"] = "reduced"
                else:
                    h["status"] = "unchanged"

        exited = []
        for k, p in prev_map.items():
            if k not in cur_keys:
                exited.append({
                    "cusip": p["cusip"], "issuer": p["issuer"], "ticker": p.get("ticker", ""),
                    "title": p.get("title", ""), "putCall": p["putCall"], "shType": p.get("shType", "SH"),
                    "shares": 0, "prevShares": p["shares"], "sharesDiff": -p["shares"], "sharesPct": -100.0,
                    "value": 0, "prevValue": p["value"], "weight": 0.0, "status": "exited",
                })
        exited.sort(key=lambda x: -x.get("prevValue", 0))
        q["exited"] = exited


def build_13f_database(sec_directory, out_dir="data", max_quarters=6):
    inv_dir = os.path.join(out_dir, "investors")
    os.makedirs(inv_dir, exist_ok=True)
    headers = get_sec_headers()
    name_lookup = _build_name_lookup(sec_directory)
    index_rows = []

    for inv in INVESTORS:
        try:
            by_rdate = {}
            for cik in inv["ciks"]:
                for f in _get_13f_filings_for_cik(cik, headers):
                    rd = f["reportDate"]
                    prev = by_rdate.get(rd)
                    if not prev or f["filingDate"] > prev["filingDate"]:
                        by_rdate[rd] = f

            latest_filings = sorted(by_rdate.values(), key=lambda x: x["reportDate"])[-max_quarters:]
            quarters = []
            for f in latest_filings:
                xurl, xbytes = _find_infotable_xml(f["cikNum"], f["accn"], headers)
                if not xbytes:
                    continue
                rows = _parse_infotable_xml(xbytes, name_lookup)
                if not rows:
                    continue
                tot_val = sum(r["value"] for r in rows)
                top5 = round(sum(r["weight"] for r in rows[:5]), 2)
                top10 = round(sum(r["weight"] for r in rows[:10]), 2)
                quarters.append({
                    "quarter": f["quarter"],
                    "reportDate": f["reportDate"],
                    "filingDate": f["filingDate"],
                    "form": f["form"],
                    "isAmendment": f["isAmendment"],
                    "cik": f["cik"],
                    "filingUrl": f["coverUrl"] or xurl,
                    "xmlUrl": xurl,
                    "totalValue": round(tot_val, 2),
                    "positionsCount": len(rows),
                    "top5Pct": top5,
                    "top10Pct": top10,
                    "holdings": rows,
                })

            if not quarters:
                continue
            _attach_qoq_changes(quarters)
            lq = quarters[-1]
            payload = {
                "id": inv["id"],
                "name": inv["name"],
                "manager": inv["manager"],
                "style": inv["style"],
                "ciks": inv["ciks"],
                "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "quarters": quarters,
            }
            with open(os.path.join(inv_dir, f"{inv['id']}.json"), "w", encoding="utf-8") as fp:
                json.dump(payload, fp, allow_nan=False, separators=(",", ":"))

            top_tickers = [h["ticker"] or h["issuer"][:12] for h in lq["holdings"][:5]]
            index_rows.append({
                "id": inv["id"], "name": inv["name"], "manager": inv["manager"], "style": inv["style"],
                "cik": lq["cik"], "latestQuarter": lq["quarter"], "reportDate": lq["reportDate"],
                "filingDate": lq["filingDate"], "form": lq["form"], "totalValue": lq["totalValue"],
                "positionsCount": lq["positionsCount"], "top5Pct": lq["top5Pct"], "top10Pct": lq["top10Pct"],
                "topHoldings": top_tickers,
                "newCount": sum(1 for h in lq["holdings"] if h.get("status") == "new"),
                "exitedCount": len(lq.get("exited", [])),
            })
            print(f"13F OK: {inv['name']} ({lq['quarter']}, {lq['positionsCount']} pos, ${lq['totalValue']/1e9:.2f}B)")
        except Exception as e:
            print("ERR 13F:", inv["id"], e)

    with open(os.path.join(out_dir, "investors_index.json"), "w", encoding="utf-8") as fp:
        json.dump(index_rows, fp, allow_nan=False, separators=(",", ":"))
    print(f"13F Done: {len(index_rows)} investors saved.")
