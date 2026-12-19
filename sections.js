function renderActiveSection(data) {
  const stage = document.getElementById("sectionStage");
  Object.keys(activeCharts).forEach(destroyChart);
  switch (activeSection) {
    case "overview":   renderSectionOverview(stage, data); break;
    case "financials": renderSectionFinancials(stage, data); break;
    case "ratios":     renderSectionRatios(stage, data); break;
    case "ai":         renderSectionAiAnalyst(stage, data); break;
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

function enrichStatementData(data, stmtName) {
  const yrs = data.years || [];
  const raw = data[stmtName] || {}, meta = { ...(data.meta?.[stmtName] || {}) };
  if (stmtName === "income") {
    const inc = { ...raw }, cf = data.cashflow || {};
    const ebitda = { ...(inc.ebitda || {}) }, ebMeta = { ...(meta.ebitda || {}) };
    const nonOp = { ...(inc.nonOpInc || {}) }, noMeta = { ...(meta.nonOpInc || {}) };
    const totOp = { ...(inc.totalOpEx || {}) }, toMeta = { ...(meta.totalOpEx || {}) };
    yrs.forEach(y => {
      if (ebitda[y] == null) { const op = inc.opInc?.[y], da = inc.da?.[y] ?? cf.daCf?.[y]; if (op != null && da != null) { ebitda[y] = op + da; ebMeta[y] = "C"; } }
      if (nonOp[y] == null) {
        if (inc.pretaxInc?.[y] != null && inc.opInc?.[y] != null) { nonOp[y] = inc.pretaxInc[y] - inc.opInc[y]; noMeta[y] = "C"; }
        else if (inc.interestIncome?.[y] != null || inc.interestExpense?.[y] != null) { nonOp[y] = (inc.interestIncome?.[y] || 0) - (inc.interestExpense?.[y] || 0); noMeta[y] = "C"; }
      }
      if (totOp[y] == null && (inc.costOfRevenue?.[y] != null || inc.opEx?.[y] != null)) {
        totOp[y] = (inc.costOfRevenue?.[y] || 0) + (inc.opEx?.[y] || 0); toMeta[y] = "C";
      }
    });
    inc.ebitda = ebitda; inc.nonOpInc = nonOp; inc.totalOpEx = totOp;
    return { stmtData: inc, stmtMeta: { ...meta, ebitda: ebMeta, nonOpInc: noMeta, totalOpEx: toMeta } };
  }
  if (stmtName === "balance") {
    const bal = { ...raw }, totEq = { ...(bal.totalEquity || {}) }, teMeta = { ...(meta.totalEquity || {}) }, netDebt = { ...(bal.netDebt || {}) }, ndMeta = { ...(meta.netDebt || {}) };
    yrs.forEach(y => {
      if (totEq[y] == null && bal.equity?.[y] != null) { totEq[y] = bal.equity[y] + (bal.nciEquity?.[y] || 0); teMeta[y] = bal.nciEquity?.[y] != null ? "C" : (meta.equity?.[y] || "R"); }
      if (netDebt[y] == null && bal.debt?.[y] != null) {
        const cashAll = bal.cashAndStInv?.[y] ?? ((bal.cash?.[y] != null || bal.stInvestments?.[y] != null) ? (bal.cash?.[y] || 0) + (bal.stInvestments?.[y] || 0) : null);
        if (cashAll != null) { netDebt[y] = bal.debt[y] - cashAll; ndMeta[y] = "C"; }
      }
    });
    bal.totalEquity = totEq; bal.netDebt = netDebt;
    return { stmtData: bal, stmtMeta: { ...meta, totalEquity: teMeta, netDebt: ndMeta } };
  }
  return { stmtData: raw, stmtMeta: meta };
}

function computeTtmValue(data, stmtName, def, qSlice) {
  if (!qSlice || qSlice.length < 4) return null;
  const qData = { years: data.quarterly.periods, income: data.quarterly.income || {}, balance: data.quarterly.balance || {}, cashflow: data.quarterly.cashflow || {}, meta: data.quarterly.meta || {} };
  const { stmtData } = enrichStatementData(qData, stmtName);
  const latestQ = qSlice[qSlice.length - 1];
  if (stmtName === "balance" || def.isShares) return stmtData[def.key]?.[latestQ] ?? null;
  if (def.perShare) {
    const netSum = qSlice.reduce((a, qk) => { const v = qData.income?.netInc?.[qk]; return (a == null || v == null) ? null : a + v; }, 0);
    const sh = qData.income?.[def.key === "basicEps" ? "basicShares" : "dilutedShares"]?.[latestQ];
    if (netSum != null && sh > 0) return netSum / sh;
    return qSlice.reduce((a, qk) => { const v = stmtData[def.key]?.[qk]; return (a == null || v == null) ? null : a + v; }, 0);
  }
  return qSlice.reduce((a, qk) => { const v = stmtData[def.key]?.[qk]; return (a == null || v == null) ? null : a + v; }, 0);
}

function renderStatementWorkspace(container, data, isQuarterly) {
  const allDefs = STMT_METRICS[activeStmt];
  const { stmtData, stmtMeta } = enrichStatementData(data, activeStmt);
  const stmtCellMeta = data.cellMeta?.[activeStmt] || {};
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
  const calcHints = { ebitda: "Calculated: Operating Income + D&A", nonOpInc: "Calculated: Pretax Income − Operating Income", totalOpEx: "Calculated: Cost of Goods Sold + Operating Expenses", netDebt: "Calculated: Total Debt − (Cash & ST Investments)" };
  const xbrlTag = selectedCell.yr === "TTM" ? `Calculated: Sum/Latest of ${qLatest4.join(", ")}` : (cm?.t || calcHints[selDef.key] || data.tags?.[selDef.key] || data.source);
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
        <button class="mini-pill ${expandStmtLines ? "active" : ""}" id="expandLinesBtn">${expandStmtLines ? `Core Lines` : `All (${allDefs.length})`}</button>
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
