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
