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
  const tmplNames = { bank: "Banking / Financial", insurance: "Insurance / Holding", reit: "REIT / Real Estate", standard: "Standard Corporate" };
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
    body.innerHTML = `<div class="loading-msg">Statements for <strong>${esc(currentStock.ticker)}</strong> aren't pre-loaded in <code>data/</code> yet.<br><br>• Tap <strong>TradingView 5Y</strong> above for live financial statements.<br>• Or run GitHub <strong>Actions → Update Financial Statements</strong> with <code>${esc(currentStock.ticker)}</code>.</div>`;
    return;
  }
  renderStatementWorkspace(body, data, false);
}

function enrichStatementData(data, stmtName) {
  const yrs = data.years || [], raw = data[stmtName] || {}, meta = { ...(data.meta?.[stmtName] || {}) };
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
      if (totOp[y] == null && (inc.costOfRevenue?.[y] != null || inc.opEx?.[y] != null)) { totOp[y] = (inc.costOfRevenue?.[y] || 0) + (inc.opEx?.[y] || 0); toMeta[y] = "C"; }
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
  const allDefs = getMetricsForStock(activeStmt, data.industryTemplate);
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
  const f5 = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 5)), f10 = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 10)), fAll = fmtC(isQuarterly ? null : calcCagr(series, stmtYears, 99));

  const metricPills = chartDefs.map(d => `<button class="mini-pill ${!compareRevNet && d.key === activeDef.key ? "active" : ""}" data-metric="${d.key}">${esc(d.label)}</button>`).join("")
    + (activeStmt === "income" && stmtData.netInc ? `<button class="mini-pill ${compareRevNet ? "active" : ""}" id="cmpRevNetBtn">Rev vs Net Inc</button>` : "");
  const rangeOptions = (isQuarterly
    ? [{ n: 5, l: "5Q" }, { n: 10, l: "10Q" }, { n: 20, l: "20Q (5Y)" }, { n: 99, l: `All (${stmtYears.length})` }]
    : [{ n: 5, l: "5Y" }, { n: 10, l: "10Y" }, { n: 15, l: "15Y" }, { n: 99, l: `All (${stmtYears.length})` }])
    .map(r => `<button class="mini-pill ${yearRange === r.n ? "active" : ""}" data-range="${r.n}">${r.l}</button>`).join("");

  const qPeriods = data.quarterly?.periods || [];
  const hasTtm = !isQuarterly && qPeriods.length >= 4;
  const qLatest4 = hasTtm ? qPeriods.slice(-4) : null, qPrev4 = (!isQuarterly && qPeriods.length >= 8) ? qPeriods.slice(-8, -4) : null;
  const tableCols = hasTtm ? ["TTM", ...[...displayYears].reverse()] : [...displayYears].reverse();

  const getCell = (def, col) => {
    if (col === "TTM") {
      const val = computeTtmValue(data, activeStmt, def, qLatest4), prev = qPrev4 ? computeTtmValue(data, activeStmt, def, qPrev4) : null;
      return { val, prov: val == null ? "U" : "C", yoy: (val != null && prev != null && Math.abs(prev) > 0) ? ((val - prev) / Math.abs(prev)) * 100 : null, cm: null };
    }
    const val = stmtData[def.key]?.[col] ?? null, cm = stmtCellMeta[def.key]?.[col] || null;
    const prov = val == null ? "U" : (cm?.s || stmtMeta[def.key]?.[col] || "R");
    let prevCol = null;
    if (isQuarterly) { const m = col.match(/^(\d{4})-(Q\d)$/); if (m) prevCol = `${Number(m[1]) - 1}-${m[2]}`; }
    else { const idx = stmtYears.indexOf(col); if (idx > 0 && Number(col) - Number(stmtYears[idx - 1]) === 1) prevCol = stmtYears[idx - 1]; }
    const prevVal = prevCol ? (stmtData[def.key]?.[prevCol] ?? null) : null;
    return { val, prov, yoy: (val != null && prevVal != null && Math.abs(prevVal) > 0) ? ((val - prevVal) / Math.abs(prevVal)) * 100 : null, cm };
  };

  const selDef = allDefs.find(d => d.key === selectedCell.key) || activeDef, selCell = getCell(selDef, selectedCell.yr), cm = selCell.cm;
  const selProvWord = selCell.prov === "R" ? "Reported" : (selCell.prov === "C" ? "Calculated" : "Not Available");
  const verStatus = selectedCell.yr === "TTM" ? "calculated" : (cm?.v || (selCell.prov === "C" ? "calculated" : "unverified"));
  const verLabel = verStatus === "verified" ? "Verified ✓ (Matches SEC Filing)" : (verStatus === "calculated" ? "Calculated (Derived)" : (cm?.src === "Yahoo Finance" ? "Yahoo Finance (Primary)" : "Unverified vs SEC R-file"));
  const scopeText = ({ parent: "Attributable to Parent Shareholders", consolidated: "Consolidated Total", nci: "Attributable to Noncontrolling Interests", standard: "Consolidated / Standard" })[cm?.scope] || "Standard";
  const lineItemLabel = (cm?.l && cm.l !== selDef.key) ? cm.l : selDef.label;
  const periodEnd = selectedCell.yr === "TTM" ? `Trailing 12M ending ${data.quarterly?.periodEnds?.[qLatest4[3]] || qLatest4[3]}` : (data.periodEnds?.[selectedCell.yr] || `${isQuarterly ? "" : "FY "}${selectedCell.yr}`);
  const filing = selectedCell.yr === "TTM" ? null : (data.filings?.[selectedCell.yr] || null);
  const calcHints = { ebitda: "Calculated: Operating Income + D&A", nonOpInc: "Calculated: Pretax Income − Operating Income", totalOpEx: "Calculated: Cost of Goods Sold + Operating Expenses", netDebt: "Calculated: Total Debt − (Cash & ST Investments)" };
  const xbrlTag = selectedCell.yr === "TTM" ? `Calculated TTM: Sum/Latest of ${qLatest4.join(", ")}` : (cm?.t || calcHints[selDef.key] || data.tags?.[selDef.key] || data.source);
  const unitDisplay = cm?.u || data.unitsNote || data.currency;
  const cellSource = selectedCell.yr === "TTM" ? "Calculated from Quarterly Filings" : (cm?.src || data.source);
  const valInfo = data.validation;
  const valBadge = valInfo ? (valInfo.badgeLabel || (valInfo.status === "pass" ? "All Passed" : (valInfo.status === "unverified" ? "Unverified" : `${valInfo.warnings} Flagged`))) : "";
  const valBadgeCls = valInfo ? (valInfo.status === "pass" ? "ok" : (valInfo.status === "unverified" ? "high" : "warn")) : "warn";

  container.innerHTML = `
    <div class="info-banner" style="margin-bottom:10px;"><strong>Source:</strong> ${esc(data.source)} • Currency: <strong>${esc(data.currency)}</strong></div>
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
        const sub = c === "TTM" ? "Trailing 12M" : (data.periodEnds?.[c] || "");
        return `<th>${c === "TTM" ? "TTM" : (isQuarterly ? esc(c) : `FY ${esc(c)}`)}${sub ? `<span class="th-sub">${esc(sub)}</span>` : ""}</th>`;
      }).join("")}</tr></thead>
      <tbody>${tableDefs.map(d => `<tr class="${d.highlight ? "row-hi" : ""}"><td>${esc(d.label)}</td>${tableCols.map(c => {
        const cell = getCell(d, c), isSel = selectedCell.key === d.key && selectedCell.yr === c;
        const badge = cell.val == null ? "" : `<span class="prov-tag ${cell.prov === "C" ? "prov-c" : "prov-r"}">${cell.prov}</span>`;
        const yoyHtml = cell.yoy != null ? `<span class="cell-yoy ${cell.
