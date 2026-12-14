function renderActiveSection(data) {
  const stage = document.getElementById("sectionStage");
  Object.keys(activeCharts).forEach(destroyChart);
  switch (activeSection) {
    case "overview":   renderSectionOverview(stage, data); break;
    case "financials": renderSectionFinancials(stage, data); break;
    case "ratios":     renderSectionRatios(stage, data); break;
    case "quality":    renderSectionQuality(stage, data); break;
    case "management": renderSectionManagement(stage, data); break;
    case "risks":      renderSectionRisks(stage, data); break;
    case "valuation":  renderSectionValuation(stage, data); break;
    case "comparison": renderSectionComparison(stage, data); break;
    case "notes":      renderSectionNotes(stage); break;
  }
}

/* SECTION 1: OVERVIEW */
function renderSectionOverview(stage, data) {
  const tvSym = getTvSymbol(currentStock);
  let snapHtml = "";
  if (data && data.years && data.years.length) {
    const yrs = data.years, latest = yrs[yrs.length - 1];
    const rev = data.income?.revenue?.[latest], net = data.income?.netInc?.[latest];
    const fcf = data.cashflow?.fcf?.[latest], cash = data.balance?.cashAndStInv?.[latest];
    const debt = data.balance?.debt?.[latest], cRev5 = calcCagr(data.income?.revenue, yrs, 5);
    snapHtml = `
      <div class="card">
        <div class="section-head"><h3 class="section-label">Key Financial Snapshot (FY ${esc(latest)})</h3><span class="badge">${esc(data.source)}</span></div>
        <div class="stats-grid">
          <div class="stat-box"><span>Revenue</span><strong class="num">${formatMoney(rev, data.currency)}</strong></div>
          <div class="stat-box"><span>Net Income (Parent)</span><strong class="num ${net < 0 ? "neg" : ""}">${formatMoney(net, data.currency)}</strong></div>
          <div class="stat-box"><span>Free Cash Flow</span><strong class="num ${fcf < 0 ? "neg" : ""}">${formatMoney(fcf, data.currency)}</strong></div>
          <div class="stat-box"><span>5Y Rev Growth</span><strong class="num ${cRev5 != null ? (cRev5 >= 0 ? "pos" : "neg") : ""}">${cRev5 != null ? `${cRev5 >= 0 ? "+" : ""}${cRev5.toFixed(1)}%/yr` : "—"}</strong></div>
          <div class="stat-box"><span>Cash &amp; ST Inv.</span><strong class="num">${formatMoney(cash, data.currency)}</strong></div>
          <div class="stat-box"><span>Total Debt</span><strong class="num">${formatMoney(debt, data.currency)}</strong></div>
          <div class="stat-box"><span>Currency</span><strong>${esc(data.currency)}</strong></div>
          <div class="stat-box"><span>History Depth</span><strong class="num">${yrs.length} Years</strong></div>
        </div>
      </div>`;
  }
  stage.innerHTML = `
    <div class="card"><div class="section-head"><h3 class="section-label">Price Action &amp; Chart</h3></div><div class="widget-box" id="ovChartBox" style="margin-top:0;"></div></div>
    ${snapHtml}
    <div class="card"><div class="section-head"><h3 class="section-label">Company Profile</h3></div><div class="widget-box" id="ovProfileBox" style="margin-top:0;"></div></div>`;
  mountTradingViewWidget(document.getElementById("ovChartBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js", {
    symbols: [[currentStock.name || currentStock.ticker, `${tvSym}|12M`]],
    chartOnly: false, width: "100%", height: 410, locale: "en", colorTheme: "dark",
    autosize: false, showVolume: true, scalePosition: "right", scaleMode: "Normal",
    changeMode: "price-and-percent", chartType: "area", isTransparent: true
  });
  mountTradingViewWidget(document.getElementById("ovProfileBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js", {
    width: "100%", height: 420, isTransparent: true, colorTheme: "dark", symbol: tvSym, locale: "en"
  });
}

/* SECTION 2: FINANCIALS */
function renderSectionFinancials(stage, data) {
  const tmplNames = { bank: "Banking / Financial", insurance: "Insurance", reit: "REIT / Real Estate", standard: "Standard Corporate" };
  const tmplLabel = data?.industryTemplate ? (tmplNames[data.industryTemplate] || "Standard Corporate") : "";
  stage.innerHTML = `
    <div class="card">
      <div class="controls-row">
        <div class="mini-pills">
          <button class="mini-pill ${finFreq === "annual" ? "active" : ""}" id="freqAnnualBtn">Annual</button>
          <button class="mini-pill ${finFreq === "quarterly" ? "active" : ""}" id="freqQuarterlyBtn">Quarterly</button>
          <button class="mini-pill ${finFreq === "tv" ? "active" : ""}" id="freqTvBtn">TradingView 5Y</button>
        </div>
        ${tmplLabel ? `<span class="badge">${esc(tmplLabel)}</span>` : ""}
      </div>
      <div id="finStatementSeg" class="seg-bar ${finFreq === "tv" ? "hidden" : ""}">
        <button class="seg-btn ${activeStmt === "income" ? "active" : ""}" data-stmt="income">📄 Income Statement</button>
        <button class="seg-btn ${activeStmt === "balance" ? "active" : ""}" data-stmt="balance">⚖️ Balance Sheet</button>
        <button class="seg-btn ${activeStmt === "cashflow" ? "active" : ""}" data-stmt="cashflow">💵 Cash Flow</button>
      </div>
      <div id="finBody"></div>
    </div>`;
  document.getElementById("freqAnnualBtn").onclick = () => { finFreq = "annual"; selectedCell = null; renderSectionFinancials(stage, data); };
  document.getElementById("freqQuarterlyBtn").onclick = () => { finFreq = "quarterly"; selectedCell = null; renderSectionFinancials(stage, data); };
  document.getElementById("freqTvBtn").onclick = () => { finFreq = "tv"; renderSectionFinancials(stage, data); };
  stage.querySelectorAll("[data-stmt]").forEach(b => { b.onclick = () => { activeStmt = b.dataset.stmt; selectedCell = null; renderSectionFinancials(stage, data); }; });

  const body = document.getElementById("finBody");
  if (finFreq === "tv") {
    body.innerHTML = `<div class="widget-box" id="tvFinWidget" style="margin-top:0;"></div>`;
    mountTradingViewWidget(document.getElementById("tvFinWidget"), "https://s3.tradingview.com/external-embedding/embed-widget-financials.js", {
      isTransparent: true, displayMode: "regular", width: "100%", height: 740, colorTheme: "dark", symbol: getTvSymbol(currentStock), locale: "en"
    });
    return;
  }
  if (finFreq === "quarterly") {
    if (data && data.quarterly && data.quarterly.periods && data.quarterly.periods.length) {
      renderStatementWorkspace(body, {
        ...data, years: data.quarterly.periods,
        income: data.quarterly.income || {}, balance: data.quarterly.balance || {}, cashflow: data.quarterly.cashflow || {},
        meta: data.quarterly.meta || {}, cellMeta: data.quarterly.cellMeta || {}, filings: data.quarterly.filings || {},
        periodEnds: data.quarterly.periodEnds || data.periodEnds || {}
      }, true);
    } else {
      body.innerHTML = `<div class="info-banner">Cached quarterly filings aren't in <code>data/${esc(getFileSlug(currentStock))}.json</code> yet. Showing live TradingView Financials below.</div><div class="widget-box" id="tvQuarterlyFallback" style="margin-top:0;"></div>`;
      mountTradingViewWidget(document.getElementById("tvQuarterlyFallback"), "https://s3.tradingview.com/external-embedding/embed-widget-financials.js", {
        isTransparent: true, displayMode: "regular", width: "100%", height: 720, colorTheme: "dark", symbol: getTvSymbol(currentStock), locale: "en"
      });
    }
    return;
  }
  if (!data || !data.years || !data.years.length) {
    body.innerHTML = `<div class="loading-msg">Statements for <strong>${esc(currentStock.ticker)}</strong> aren't pre-loaded in <code>data/</code> yet.<br><br>• Tap <strong>TradingView 5Y</strong> above for live financial statements.<br>• Or run GitHub <strong>Actions → Update Financial Statements</strong> with <code>${esc(currentStock.market === "JSE" ? currentStock.ticker + ".JO" : currentStock.ticker)}</code>.</div>`;
    return;
  }
  renderStatementWorkspace(body, data, false);
}

function enrichEbitda(data) {
  const inc = { ...(data.income || {}) }, meta = { ...(data.meta?.income || {}) }, cf = data.cashflow || {};
  const ebitda = { ...(inc.ebitda || {}) }, ebMeta = { ...(meta.ebitda || {}) };
  (data.years || []).forEach(y => {
    if (ebitda[y] == null) {
      const op = inc.opInc?.[y], da = inc.da?.[y] ?? cf.daCf?.[y];
      if (op != null && da != null) { ebitda[y] = op + da; ebMeta[y] = "C"; }
    }
  });
  inc.ebitda = ebitda; meta.ebitda = ebMeta;
  return { inc, ebMeta };
}

function computeTtmValue(data, stmtName, def, qSlice) {
  if (!qSlice || qSlice.length < 4) return null;
  const qStmt = data.quarterly?.[stmtName] || {};
  const getQVal = (k, qk) => {
    if (k === "ebitda" && qStmt.ebitda?.[qk] == null) {
      const op = data.quarterly?.income?.opInc?.[qk], da = data.quarterly?.income?.da?.[qk] ?? data.quarterly?.cashflow?.daCf?.[qk];
      return (op != null && da != null) ? op + da : null;
    }
    return qStmt[k]?.[qk] ?? null;
  };
  const latestQ = qSlice[qSlice.length - 1];
  if (stmtName === "balance" || def.isShares) return getQVal(def.key, latestQ);
  if (def.perShare) {
    const netSum = qSlice.reduce((a, qk) => { const v = getQVal("netInc", qk); return (a == null || v == null) ? null : a + v; }, 0);
    const sh = data.quarterly?.income?.[def.key === "basicEps" ? "basicShares" : "dilutedShares"]?.[latestQ];
    if (netSum != null && sh > 0) return netSum / sh;
    return qSlice.reduce((a, qk) => { const v = getQVal(def.key, qk); return (a == null || v == null) ? null : a + v; }, 0);
  }
  return qSlice.reduce((a, qk) => { const v = getQVal(def.key, qk); return (a == null || v == null) ? null : a + v; }, 0);
}

function renderStatementWorkspace(container, data, isQuarterly) {
  const allDefs = STMT_METRICS[activeStmt];
  let stmtData = data[activeStmt] || {}, stmtMeta = data.meta?.[activeStmt] || {};
  const stmtCellMeta = data.cellMeta?.[activeStmt] || {};
  if (activeStmt === "income") {
    const enr = enrichEbitda(data);
    stmtData = enr.inc;
    stmtMeta = { ...stmtMeta, ebitda: enr.ebMeta };
  }
  if (!allDefs.some(d => d.key === selectedMetricKey)) selectedMetricKey = allDefs[0].key;
  if (activeStmt !== "income") compareRevNet = false;

  const stmtYears = (data.years || []).filter(y => allDefs.some(d => stmtData[d.key]?.[y] != null));
  if (!stmtYears.length) { container.innerHTML = `<div class="loading-msg">No ${activeStmt} data available for ${esc(data.ticker)}.</div>`; return; }

  const displayYears = yearRange >= 90 ? stmtYears : stmtYears.slice(-yearRange);
  const activeDef = allDefs.find(d => d.key === selectedMetricKey) || allDefs[0];
  const series = stmtData[activeDef.key] || {};
  const validYrs = stmtYears.filter(y => series[y] != null);
  const latestYr = validYrs[validYrs.length - 1], latestVal = latestYr ? series[latestYr] : null;
  if (!selectedCell || !allDefs.some(d => d.key === selectedCell.key) || (selectedCell.yr !== "TTM" && !stmtYears.includes(selectedCell.yr))) {
    selectedCell = { key: activeDef.key, yr: latestYr || displayYears[displayYears.length - 1] };
  }

  const chartDefs = allDefs.filter(d => d.core || d.key === activeDef.key || Object.keys(stmtData[d.key] || {}).length > 0).slice(0, 8);
  const tableDefs = expandStmtLines ? allDefs : allDefs.filter(d => d.core || d.key === selectedCell.key);

  const fmtC = v => v == null ? { t: "—", c: "" } : { t: `${v >= 0 ? "+" : ""}${v.toFixed(1)}%/yr`, c: v >= 0 ? "pos" : "neg" };
  const f5 = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 5));
  const f10 = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 10));
  const fAll = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 99));

  const metricPills = chartDefs.map(d => `<button class="mini-pill ${!compareRevNet && d.key === activeDef.key ? "active" : ""}" data-metric="${d.key}">${esc(d.label)}</button>`).join("")
    + (activeStmt === "income" ? `<button class="mini-pill ${compareRevNet ? "active" : ""}" id="cmpRevNetBtn">Rev vs Net Inc</button>` : "");
  const rangeOptions = [{ n: 5, l: isQuarterly ? "5Q" : "5Y" }, { n: 10, l: isQuarterly ? "10Q" : "10Y" }, { n: 15, l: isQuarterly ? "15Q" : "15Y" }, { n: 99, l: `All (${stmtYears.length})` }]
    .map(r => `<button class="mini-pill ${yearRange === r.n ? "active" : ""}" data-range="${r.n}">${r.l}</button>`).join("");

  const qPeriods = data.quarterly?.periods || [];
  const hasTtm = !isQuarterly && qPeriods.length >= 4;
  const qLatest4 = hasTtm ? qPeriods.slice(-4) : null;
  const qPrev4 = (!isQuarterly && qPeriods.length >= 8) ? qPeriods.slice(-8, -4) : null;
  const tableCols = hasTtm ? ["TTM", ...[...displayYears].reverse()] : [...displayYears].reverse();

  const getCell = (def, col) => {
    if (col === "TTM") {
      const val = computeTtmValue(data, activeStmt, def, qLatest4);
      const prev = qPrev4 ? computeTtmValue(data, activeStmt, def, qPrev4) : null;
      const yoy = (val != null && prev != null && Math.abs(prev) > 0) ? ((val - prev) / Math.abs(prev)) * 100 : null;
      return { val, prov: val == null ? "U" : "C", yoy, cm: null };
    }
    const val = stmtData[def.key]?.[col] ?? null;
    const cm = stmtCellMeta[def.key]?.[col] || null;
    const prov = val == null ? "U" : (cm?.s || stmtMeta[def.key]?.[col] || "R");
    let prevCol = null;
    if (isQuarterly) {
      const m = col.match(/^(\d{4})-(Q\d)$/);
      if (m) prevCol = `${Number(m[1]) - 1}-${m[2]}`;
    } else {
      const idx = stmtYears.indexOf(col);
      if (idx > 0 && Number(col) - Number(stmtYears[idx - 1]) === 1) prevCol = stmtYears[idx - 1];
    }
    const prevVal = prevCol ? (stmtData[def.key]?.[prevCol] ?? null) : null;
    const yoy = (val != null && prevVal != null && Math.abs(prevVal) > 0) ? ((val - prevVal) / Math.abs(prevVal)) * 100 : null;
    return { val, prov, yoy, cm };
  };

  const selDef = allDefs.find(d => d.key === selectedCell.key) || activeDef;
  const selCell = getCell(selDef, selectedCell.yr);
  const cm = selCell.cm;
  const selProvWord = selCell.prov === "R" ? "Reported" : (selCell.prov === "C" ? "Calculated" : "Unavailable");
  const verStatus = selectedCell.yr === "TTM" ? "calculated" : (cm?.v || (selCell.prov === "C" ? "calculated" : "unverified"));
  const verLabel = verStatus === "verified" ? "Verified ✓ (Matches SEC Filing)" : (verStatus === "calculated" ? "Calculated (Derived)" : "Unverified ⚠ (Not matched to R-file)");
  const scopeMap = { parent: "Attributable to Parent Shareholders", consolidated: "Consolidated Total", nci: "Attributable to Noncontrolling Interests", standard: "Consolidated / Standard" };
  const scopeText = scopeMap[cm?.scope] || "Standard";
  const lineItemLabel = (cm?.l && cm.l !== selDef.key) ? cm.l : selDef.label;
  const periodEnd = selectedCell.yr === "TTM" ? `Ending ${data.quarterly?.periodEnds?.[qLatest4[3]] || qLatest4[3]}` : (data.periodEnds?.[selectedCell.yr] || `${isQuarterly ? "" : "FY "}${selectedCell.yr}`);
  const filing = selectedCell.yr === "TTM" ? null : (data.filings?.[selectedCell.yr] || null);
  const xbrlTag = selectedCell.yr === "TTM" ? `Calculated: Sum/Latest of ${qLatest4.join(", ")}` : (cm?.t || (selDef.key === "ebitda" && !data.tags?.ebitda ? "Calculated: Operating Income + D&A" : (data.tags?.[selDef.key] || data.source)));
  const unitDisplay = cm?.u || data.unitsNote || data.currency;
  const valInfo = data.validation;
  const valBadge = valInfo ? (valInfo.badgeLabel || (valInfo.status === "pass" ? "All Passed" : (valInfo.status === "unverified" ? "Unverified" : `${valInfo.warnings} Flagged`))) : "";
  const valBadgeCls = valInfo ? (valInfo.status === "pass" ? "ok" : (valInfo.status === "unverified" ? "high" : "warn")) : "warn";

  container.innerHTML = `
    <div class="controls-row"><div class="mini-pills">${metricPills}</div></div>
    <div class="controls-row">
      <div class="mini-pills">${rangeOptions}</div>
      <div class="mini-pills">
        ${!compareRevNet ? `<button class="mini-pill ${showYoYLine ? "active" : ""}" id="yoyBtn">YoY Growth %</button>` : ""}
        <button class="mini-pill ${expandStmtLines ? "active" : ""}" id="expandLinesBtn">${expandStmtLines ? `Compact` : `Detailed (${allDefs.length})`}</button>
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-box"><span>Latest (${esc(latestYr || "—")})</span><strong class="num">${formatMetricVal(latestVal, data.currency, activeDef)}</strong></div>
      <div class="stat-box"><span>5Y CAGR</span><strong class="num ${f5.c}">${f5.t}</strong></div>
      <div class="stat-box"><span>10Y CAGR</span><strong class="num ${f10.c}">${f10.t}</strong></div>
      <div class="stat-box"><span>Full (${stmtYears.length}${isQuarterly ? "Q" : "Y"})</span><strong class="num ${fAll.c}">${fAll.t}</strong></div>
    </div>
    <div class="chart-wrap"><canvas id="stmtChartCanvas"></canvas></div>
    <div class="section-head" style="margin-top:14px;">
      <span class="section-label">Statement Table • Values &amp; YoY %</span>
      <span style="font-size:11px;color:var(--muted);"><span class="prov-tag prov-r">R</span> Reported · <span class="prov-tag prov-c">C</span> Calc</span>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Line Item</th>${tableCols.map(c => {
        const sub = c === "TTM" ? "Last 4Q" : (data.periodEnds?.[c] || "");
        return `<th>${c === "TTM" ? "TTM" : (isQuarterly ? esc(c) : `FY ${esc(c)}`)}${sub ? `<span class="th-sub">${esc(sub)}</span>` : ""}</th>`;
      }).join("")}</tr></thead>
      <tbody>${tableDefs.map(d => `<tr class="${d.highlight ? "row-hi" : ""}"><td>${esc(d.label)}</td>${tableCols.map(c => {
        const cell = getCell(d, c);
        const isSel = selectedCell.key === d.key && selectedCell.yr === c;
        const badge = cell.val == null ? `<span class="prov-tag prov-u">Unavail</span>` : `<span class="prov-tag ${cell.prov === "C" ? "prov-c" : "prov-r"}">${cell.prov}</span>`;
        const yoyHtml = cell.yoy != null ? `<span class="cell-yoy ${cell.yoy >= 0 ? "pos" : "neg"}">${cell.yoy >= 0 ? "+" : ""}${cell.yoy.toFixed(2)}%</span>` : "";
        return `<td class="val-cell num ${isSel ? "selected" : ""}" data-cell-key="${d.key}" data-cell-yr="${esc(c)}">${cell.val == null ? "—" : formatMetricVal(cell.val, data.currency, d)}${badge}${yoyHtml}</td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table></div>
    <div class="verify-card">
      <div class="verify-title">🔍 Source Verification: ${esc(selDef.label)} (${selectedCell.yr === "TTM" ? "TTM" : (isQuarterly ? esc(selectedCell.yr) : `FY ${esc(selectedCell.yr)}`)})</div>
      <div class="verify-grid">
        <div class="verify-item"><span>Verification Status</span><strong class="${verStatus === "verified" ? "pos" : (verStatus === "unverified" ? "warn" : "")}">${esc(verLabel)}</strong></div>
        <div class="verify-item"><span>Data Status &amp; Scope</span><strong>${esc(selProvWord)} • ${esc(scopeText)}</strong></div>
        <div class="verify-item full"><span>Exact Financial Statement Line Item</span><strong>${esc(lineItemLabel)}</strong></div>
        <div class="verify-item"><span>Original Reported Amount</span><strong class="num">${formatExactMetric(selCell.val, data.currency, selDef)}</strong></div>
        <div class="verify-item"><span>Currency &amp; Units</span><strong>${esc(unitDisplay)}</strong></div>
        <div class="verify-item"><span>Reporting Period</span><strong>${esc(selectedCell.yr === "TTM" ? "TTM" : (isQuarterly ? selectedCell.yr : `FY ${selectedCell.yr}`))} (${esc(periodEnd)})</strong></div>
        <div class="verify-item"><span>Filing Type &amp; Date</span><strong>${filing ? `${esc(filing.form)}${filing.isAmendment ? " (Amended)" : ""} • ${esc(filing.filingDate)}` : esc(data.source)}</strong></div>
        <div class="verify-item full"><span>XBRL Concept / Tag</span><strong>${esc(xbrlTag)}</strong></div>
      </div>
      <div class="source-bar" style="margin-top:10px;">
        <span>Retrieved: ${esc(data.retrieved || "—")}</span>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          ${cm && cm.rUrl ? `<a href="${esc(cm.rUrl)}" target="_blank" rel="noopener">Open Statement Sheet (${esc(cm.rFile || "R.htm")}) ↗</a>` : ""}
          ${filing && filing.url ? `<a href="${esc(filing.url)}" target="_blank" rel="noopener">Open Original ${esc(filing.form)} ↗</a>` : ""}
          ${data.cik ? `<a href="https://www.sec.gov/edgar/browse/?CIK=${encodeURIComponent(data.cik)}" target="_blank" rel="noopener">All SEC Filings ↗</a>` : ""}
        </div>
      </div>
    </div>
    ${valInfo ? `
      <div class="verify-card" style="border-color:var(--border);margin-top:10px;">
        <div class="val-box-header" id="toggleValChecks">
          <span style="font-size:12px;font-weight:700;">🛡️ Data Validation &amp; Reconciliation (${valInfo.totalChecks} checks)</span>
          <span class="flag-badge ${valBadgeCls}">${esc(valBadge)}</span>
        </div>
        <div id="valChecksDrawer" class="hidden" style="margin-top:8px;">
          ${(valInfo.checks || []).map(ch => {
            const cCls = ch.status === "pass" ? "ok" : (ch.status === "unverified" ? "high" : "warn");
            const cTxt = ch.status === "pass" ? "Pass" : (ch.status === "unverified" ? "Unverified" : "Check");
            return `<div class="flag-item"><div><strong>${esc(ch.period)} • ${esc(ch.rule)}</strong><div style="font-size:11.5px;color:var(--muted);">${esc(ch.detail)}</div></div><span class="flag-badge ${cCls}">${cTxt}</span></div>`;
          }).join("")}
        </div>
      </div>` : ""}`;

  container.querySelectorAll("[data-metric]").forEach(b => {
    b.onclick = () => { compareRevNet = false; selectedMetricKey = b.dataset.metric; selectedCell = { key: selectedMetricKey, yr: selectedCell.yr }; renderStatementWorkspace(container, data, isQuarterly); };
  });
  const cmpBtn = document.getElementById("cmpRevNetBtn");
  if (cmpBtn) cmpBtn.onclick = () => { compareRevNet = !compareRevNet; renderStatementWorkspace(container, data, isQuarterly); };
  container.querySelectorAll("[data-range]").forEach(b => { b.onclick = () => { yearRange = parseInt(b.dataset.range, 10); renderStatementWorkspace(container, data, isQuarterly); }; });
  const yoyBtn = document.getElementById("yoyBtn");
  if (yoyBtn) yoyBtn.onclick = () => { showYoYLine = !showYoYLine; renderStatementWorkspace(container, data, isQuarterly); };
  const expBtn = document.getElementById("expandLinesBtn");
  if (expBtn) expBtn.onclick = () => { expandStmtLines = !expandStmtLines; renderStatementWorkspace(container, data, isQuarterly); };
  const valTog = document.getElementById("toggleValChecks");
  if (valTog) valTog.onclick = () => document.getElementById("valChecksDrawer").classList.toggle("hidden");
  container.querySelectorAll(".val-cell").forEach(td => {
    td.onclick = () => { selectedCell = { key: td.dataset.cellKey, yr: td.dataset.cellYr }; renderStatementWorkspace(container, data, isQuarterly); };
  });
  drawStmtChart(displayYears, stmtData, activeDef, data.currency);
}

function drawStmtChart(years, stmtData, activeDef, currency) {
  const canvas = document.getElementById("stmtChartCanvas");
  if (!canvas) return;
  destroyChart("stmt");
  const ctx = canvas.getContext("2d");
  if (compareRevNet) {
    activeCharts.stmt = new Chart(ctx, {
      type: "bar",
      data: {
        labels: years,
        datasets: [
          { label: "Revenue", data: years.map(y => stmtData.revenue?.[y] ?? null), backgroundColor: "rgba(59, 130, 246, 0.82)", borderRadius: 4 },
          { label: "Net Income", data: years.map(y => stmtData.netInc?.[y] ?? null), backgroundColor: "rgba(16, 185, 129, 0.85)", borderRadius: 4 }
        ]
      },
      options: buildChartOpts(currency, false, false)
    });
    return;
  }
  const vals = years.map(y => stmtData[activeDef.key]?.[y] ?? null);
  const yoy = years.map((y, i) => (i === 0 || vals[i] == null || vals[i - 1] == null || vals[i - 1] <= 0) ? null : ((vals[i] - vals[i - 1]) / vals[i - 1]) * 100);
  const datasets = [{
    type: "bar", label: activeDef.label, data: vals,
    backgroundColor: vals.map(v => (v != null && v < 0) ? "rgba(239, 68, 68, 0.78)" : "rgba(16, 185, 129, 0.82)"),
    borderRadius: 5, yAxisID: "y", order: 2
  }];
  if (showYoYLine) datasets.push({
    type: "line", label: "YoY Growth %", data: yoy, borderColor: "#f59e0b", backgroundColor: "#f59e0b",
    borderWidth: 2, pointRadius: 2.5, tension: 0.25, yAxisID: "y1", order: 1
  });
  activeCharts.stmt = new Chart(ctx, { data: { labels: years, datasets }, options: buildChartOpts(currency, !!activeDef.perShare, showYoYLine, false, !!activeDef.isShares) });
}

function buildChartOpts(currency, perShare, hasRightAxis, isPercent = false, isShares = false) {
  const scales = {
    x: { ticks: { color: "#94a3b8", font: { size: 10 }, maxRotation: 45 }, grid: { display: false } },
    y: { position: "left", ticks: { color: "#94a3b8", font: { size: 10 }, callback: v => isPercent ? `${v.toFixed(1)}%` : (isShares ? formatShares(v) : formatMoney(v, currency, perShare)) }, grid: { color: "rgba(38, 50, 74, 0.55)" } }
  };
  if (hasRightAxis) scales.y1 = { position: "right", ticks: { color: "#f59e0b", font: { size: 10 }, callback: v => v.toFixed(0) + "%" }, grid: { drawOnChartArea: false } };
  return {
    responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { labels: { color: "#f1f5f9", boxWidth: 11, font: { size: 11 } } },
      tooltip: {
        backgroundColor: "#111827", borderColor: "#243047", borderWidth: 1,
        callbacks: { label: c => c.raw == null ? "" : ((c.dataset.yAxisID === "y1" || isPercent) ? `${c.dataset.label}: ${c.raw.toFixed(1)}%` : `${c.dataset.label}: ${isShares ? formatShares(c.raw) : formatMoney(c.raw, currency, perShare)}`) }
      }
    },
    scales
  };
}

/* SECTION 3: FINANCIAL RATIOS */
function computeRatiosForData(data, manualMcap = null) {
  const yrs = data.years || [], inc = data.income || {}, bal = data.balance || {}, cf = data.cashflow || {};
  const latestYr = yrs[yrs.length - 1], mcap = manualMcap || data.profile?.marketCap || null;
  const seriesOf = fn => { const out = {}; yrs.forEach(y => { const v = fn(y); if (v != null && isFinite(v)) out[y] = v; }); return out; };
  const safeDiv = (a, b, mult = 1) => (a != null && b != null && b !== 0) ? (a / b) * mult : null;
  return {
    valuation: [
      { name: "Price / Earnings (P/E)", fmt: "x", latest: mcap != null ? safeDiv(mcap, inc.netInc?.[latestYr]) : null, history: {}, formula: "Market Cap ÷ Net Income", explain: "How much investors pay per unit of annual net profit." },
      { name: "Price / Sales (P/S)", fmt: "x", latest: mcap != null ? safeDiv(mcap, inc.revenue?.[latestYr]) : null, history: {}, formula: "Market Cap ÷ Revenue", explain: "Compares market value to total annual sales." },
      { name: "Price / Book (P/B)", fmt: "x", latest: mcap != null ? safeDiv(mcap, bal.equity?.[latestYr]) : null, history: {}, formula: "Market Cap ÷ Equity", explain: "Compares market value to accounting net asset value." },
      { name: "Price / FCF (P/FCF)", fmt: "x", latest: mcap != null ? safeDiv(mcap, cf.fcf?.[latestYr]) : null, history: {}, formula: "Market Cap ÷ Free Cash Flow", explain: "Measures valuation against actual cash left over after CapEx." },
      { name: "Free Cash Flow Yield", fmt: "%", latest: mcap != null ? safeDiv(cf.fcf?.[latestYr], mcap, 100) : null, history: {}, formula: "(FCF ÷ Market Cap) × 100", explain: "Cash return generated relative to total equity value." },
      { name: "EV / Operating Income", fmt: "x", latest: (mcap != null && inc.opInc?.[latestYr] > 0) ? safeDiv(mcap + (bal.debt?.[latestYr] || 0) - (bal.cashAndStInv?.[latestYr] || 0), inc.opInc?.[latestYr]) : null, history: {}, formula: "(Market Cap + Debt − Cash) ÷ Op. Income", explain: "Capital-structure-neutral valuation multiple." }
    ],
    profitability: [
      { name: "Gross Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.grossProfit?.[y], inc.revenue?.[y], 100)), formula: "(Gross Profit ÷ Revenue) × 100", explain: "Share of revenue retained after direct costs; reflects pricing power." },
      { name: "Operating Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.revenue?.[y], 100)), formula: "(Op. Income ÷ Revenue) × 100", explain: "Core operating profitability before interest and taxes." },
      { name: "Net Profit Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], inc.revenue?.[y], 100)), formula: "(Net Income ÷ Revenue) × 100", explain: "Share of revenue converted into bottom-line profit." },
      { name: "Free Cash Flow Margin", fmt: "%", history: seriesOf(y => safeDiv(cf.fcf?.[y], inc.revenue?.[y], 100)), formula: "(FCF ÷ Revenue) × 100", explain: "Share of sales turning into distributable free cash flow." },
      { name: "Return on Equity (ROE)", fmt: "%", history: seriesOf(y => (bal.equity?.[y] > 0 ? safeDiv(inc.netInc?.[y], bal.equity?.[y], 100) : null)), formula: "(Net Income ÷ Equity) × 100", explain: "Profit generated per unit of shareholders' equity." },
      { name: "Return on Assets (ROA)", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], bal.assets?.[y], 100)), formula: "(Net Income ÷ Total Assets) × 100", explain: "Efficiency of total assets in generating profit." },
      { name: "Pre-Tax ROIC", fmt: "%", history: seriesOf(y => { const ic = (bal.debt?.[y] ?? 0) + (bal.equity?.[y] ?? 0) - (bal.cashAndStInv?.[y] ?? 0); return ic > 0 ? safeDiv(inc.opInc?.[y], ic, 100) : null; }), formula: "Op. Income ÷ (Debt + Equity − Cash)", explain: "Pre-tax operating return earned on net invested capital." }
    ],
    liquidity: [
      { name: "Current Ratio", fmt: "x", history: seriesOf(y => safeDiv(bal.currentAssets?.[y], bal.currentLiabilities?.[y])), formula: "Current Assets ÷ Current Liabilities", explain: "Short-term liquidity cushion covering 12-month obligations." },
      { name: "Quick Ratio", fmt: "x", history: seriesOf(y => { const cl = bal.currentLiabilities?.[y]; if (!cl) return null; if (bal.currentAssets?.[y] != null && bal.inventory?.[y] != null) return (bal.currentAssets[y] - bal.inventory[y]) / cl; if (bal.cashAndStInv?.[y] != null && bal.receivables?.[y] != null) return (bal.cashAndStInv[y] + bal.receivables[y]) / cl; return null; }), formula: "(Current Assets − Inventory) ÷ Current Liab.", explain: "Stricter liquidity test excluding inventory." },
      { name: "Cash & ST Inv. / Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y], bal.assets?.[y], 100)), formula: "(Cash & ST Inv. ÷ Assets) × 100", explain: "Share of total assets held in liquid cash and short-term investments." },
      { name: "Cash / Total Liabilities", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y], bal.liabilities?.[y], 100)), formula: "(Cash & ST Inv. ÷ Liabilities) × 100", explain: "Immediate cash buffer against total liabilities." }
    ],
    solvency: [
      { name: "Debt-to-Equity", fmt: "x", history: seriesOf(y => (bal.equity?.[y] > 0 ? safeDiv(bal.debt?.[y], bal.equity?.[y]) : null)), formula: "Total Debt ÷ Shareholders' Equity", explain: "Financial leverage comparing debt capital against equity." },
      { name: "Debt-to-Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.debt?.[y], bal.assets?.[y], 100)), formula: "(Total Debt ÷ Total Assets) × 100", explain: "Percentage of total assets financed through debt." },
      { name: "Liabilities-to-Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.liabilities?.[y], bal.assets?.[y], 100)), formula: "(Total Liabilities ÷ Total Assets) × 100", explain: "Broad solvency ratio showing total claims against assets." },
      { name: "Net Debt / Op. Income", fmt: "x", history: seriesOf(y => (inc.opInc?.[y] > 0 && bal.debt?.[y] != null ? ((bal.debt[y] - (bal.cashAndStInv?.[y] || 0)) / inc.opInc[y]) : null)), formula: "(Debt − Cash) ÷ Op. Income", explain: "Years of operating income needed to repay net debt." },
      { name: "Cash / Total Debt", fmt: "%", history: seriesOf(y => (bal.debt?.[y] > 0 ? safeDiv(bal.cashAndStInv?.[y], bal.debt?.[y], 100) : null)), formula: "(Cash & ST Inv. ÷ Total Debt) × 100", explain: "Percentage of total debt covered directly by cash reserves." },
      { name: "Interest Coverage", fmt: "x", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.interestExpense?.[y])), formula: "Op. Income ÷ Interest Expense", explain: "How comfortably operating profits cover interest payments." }
    ],
    efficiency: [
      { name: "Asset Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.revenue?.[y], bal.assets?.[y])), formula: "Revenue ÷ Total Assets", explain: "Revenue generated per unit of assets employed." },
      { name: "Inventory Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.costOfRevenue?.[y], bal.inventory?.[y])), formula: "Cost of Revenue ÷ Inventory", explain: "How many times inventory is sold and replaced per period." },
      { name: "CapEx Intensity", fmt: "%", history: seriesOf(y => safeDiv(cf.capex?.[y], inc.revenue?.[y], 100)), formula: "(CapEx ÷ Revenue) × 100", explain: "Capital intensity; lower values often reflect asset-light economics." },
      { name: "CapEx / Operating Cash Flow", fmt: "%", history: seriesOf(y => (cf.ocf?.[y] > 0 ? safeDiv(cf.capex?.[y], cf.ocf?.[y], 100) : null)), formula: "(CapEx ÷ Operating Cash Flow) × 100", explain: "Share of operating cash consumed by capital expenditures." },
      { name: "FCF Conversion", fmt: "%", history: seriesOf(y => (inc.netInc?.[y] > 0 ? safeDiv(cf.fcf?.[y], inc.netInc?.[y], 100) : null)), formula: "(FCF ÷ Net Income) × 100", explain: "Earnings quality—values near/above 100% show strong cash conversion." }
    ]
  };
}

function formatRatioVal(val, fmt) {
  if (val == null || !isFinite(val)) return "—";
  return fmt === "%" ? `${val.toFixed(1)}%` : (fmt === "x" ? `${val.toFixed(2)}x` : val.toFixed(2));
}

function renderSectionRatios(stage, data) {
  if (!data || !data.years || !data.years.length) {
    stage.innerHTML = `<div class="card"><div class="loading-msg">Financial filings for <strong>${esc(currentStock.ticker)}</strong> aren't cached in <code>data/</code> yet.</div></div>`;
    return;
  }
  const key = stockStorageKey(currentStock), savedMcap = safeGet(`finlens_mcap_v1_${key}`, null);
  const mcapInputVal = savedMcap || data.profile?.marketCap || "";
  const cats = [{ id: "valuation", label: "Valuation" }, { id: "profitability", label: "Profitability" }, { id: "liquidity", label: "Liquidity" }, { id: "solvency", label: "Debt & Solvency" }, { id: "efficiency", label: "Efficiency" }];
  const ratiosByCat = computeRatiosForData(data, savedMcap), items = ratiosByCat[activeRatioCat] || [], yrs = data.years, latestYr = yrs[yrs.length - 1];

  stage.innerHTML = `
    <div class="card">
      <div class="controls-row"><div class="mini-pills">${cats.map(c => `<button class="mini-pill ${activeRatioCat === c.id ? "active" : ""}" data-rcat="${c.id}">${c.label}</button>`).join("")}</div></div>
      ${activeRatioCat === "valuation" ? `
        <div class="info-banner">Valuation multiples require Market Cap (${esc(data.currency)}). ${data.profile?.marketCap ? "Loaded from cached profile." : "Enter current Market Cap below to calculate exact multiples."}</div>
        <div class="controls-row" style="margin-bottom:12px;">
          <div class="field" style="flex:1;min-width:210px;"><label>Market Cap in ${esc(data.currency)}</label><input id="ratioMcapInput" type="number" step="any" placeholder="Enter Market Cap" value="${esc(mcapInputVal)}" /></div>
          <button class="primary-btn" id="applyRatioMcapBtn" style="margin-top:18px;">Apply</button>
        </div>` : ""}
      <div class="ratio-grid" id="ratioGridContainer"></div>
      <div id="ratioChartWrap" class="hidden" style="margin-top:14px;"><div class="section-head"><h3 class="section-label" id="ratioChartTitle">Trend</h3></div><div class="chart-wrap"><canvas id="ratioChartCanvas"></canvas></div></div>
    </div>`;

  stage.querySelectorAll("[data-rcat]").forEach(b => { b.onclick = () => { activeRatioCat = b.dataset.rcat; renderSectionRatios(stage, data); }; });
  const applyBtn = document.getElementById("applyRatioMcapBtn");
  if (applyBtn) applyBtn.onclick = () => { const v = parseFloat(document.getElementById("ratioMcapInput").value); safeSet(`finlens_mcap_v1_${key}`, isFinite(v) && v > 0 ? v : null); renderSectionRatios(stage, data); };

  const grid = document.getElementById("ratioGridContainer");
  items.forEach((r, idx) => {
    const histYrs = yrs.filter(y => r.history[y] != null);
    const latestVal = r.latest !== undefined ? r.latest : (histYrs.length ? r.history[histYrs[histYrs.length - 1]] : null);
    const card = document.createElement("div");
    card.className = "ratio-card";
    card.innerHTML = `
      <div class="ratio-top"><span class="ratio-name">${esc(r.name)}</span><span class="ratio-val num">${formatRatioVal(latestVal, r.fmt)}</span></div>
      <div class="ratio-explain">${esc(r.explain)}</div>
      <div class="ratio-formula">Formula: ${esc(r.formula)}</div>
      ${histYrs.length ? `
        <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="ratio-history-toggle" data-hist="${idx}">History (${histYrs.length}Y)</button><button class="ratio-history-toggle" data-plot="${idx}">Plot Trend</button></div>
        <div class="ratio-history-drawer" id="rhist-${idx}"><div class="hist-pills">${[...histYrs].reverse().slice(0, 10).map(y => `<div class="hist-pill num"><span>${esc(y)}</span><strong>${formatRatioVal(r.history[y], r.fmt)}</strong></div>`).join("")}</div></div>
      ` : `<div class="ratio-formula">Historical series not available for ${esc(latestYr)}.</div>`}`;
    grid.appendChild(card);
  });
  grid.querySelectorAll("[data-hist]").forEach(b => { b.onclick = () => document.getElementById(`rhist-${b.dataset.hist}`).classList.toggle("open"); });
  grid.querySelectorAll("[data-plot]").forEach(b => {
    b.onclick = () => {
      const item = items[parseInt(b.dataset.plot, 10)], histYrs = yrs.filter(y => item.history[y] != null).slice(-15);
      const wrap = document.getElementById("ratioChartWrap");
      wrap.classList.remove("hidden");
      document.getElementById("ratioChartTitle").textContent = `${item.name} (${histYrs[0]}–${histYrs[histYrs.length - 1]})`;
      destroyChart("ratio");
      activeCharts.ratio = new Chart(document.getElementById("ratioChartCanvas").getContext("2d"), {
        type: "line", data: { labels: histYrs, datasets: [{ label: item.name, data: histYrs.map(y => item.history[y]), borderColor: "#10b981", backgroundColor: "rgba(16,185,129,0.16)", fill: true, tension: 0.25, pointRadius: 3 }] },
        options: buildChartOpts(data.currency, false, false, item.fmt === "%")
      });
      wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
  });
}

/* SECTION 4: BUSINESS QUALITY & MOAT */
function renderSectionQuality(stage, data) {
  const key = stockStorageKey(currentStock);
  const saved = safeGet(`finlens_moat_v1_${key}`, { pillars: { switching: "Unrated", network: "Unrated", cost: "Unrated", brand: "Unrated", scale: "Unrated" }, summary: "" });
  let quantHtml = `<div class="loading-msg" style="padding:12px;">Quantitative quality indicators appear when historical filings are cached.</div>`;
  if (data && data.years && data.years.length >= 2) {
    const yrs = data.years, inc = data.income || {}, cf = data.cashflow || {}, bal = data.balance || {};
    let revUp = 0, revCmp = 0;
    for (let i = 1; i < yrs.length; i++) { const p = inc.revenue?.[yrs[i - 1]], c = inc.revenue?.[yrs[i]]; if (p != null && c != null) { revCmp++; if (c > p) revUp++; } }
    const gm = yrs.map(y => (inc.grossProfit?.[y] != null && inc.revenue?.[y] > 0) ? (inc.grossProfit[y] / inc.revenue[y]) * 100 : null).filter(v => v != null);
    const om = yrs.map(y => (inc.opInc?.[y] != null && inc.revenue?.[y] > 0) ? (inc.opInc[y] / inc.revenue[y]) * 100 : null).filter(v => v != null);
    const latest = yrs[yrs.length - 1], netCash = (bal.cashAndStInv?.[latest] ?? 0) - (bal.debt?.[latest] ?? 0), fcfPos = yrs.filter(y => (cf.fcf?.[y] ?? 0) > 0).length;
    quantHtml = `
      <div class="stats-grid">
        <div class="stat-box"><span>Positive Rev Years</span><strong class="num">${revUp}/${revCmp}</strong></div>
        <div class="stat-box"><span>Avg Gross Margin</span><strong class="num">${gm.length ? (gm.reduce((a, b) => a + b, 0) / gm.length).toFixed(1) + "%" : "—"}</strong></div>
        <div class="stat-box"><span>Avg Operating Margin</span><strong class="num">${om.length ? (om.reduce((a, b) => a + b, 0) / om.length).toFixed(1) + "%" : "—"}</strong></div>
        <div class="stat-box"><span>Positive FCF Years</span><strong class="num">${fcfPos}/${yrs.length}</strong></div>
      </div>
      <div class="flag-item"><span>Net Cash / (Net Debt) (FY ${esc(latest)})</span><span class="flag-badge ${netCash >= 0 ? "ok" : "warn"} num">${formatMoney(netCash, data.currency)}</span></div>`;
  }
  const pillars = [
    { k: "switching", label: "Switching Costs", hint: "Friction for customers to leave" },
    { k: "network", label: "Network Effects", hint: "Value grows with more users" },
    { k: "cost", label: "Cost Advantage", hint: "Structural lower cost vs rivals" },
    { k: "brand", label: "Brand / IP / Licenses", hint: "Pricing power or protected IP" },
    { k: "scale", label: "Efficient Scale", hint: "Natural oligopoly or niche dominance" }
  ];
  stage.innerHTML = `
    <div class="card"><div class="section-head"><h3 class="section-label">Quantitative Quality Signals</h3></div>${quantHtml}</div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Competitive Advantage (Moat) Scorecard</h3><span class="badge">Saved Locally</span></div>
      <div class="form-grid">${pillars.map(p => `<div class="field"><label>${esc(p.label)} — <span style="font-weight:400;">${esc(p.hint)}</span></label><select data-pillar="${p.k}">${["Unrated", "None", "Narrow", "Wide"].map(o => `<option value="${o}" ${saved.pillars[p.k] === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>`).join("")}</div>
      <div class="field" style="margin-top:10px;"><label>Moat Evidence Notes</label><textarea id="moatSummaryInput" rows="4" placeholder="Why competitors struggle to take share...">${esc(saved.summary || "")}</textarea></div>
      <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="moatSaveMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveMoatBtn" class="primary-btn">Save Assessment</button></div>
    </div>`;
  document.getElementById("saveMoatBtn").onclick = () => {
    const updated = { pillars: {}, summary: document.getElementById("moatSummaryInput").value };
    stage.querySelectorAll("[data-pillar]").forEach(sel => { updated.pillars[sel.dataset.pillar] = sel.value; });
    safeSet(`finlens_moat_v1_${key}`, updated);
    document.getElementById("moatSaveMsg").textContent = "Saved!";
  };
}

/* SECTION 5: MANAGEMENT & LEADERSHIP */
function renderSectionManagement(stage, data) {
  const key = stockStorageKey(currentStock);
  const saved = safeGet(`finlens_mgmt_v1_${key}`, { allocationRating: "Unrated", alignment: "Unrated", notes: "" });
  let capHtml = `<div class="loading-msg" style="padding:12px;">Capital allocation history requires cached statements.</div>`;
  if (data && data.years && data.years.length) {
    const yrs = data.years.slice(-5);
    const ocfSum = yrs.reduce((s, y) => s + (data.cashflow?.ocf?.[y] || 0), 0);
    const capexSum = yrs.reduce((s, y) => s + (data.cashflow?.capex?.[y] || 0), 0);
    const fcfSum = yrs.reduce((s, y) => s + (data.cashflow?.fcf?.[y] || 0), 0);
    const firstY = yrs[0], lastY = yrs[yrs.length - 1];
    const debtChg = (data.balance?.debt?.[lastY] != null && data.balance?.debt?.[firstY] != null) ? data.balance.debt[lastY] - data.balance.debt[firstY] : null;
    capHtml = `
      <div class="stats-grid">
        <div class="stat-box"><span>${yrs.length}Y Cumulative OCF</span><strong class="num">${formatMoney(ocfSum, data.currency)}</strong></div>
        <div class="stat-box"><span>${yrs.length}Y Cumulative CapEx</span><strong class="num">${formatMoney(capexSum, data.currency)}</strong></div>
        <div class="stat-box"><span>${yrs.length}Y Cumulative FCF</span><strong class="num ${fcfSum >= 0 ? "pos" : "neg"}">${formatMoney(fcfSum, data.currency)}</strong></div>
        <div class="stat-box"><span>${yrs.length}Y Debt Change</span><strong class="num">${debtChg != null ? formatMoney(debtChg, data.currency) : "—"}</strong></div>
      </div>
      ${data.cik ? `<div class="source-bar"><span>Check executive bios &amp; pay in SEC DEF 14A filings:</span><a href="https://www.sec.gov/edgar/browse/?CIK=${encodeURIComponent(data.cik)}" target="_blank" rel="noopener">Open SEC Proxy Filings ↗</a></div>` : ""}`;
  }
  stage.innerHTML = `
    <div class="card"><div class="section-head"><h3 class="section-label">Capital Allocation Track Record</h3></div>${capHtml}</div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Leadership &amp; Governance Notes</h3></div>
      <div class="form-grid">
        <div class="field"><label>Capital Allocation</label><select id="mgmtAllocSel">${["Unrated", "Poor", "Average", "Strong", "Exceptional"].map(o => `<option ${saved.allocationRating === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
        <div class="field"><label>Insider Alignment</label><select id="mgmtAlignSel">${["Unrated", "Low", "Moderate", "High / Founder-Led"].map(o => `<option ${saved.alignment === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
      </div>
      <div class="field" style="margin-top:10px;"><label>Leadership Notes</label><textarea id="mgmtNotesInput" rows="4" placeholder="CEO track record, M&A discipline, buybacks/dividends...">${esc(saved.notes || "")}</textarea></div>
      <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="mgmtSaveMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveMgmtBtn" class="primary-btn">Save Notes</button></div>
    </div>`;
  document.getElementById("saveMgmtBtn").onclick = () => {
    safeSet(`finlens_mgmt_v1_${key}`, { allocationRating: document.getElementById("mgmtAllocSel").value, alignment: document.getElementById("mgmtAlignSel").value, notes: document.getElementById("mgmtNotesInput").value });
    document.getElementById("mgmtSaveMsg").textContent = "Saved!";
  };
}

/* SECTION 6: RISKS */
function renderSectionRisks(stage, data) {
  const key = stockStorageKey(currentStock), savedRisks = safeGet(`finlens_risks_v1_${key}`, []), flags = [];
  if (data && data.years && data.years.length) {
    const yrs = data.years, latest = yrs[yrs.length - 1], prev = yrs.length > 1 ? yrs[yrs.length - 2] : null;
    const debt = data.balance?.debt?.[latest], eq = data.balance?.equity?.[latest], cash = data.balance?.cashAndStInv?.[latest];
    const fcf = data.cashflow?.fcf?.[latest], net = data.income?.netInc?.[latest], rev = data.income?.revenue?.[latest], revPrev = prev ? data.income?.revenue?.[prev] : null;
    if (debt != null && eq != null) { const de = eq > 0 ? debt / eq : 99; flags.push({ label: `Leverage (Debt/Equity = ${eq > 0 ? de.toFixed(2) + "x" : "Neg. Equity"})`, level: de > 2 ? "high" : (de > 1 ? "warn" : "ok"), status: de > 2 ? "Elevated" : (de > 1 ? "Moderate" : "Conservative") }); }
    if (fcf != null) flags.push({ label: `Free Cash Flow (FY ${latest}: ${formatMoney(fcf, data.currency)})`, level: fcf < 0 ? "high" : "ok", status: fcf < 0 ? "Negative FCF" : "Cash Generative" });
    if (net != null) flags.push({ label: `Net Profit (FY ${latest}: ${formatMoney(net, data.currency)})`, level: net < 0 ? "high" : "ok", status: net < 0 ? "Net Loss" : "Profitable" });
    if (rev != null && revPrev != null && revPrev > 0) { const g = ((rev - revPrev) / revPrev) * 100; flags.push({ label: `YoY Revenue Trend (${g >= 0 ? "+" : ""}${g.toFixed(1)}%)`, level: g < -5 ? "high" : (g < 0 ? "warn" : "ok"), status: g < 0 ? "Contracting" : "Growing" }); }
    if (debt != null && cash != null) { const nd = debt - cash; flags.push({ label: `Net Debt (${formatMoney(nd, data.currency)})`, level: (fcf > 0 && nd / fcf > 4) ? "warn" : "ok", status: nd <= 0 ? "Net Cash" : "Net Debt" }); }
  }
  stage.innerHTML = `
    <div class="card"><div class="section-head"><h3 class="section-label">Automated Financial Risk Checks</h3></div>${flags.length ? flags.map(f => `<div class="flag-item"><span>${esc(f.label)}</span><span class="flag-badge ${f.level}">${esc(f.status)}</span></div>`).join("") : `<div class="loading-msg" style="padding:12px;">No cached filings for automated risk signals.</div>`}</div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Company Risk Register</h3></div>
      <div class="form-grid">
        <div class="field"><label>Category</label><select id="riskCatSel"><option>Competitive</option><option>Regulatory / Legal</option><option>Balance Sheet / Debt</option><option>Macro / Currency</option><option>Execution / Concentration</option></select></div>
        <div class="field"><label>Severity</label><select id="riskSevSel"><option value="high">High</option><option value="warn">Medium</option><option value="ok">Low</option></select></div>
      </div>
      <div class="field" style="margin-top:8px;"><label>Risk Description</label><input id="riskDescInput" type="text" placeholder="e.g. Customer concentration or patent expiry..." /></div>
      <div style="margin-top:10px;text-align:right;"><button id="addRiskBtn" class="primary-btn">+ Add Risk</button></div>
      <div id="customRisksList" style="margin-top:12px;"></div>
    </div>`;
  const listBox = document.getElementById("customRisksList");
  if (!savedRisks.length) listBox.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">No custom risks logged yet.</div>`;
  else {
    savedRisks.forEach((rk, i) => {
      const row = document.createElement("div");
      row.className = "flag-item";
      row.innerHTML = `<div><strong style="font-size:12px;color:#93c5fd;">${esc(rk.cat)}</strong><div>${esc(rk.desc)}</div></div><div style="display:flex;align-items:center;gap:6px;"><span class="flag-badge ${esc(rk.sev)}">${rk.sev === "high" ? "High" : rk.sev === "warn" ? "Medium" : "Low"}</span><button class="icon-btn" data-del-risk="${i}">✕</button></div>`;
      listBox.appendChild(row);
    });
    listBox.querySelectorAll("[data-del-risk]").forEach(b => { b.onclick = () => { savedRisks.splice(parseInt(b.dataset.delRisk, 10), 1); safeSet(`finlens_risks_v1_${key}`, savedRisks); renderSectionRisks(stage, data); }; });
  }
  document.getElementById("addRiskBtn").onclick = () => {
    const desc = document.getElementById("riskDescInput").value.trim();
    if (!desc) return;
    savedRisks.unshift({ cat: document.getElementById("riskCatSel").value, sev: document.getElementById("riskSevSel").value, desc });
    safeSet(`finlens_risks_v1_${key}`, savedRisks);
    renderSectionRisks(stage, data);
  };
}

/* SECTION 7: VALUATION */
function renderSectionValuation(stage, data) {
  if (!data || !data.years || !data.years.length) {
    stage.innerHTML = `<div class="card"><div class="loading-msg">Historical financial filings are required for the Valuation model.</div></div>`;
    return;
  }
  const yrs = data.years, latest = yrs[yrs.length - 1];
  const latestFcf = data.cashflow?.fcf?.[latest] ?? data.income?.netInc?.[latest] ?? 0;
  const cash = data.balance?.cashAndStInv?.[latest] ?? 0, debt = data.balance?.debt?.[latest] ?? 0;
  const fcfCagr5 = calcCagr(data.cashflow?.fcf, yrs, 5), revCagr5 = calcCagr(data.income?.revenue, yrs, 5);
  const refG = fcfCagr5 != null ? Math.min(25, Math.max(0, fcfCagr5)) : (revCagr5 != null ? Math.min(20, Math.max(0, revCagr5)) : 8);
  const estShares = data.income?.dilutedShares?.[latest] || ((data.income?.netInc?.[latest] && data.income?.eps?.[latest] && Math.abs(data.income.eps[latest]) > 0.001)
    ? Math.round(Math.abs(data.income.netInc[latest] / data.income.eps[latest])) : (data.profile?.sharesOutstanding || ""));

  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Reported Fundamentals Baseline (FY ${esc(latest)})</h3></div>
      <div class="stats-grid">
        <div class="stat-box"><span>Latest Free Cash Flow</span><strong class="num">${formatMoney(data.cashflow?.fcf?.[latest], data.currency)}</strong></div>
        <div class="stat-box"><span>Cash &amp; ST Inv.</span><strong class="num">${formatMoney(cash, data.currency)}</strong></div>
        <div class="stat-box"><span>Total Debt</span><strong class="num">${formatMoney(debt, data.currency)}</strong></div>
        <div class="stat-box"><span>5Y Rev / FCF CAGR</span><strong class="num">${revCagr5 != null ? revCagr5.toFixed(1) + "%" : "—"} / ${fcfCagr5 != null ? fcfCagr5.toFixed(1) + "%" : "—"}</strong></div>
      </div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Interactive 10-Year DCF Calculator</h3><span class="badge">${esc(data.currency)}</span></div>
      <div class="info-banner">Pre-filled from real FY ${esc(latest)} filings. Adjust growth &amp; discount assumptions below.</div>
      <div class="form-grid">
        <div class="field"><label>Base Annual FCF (${esc(data.currency)})</label><input id="dcfBaseFcf" type="number" step="any" value="${Math.round(latestFcf)}" /></div>
        <div class="field"><label>Diluted Shares (for per-share value)</label><input id="dcfShares" type="number" step="any" value="${estShares}" placeholder="e.g. 15000000000" /></div>
        <div class="field"><label>Years 1–5 Growth (%)</label><input id="dcfG1" type="number" step="0.5" value="${refG.toFixed(1)}" /></div>
        <div class="field"><label>Years 6–10 Growth (%)</label><input id="dcfG2" type="number" step="0.5" value="${(refG * 0.6).toFixed(1)}" /></div>
        <div class="field"><label>Discount Rate / WACC (%)</label><input id="dcfWacc" type="number" step="0.5" value="10.0" /></div>
        <div class="field"><label>Terminal Growth (%)</label><input id="dcfTerm" type="number" step="0.25" value="2.5" /></div>
      </div>
      <div style="margin-top:12px;"><button id="runDcfBtn" class="primary-btn">Calculate Intrinsic Value</button></div>
      <div id="dcfResults" class="stats-grid" style="margin-top:14px;"></div>
    </div>`;

  function calcDcf() {
    const fcf0 = parseFloat(document.getElementById("dcfBaseFcf").value) || 0;
    const shares = parseFloat(document.getElementById("dcfShares").value) || 0;
    const g1 = (parseFloat(document.getElementById("dcfG1").value) || 0) / 100;
    const g2 = (parseFloat(document.getElementById("dcfG2").value) || 0) / 100;
    const wacc = (parseFloat(document.getElementById("dcfWacc").value) || 10) / 100;
    const tg = (parseFloat(document.getElementById("dcfTerm").value) || 2.5) / 100;
    if (wacc <= tg) { document.getElementById("dcfResults").innerHTML = `<div class="stat-box" style="grid-column:1/-1;"><strong class="neg">Discount Rate must exceed Terminal Growth Rate.</strong></div>`; return; }
    let pvSum = 0, cur = fcf0;
    for (let y = 1; y <= 10; y++) { cur *= (1 + (y <= 5 ? g1 : g2)); pvSum += cur / Math.pow(1 + wacc, y); }
    const ev = pvSum + ((cur * (1 + tg)) / (wacc - tg)) / Math.pow(1 + wacc, 10);
    const eqVal = ev + cash - debt, perShare = shares > 0 ? eqVal / shares : null;
    document.getElementById("dcfResults").innerHTML = `
      <div class="stat-box"><span>Enterprise Value</span><strong class="num">${formatMoney(ev, data.currency)}</strong></div>
      <div class="stat-box"><span>Intrinsic Equity Value</span><strong class="num pos">${formatMoney(eqVal, data.currency)}</strong></div>
      <div class="stat-box"><span>Intrinsic Share Price</span><strong class="num pos">${perShare != null ? formatMoney(perShare, data.currency, true) : "Enter shares"}</strong></div>
      <div class="stat-box"><span>20% Margin of Safety</span><strong class="num">${perShare != null ? formatMoney(perShare * 0.8, data.currency, true) : formatMoney(eqVal * 0.8, data.currency)}</strong></div>`;
  }
  document.getElementById("runDcfBtn").onclick = calcDcf;
  calcDcf();
}

/* SECTION 8: COMPANY COMPARISON */
async function renderSectionComparison(stage, data) {
  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Compare ${esc(currentStock.ticker)} Against Peers</h3></div>
      <div class="search-wrap" id="cmpSearchWrap">
        <div class="search-input-box"><span>🔍</span><input id="cmpSearchInput" type="text" placeholder="Add peer (e.g. MSFT, GOOGL, FSR)..." autocomplete="off" /><button id="cmpClearBtn" class="clear-btn">✕</button></div>
        <div id="cmpDropdown" class="dropdown"></div>
      </div>
      <div class="chips-wrap" id="cmpPeerChips" style="margin-top:12px;"></div>
      <div class="controls-row" style="margin-top:12px;"><div class="mini-pills">${[
        { k: "revenue", l: "Revenue" }, { k: "netInc", l: "Net Income" }, { k: "fcf", l: "Free Cash Flow" }, { k: "opMargin", l: "Operating Margin %" }
      ].map(m => `<button class="mini-pill ${compareMetricKey === m.k ? "active" : ""}" data-cmp-m="${m.k}">${m.l}</button>`).join("")}</div></div>
      <div class="chart-wrap"><canvas id="cmpChartCanvas"></canvas></div>
      <div class="table-wrap" id="cmpTableWrap" style="margin-top:12px;"></div>
    </div>`;

  const inp = document.getElementById("cmpSearchInput"), clr = document.getElementById("cmpClearBtn"), dd = document.getElementById("cmpDropdown"), wrap = document.getElementById("cmpSearchWrap");
  const refreshCmp = () => renderSearchDropdown(dd, inp, clr, "ALL", peer => {
    if (peer.symbol !== currentStock.symbol && !comparePeers.some(p => p.symbol === peer.symbol) && comparePeers.length < 3) {
      comparePeers.push(peer); renderSectionComparison(stage, data);
    }
  });
  inp.addEventListener("focus", refreshCmp);
  inp.addEventListener("input", refreshCmp);
  clr.addEventListener("click", () => { inp.value = ""; refreshCmp(); });
  document.addEventListener("click", e => { if (!wrap.contains(e.target)) dd.classList.remove("open"); });
  stage.querySelectorAll("[data-cmp-m]").forEach(b => { b.onclick = () => { compareMetricKey = b.dataset.cmpM; renderSectionComparison(stage, data); }; });

  const chipsBox = document.getElementById("cmpPeerChips");
  const baseChip = document.createElement("span");
  baseChip.className = "chip"; baseChip.style.borderColor = "var(--accent)"; baseChip.textContent = `📌 ${currentStock.ticker}`;
  chipsBox.appendChild(baseChip);
  comparePeers.forEach((p, idx) => {
    const c = document.createElement("button"); c.className = "chip"; c.textContent = `${p.ticker} ✕`;
    c.onclick = () => { comparePeers.splice(idx, 1); renderSectionComparison(stage, data); };
    chipsBox.appendChild(c);
  });

  const loaded = await Promise.all([currentStock, ...comparePeers].map(async s => ({ stock: s, data: await loadCompanyData(s) })));
  const valid = loaded.filter(x => x.data && x.data.years && x.data.years.length);
  const tblWrap = document.getElementById("cmpTableWrap");
  if (!valid.length) { tblWrap.innerHTML = `<div class="loading-msg">No cached statement files available for comparison yet.</div>`; return; }

  const allYrs = [...new Set(valid.flatMap(v => v.data.years))].sort().slice(-10);
  const colors = ["#10b981", "#3b82f6", "#f59e0b", "#a855f7"], isMargin = compareMetricKey === "opMargin";
  destroyChart("cmp");
  activeCharts.cmp = new Chart(document.getElementById("cmpChartCanvas").getContext("2d"), {
    type: "line",
    data: {
      labels: allYrs,
      datasets: valid.map((v, i) => ({
        label: `${v.stock.ticker} (${v.data.currency})`,
        data: allYrs.map(y => isMargin ? ((v.data.income?.revenue?.[y] > 0 && v.data.income?.opInc?.[y] != null) ? (v.data.income.opInc[y] / v.data.income.revenue[y]) * 100 : null) : (compareMetricKey === "fcf" ? v.data.cashflow?.fcf?.[y] ?? null : v.data.income?.[compareMetricKey]?.[y] ?? null)),
        borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], tension: 0.25, borderWidth: 2, pointRadius: 2.5
      }))
    },
    options: buildChartOpts(valid[0].data.currency, false, false, isMargin)
  });

  const rows = [
    { label: "Latest Year", fn: d => d.years[d.years.length - 1] },
    { label: "Currency", fn: d => d.currency },
    { label: "Revenue", fn: d => formatMoney(d.income?.revenue?.[d.years[d.years.length - 1]], d.currency) },
    { label: "Net Income", fn: d => formatMoney(d.income?.netInc?.[d.years[d.years.length - 1]], d.currency) },
    { label: "Free Cash Flow", fn: d => formatMoney(d.cashflow?.fcf?.[d.years[d.years.length - 1]], d.currency) },
    { label: "Operating Margin", fn: d => { const y = d.years[d.years.length - 1], r = d.income?.revenue?.[y], o = d.income?.opInc?.[y]; return (r > 0 && o != null) ? ((o / r) * 100).toFixed(1) + "%" : "—"; } },
    { label: "ROE", fn: d => { const y = d.years[d.years.length - 1], e = d.balance?.equity?.[y], n = d.income?.netInc?.[y]; return (e > 0 && n != null) ? ((n / e) * 100).toFixed(1) + "%" : "—"; } },
    { label: "Debt / Equity", fn: d => { const y = d.years[d.years.length - 1], e = d.balance?.equity?.[y], db = d.balance?.debt?.[y]; return (e > 0 && db != null) ? (db / e).toFixed(2) + "x" : "—"; } },
    { label: "5Y Rev CAGR", fn: d => { const c = calcCagr(d.income?.revenue, d.years, 5); return c != null ? (c >= 0 ? "+" : "") + c.toFixed(1) + "%" : "—"; } }
  ];
  tblWrap.innerHTML = `<table><thead><tr><th>Metric</th>${valid.map(v => `<th>${esc(v.stock.ticker)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td>${valid.map(v => `<td class="num">${esc(r.fn(v.data))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

/* SECTION 9: RESEARCH NOTES */
function renderSectionNotes(stage) {
  const key = stockStorageKey(currentStock), saved = safeGet(`finlens_notes_v1_${key}`, { thesis: "", bull: "", bear: "", entries: [] });
  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Investment Thesis (${esc(currentStock.ticker)})</h3><button id="exportNotesBtn" class="secondary-btn">📋 Copy Markdown</button></div>
      <div class="field"><label>Core Investment Thesis</label><textarea id="noteThesis" rows="3" placeholder="Why own or watch this business?">${esc(saved.thesis || "")}</textarea></div>
      <div class="form-grid" style="margin-top:10px;">
        <div class="field"><label>Bull Case &amp; Catalysts</label><textarea id="noteBull" rows="3" placeholder="Key upside drivers...">${esc(saved.bull || "")}</textarea></div>
        <div class="field"><label>Bear Case &amp; Risks</label><textarea id="noteBear" rows="3" placeholder="What would break the thesis?">${esc(saved.bear || "")}</textarea></div>
      </div>
      <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="notesSavedMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveThesisBtn" class="primary-btn">Save Thesis</button></div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Dated Research Journal</h3></div>
      <div class="field"><label>New Entry</label><textarea id="newEntryText" rows="2" placeholder="Earnings takeaway, valuation note, filing observation..."></textarea></div>
      <div style="margin-top:8px;text-align:right;"><button id="addEntryBtn" class="primary-btn">+ Add Entry</button></div>
      <div id="journalEntriesBox" style="margin-top:12px;"></div>
    </div>`;
  document.getElementById("saveThesisBtn").onclick = () => {
    saved.thesis = document.getElementById("noteThesis").value;
    saved.bull = document.getElementById("noteBull").value;
    saved.bear = document.getElementById("noteBear").value;
    safeSet(`finlens_notes_v1_${key}`, saved);
    document.getElementById("notesSavedMsg").textContent = "Saved!";
  };
  document.getElementById("addEntryBtn").onclick = () => {
    const txt = document.getElementById("newEntryText").value.trim();
    if (!txt) return;
    saved.entries.unshift({ date: new Date().toISOString().slice(0, 10), text: txt });
    safeSet(`finlens_notes_v1_${key}`, saved);
    renderSectionNotes(stage);
  };
  document.getElementById("exportNotesBtn").onclick = async () => {
    const md = `# ${currentStock.name} (${currentStock.symbol})\n\n## Thesis\n${saved.thesis}\n\n## Bull Case\n${saved.bull}\n\n## Bear Case\n${saved.bear}\n\n## Journal\n${saved.entries.map(e => `- **${e.date}**: ${e.text}`).join("\n")}`;
    try { await navigator.clipboard.writeText(md); document.getElementById("notesSavedMsg").textContent = "Copied Markdown!"; } catch (e) {}
  };
  const box = document.getElementById("journalEntriesBox");
  if (!saved.entries.length) box.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">No journal entries yet.</div>`;
  else {
    saved.entries.forEach((en, idx) => {
      const item = document.createElement("div");
      item.className = "flag-item"; item.style.alignItems = "flex-start";
      item.innerHTML = `<div><div style="font-size:11px;color:#93c5fd;font-weight:700;">${esc(en.date)}</div><div style="margin-top:3px;white-space:pre-wrap;">${esc(en.text)}</div></div><button class="icon-btn" data-del-entry="${idx}">✕</button>`;
      box.appendChild(item);
    });
    box.querySelectorAll("[data-del-entry]").forEach(b => { b.onclick = () => { saved.entries.splice(parseInt(b.dataset.delEntry, 10), 1); safeSet(`finlens_notes_v1_${key}`, saved); renderSectionNotes(stage); }; });
  }
}

/* INITIALIZATION */
renderHomeScreen();
loadUsDirectory();
