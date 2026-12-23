/* ========================================================================
   7. COMPANY DASHBOARD & SECTION ROUTER
   ======================================================================== */
async function openCompanyDashboard(stock, targetSection = "hub") {
  const isNewStock = !currentStock || currentStock.symbol !== stock.symbol || mountedHeaderSymbol !== stock.symbol;
  currentStock = stock; safeSet("last_stock_v4", stock); recordRecentStock(stock);
  if (isNewStock) { selectedCell = null; comparePeers = []; }
  setView("company", { skipCompanyRender: true });

  document.getElementById("coName").textContent = `${stock.name || stock.ticker} (${stock.ticker})`;
  const exBadge = document.getElementById("coExchangeBadge"); exBadge.textContent = stock.exchange; exBadge.className = "res-exch us";
  document.getElementById("coTickerLabel").textContent = getTvSymbol(stock);
  document.getElementById("coMarketLabel").textContent = "• United States";
  document.getElementById("subCoName").textContent = stock.name || stock.ticker;
  document.getElementById("subCoTicker").textContent = getTvSymbol(stock);
  document.querySelectorAll(".exch-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.exch === stock.exchange));
  updateStarButtons();

  const tvSym = getTvSymbol(stock);
  if (mountedHeaderSymbol !== stock.symbol) {
    mountedHeaderSymbol = stock.symbol;
    mountTradingViewWidget(document.getElementById("coSymbolInfoBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js", { symbol: tvSym, width: "100%", locale: "en", colorTheme: "dark", isTransparent: true });
    renderCompanyProfileSlot(stock, null);
  }
  openCompanySection(targetSection);
  const data = await loadCompanyData(stock);
  if (currentStock.symbol === stock.symbol) {
    renderCompanyProfileSlot(stock, data);
    if (activeSection === "hub") renderHubGrid(data); else renderActiveSection(data);
  }
}

function renderCompanyProfileSlot(stock, data) {
  const slot = document.getElementById("coProfileSlot"), prof = data && data.profile ? data.profile : null;
  if (prof && (prof.marketCap || prof.sector || prof.industry || prof.description)) {
    delete slot.dataset.tvMounted;
    const mcap = prof.marketCap ? formatMoney(prof.marketCap, data.currency || "USD") : "See live quote above";
    slot.innerHTML = `<div class="profile-meta-grid"><div class="meta-pill-box"><span>Market Capitalisation</span><strong class="num">${esc(mcap)}</strong></div><div class="meta-pill-box"><span>Sector</span><strong>${esc(prof.sector || "Not Available")}</strong></div><div class="meta-pill-box"><span>Industry</span><strong>${esc(prof.industry || "Not Available")}</strong></div></div>${prof.description ? `<p class="desc-text">${esc(prof.description.length > 260 ? prof.description.slice(0, 260) + "…" : prof.description)}</p>` : ""}`;
  } else if (slot.dataset.tvMounted !== stock.symbol) {
    slot.dataset.tvMounted = stock.symbol;
    slot.innerHTML = `<div class="widget-box" id="coProfileTvBox" style="margin-top:12px;"></div>`;
    mountTradingViewWidget(document.getElementById("coProfileTvBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js", { width: "100%", height: 340, isTransparent: true, colorTheme: "dark", symbol: getTvSymbol(stock), locale: "en" });
  }
}

document.querySelectorAll(".exch-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const newExch = btn.dataset.exch, newSym = `${newExch}:${currentStock.ticker.replace("-", ".")}`, known = findStock(newSym);
    openCompanyDashboard(known || { symbol: newSym, ticker: currentStock.ticker, exchange: newExch, market: "US", name: currentStock.name || currentStock.ticker }, activeSection);
  });
});

function openCompanySection(sectionId) {
  activeSection = sectionId;
  const isHub = sectionId === "hub";
  document.getElementById("companyOverviewBanner").classList.toggle("hidden", !isHub);
  document.getElementById("companySectionShell").classList.toggle("hidden", isHub);
  updateTopBar();
  const data = dataCache.get(stockStorageKey(currentStock)) || null;
  if (isHub) renderHubGrid(data); else { renderSectionPills(); renderActiveSection(data); }
  window.scrollTo({ top: 0, behavior: "instant" });
}

function renderHubGrid(data) {
  const grid = document.getElementById("companyHubGrid"), key = stockStorageKey(currentStock);
  const notes = safeGet(`finlens_notes_v1_${key}`, {}), hasNotes = !!(notes.thesis || (notes.entries || []).length);
  const hasAiReport = !!safeGet(`finlens_ai_report_v1_${key}`, null);
  grid.innerHTML = "";
  COMPANY_SECTIONS.forEach(sec => {
    let badgeText = "Available", ready = false;
    if (sec.id === "financials" || sec.id === "ratios" || sec.id === "valuation") {
      if (data && data.years && data.years.length) { badgeText = `${data.years.length}Y Filings`; ready = true; }
      else badgeText = sec.id === "financials" ? "TradingView Live" : "Needs Filings";
    } else if (sec.id === "ai") { badgeText = hasAiReport ? "Report Saved" : "Gemini Ready"; ready = true; }
    else if (sec.id === "quality" || sec.id === "management" || sec.id === "risks") {
      const k2 = `finlens_ai_${sec.id === "management" ? "mgmt" : sec.id}_v1_${key}`;
      badgeText = safeGet(k2, null) ? "AI Analysed" : "AI Ready"; ready = true;
    } else if (sec.id === "notes" && hasNotes) { badgeText = "Notes Saved"; ready = true; }
    else if (sec.id === "overview") { badgeText = "Price & Profile"; ready = true; }
    const btn = document.createElement("button"); btn.className = "hub-card";
    btn.innerHTML = `<div class="hub-card-top"><span class="hub-card-title">${sec.icon} ${sec.num}. ${esc(sec.title)}</span><span class="hub-card-arrow">→</span></div><div class="hub-card-desc">${esc(sec.desc)}</div><span class="hub-card-badge ${ready ? "ready" : ""}">${esc(badgeText)}</span>`;
    btn.onclick = () => openCompanySection(sec.id);
    grid.appendChild(btn);
  });
}

function renderSectionPills() {
  const bar = document.getElementById("sectionPillsBar"); bar.innerHTML = "";
  COMPANY_SECTIONS.forEach(sec => {
    const b = document.createElement("button"); b.className = `sec-pill ${activeSection === sec.id ? "active" : ""}`;
    b.textContent = `${sec.icon} ${sec.title}`; b.onclick = () => openCompanySection(sec.id);
    bar.appendChild(b);
  });
}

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
    snapHtml = `<div class="card"><div class="section-head"><h3 class="section-label">Key Financial Snapshot (FY ${esc(latest)})</h3><span class="badge">${esc(data.source)}</span></div><div class="stats-grid"><div class="stat-box"><span>Revenue</span><strong class="num">${formatMoney(rev, data.currency)}</strong></div><div class="stat-box"><span>Net Income (Parent)</span><strong class="num ${net < 0 ? "neg" : ""}">${formatMoney(net, data.currency)}</strong></div><div class="stat-box"><span>Free Cash Flow</span><strong class="num ${fcf < 0 ? "neg" : ""}">${formatMoney(fcf, data.currency)}</strong></div><div class="stat-box"><span>5Y Rev Growth</span><strong class="num ${cRev5 != null ? (cRev5 >= 0 ? "pos" : "neg") : ""}">${cRev5 != null ? `${cRev5 >= 0 ? "+" : ""}${cRev5.toFixed(1)}%/yr` : "—"}</strong></div><div class="stat-box"><span>Cash &amp; ST Inv.</span><strong class="num">${formatMoney(cash, data.currency)}</strong></div><div class="stat-box"><span>Total Debt</span><strong class="num">${formatMoney(debt, data.currency)}</strong></div><div class="stat-box"><span>Currency</span><strong>${esc(data.currency)}</strong></div><div class="stat-box"><span>History Depth</span><strong class="num">${yrs.length} Years</strong></div></div></div>`;
  }
  stage.innerHTML = `<div class="card"><div class="section-head"><h3 class="section-label">Price Action &amp; Chart</h3></div><div class="widget-box" id="ovChartBox" style="margin-top:0;"></div></div>${snapHtml}<div class="card"><div class="section-head"><h3 class="section-label">Company Profile</h3></div><div class="widget-box" id="ovProfileBox" style="margin-top:0;"></div></div>`;
  mountTradingViewWidget(document.getElementById("ovChartBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js", { symbols: [[currentStock.name || currentStock.ticker, `${tvSym}|12M`]], chartOnly: false, width: "100%", height: 410, locale: "en", colorTheme: "dark", autosize: false, showVolume: true, scalePosition: "right", scaleMode: "Normal", changeMode: "price-and-percent", chartType: "area", isTransparent: true });
  mountTradingViewWidget(document.getElementById("ovProfileBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js", { width: "100%", height: 420, isTransparent: true, colorTheme: "dark", symbol: tvSym, locale: "en" });
}

/* SECTION 2: FINANCIALS */
function renderSectionFinancials(stage, data) {
  const tmplNames = { bank: "Banking / Financial", insurance: "Insurance / Holding", reit: "REIT / Real Estate", standard: "Standard Corporate" };
  const tmplLabel = data?.industryTemplate ? (tmplNames[data.industryTemplate] || "Standard Corporate") : "";
  stage.innerHTML = `<div class="card"><div class="controls-row"><div class="mini-pills"><button class="mini-pill ${finFreq === "annual" ? "active" : ""}" id="freqAnnualBtn">Annual</button><button class="mini-pill ${finFreq === "quarterly" ? "active" : ""}" id="freqQuarterlyBtn">Quarterly</button><button class="mini-pill ${finFreq === "tv" ? "active" : ""}" id="freqTvBtn">TradingView 5Y</button></div>${tmplLabel ? `<span class="badge">${esc(tmplLabel)}</span>` : ""}</div><div id="finStatementSeg" class="seg-bar ${finFreq === "tv" ? "hidden" : ""}"><button class="seg-btn ${activeStmt === "income" ? "active" : ""}" data-stmt="income">📄 Income Statement</button><button class="seg-btn ${activeStmt === "balance" ? "active" : ""}" data-stmt="balance">⚖️ Balance Sheet</button><button class="seg-btn ${activeStmt === "cashflow" ? "active" : ""}" data-stmt="cashflow">💵 Cash Flow</button></div><div id="finBody"></div></div>`;
  document.getElementById("freqAnnualBtn").onclick = () => { finFreq = "annual"; selectedCell = null; renderSectionFinancials(stage, data); };
  document.getElementById("freqQuarterlyBtn").onclick = () => { finFreq = "quarterly"; selectedCell = null; renderSectionFinancials(stage, data); };
  document.getElementById("freqTvBtn").onclick = () => { finFreq = "tv"; renderSectionFinancials(stage, data); };
  stage.querySelectorAll("[data-stmt]").forEach(b => { b.onclick = () => { activeStmt = b.dataset.stmt; selectedCell = null; renderSectionFinancials(stage, data); }; });
  const body = document.getElementById("finBody");
  if (finFreq === "tv") { body.innerHTML = `<div class="widget-box" id="tvFinWidget" style="margin-top:0;"></div>`; mountTradingViewWidget(document.getElementById("tvFinWidget"), "https://s3.tradingview.com/external-embedding/embed-widget-financials.js", { isTransparent: true, displayMode: "regular", width: "100%", height: 740, colorTheme: "dark", symbol: getTvSymbol(currentStock), locale: "en" }); return; }
  if (finFreq === "quarterly") {
    if (data && data.quarterly && data.quarterly.periods && data.quarterly.periods.length) renderStatementWorkspace(body, { ...data, years: data.quarterly.periods, income: data.quarterly.income || {}, balance: data.quarterly.balance || {}, cashflow: data.quarterly.cashflow || {}, meta: data.quarterly.meta || {}, cellMeta: data.quarterly.cellMeta || {}, filings: data.quarterly.filings || {}, periodEnds: data.quarterly.periodEnds || data.periodEnds || {} }, true);
    else { body.innerHTML = `<div class="info-banner">Cached quarterly filings aren't in <code>data/${esc(getFileSlug(currentStock))}.json</code> yet. Showing live TradingView Financials below.</div><div class="widget-box" id="tvQuarterlyFallback" style="margin-top:0;"></div>`; mountTradingViewWidget(document.getElementById("tvQuarterlyFallback"), "https://s3.tradingview.com/external-embedding/embed-widget-financials.js", { isTransparent: true, displayMode: "regular", width: "100%", height: 720, colorTheme: "dark", symbol: getTvSymbol(currentStock), locale: "en" }); }
    return;
  }
  if (!data || !data.years || !data.years.length) { body.innerHTML = `<div class="loading-msg">Statements for <strong>${esc(currentStock.ticker)}</strong> aren't pre-loaded in <code>data/</code> yet.<br><br>• Tap <strong>TradingView 5Y</strong> above for live financial statements.<br>• Or run GitHub <strong>Actions → Update Financial Statements</strong> with <code>${esc(currentStock.ticker)}</code>.</div>`; return; }
  renderStatementWorkspace(body, data, false);
}
