function _latestPair(series, yrs) {
  for (let i = (yrs || []).length - 1; i >= 0; i--) {
    const v = series?.[yrs[i]];
    if (v != null && isFinite(v)) return { yr: yrs[i], val: v };
  }
  return { yr: null, val: null };
}

function _enrichedData(data) {
  const yrs = data.years || [], inc = { ...(data.income || {}) }, bal = { ...(data.balance || {}) }, cf = { ...(data.cashflow || {}) };
  inc.grossProfit = { ...(inc.grossProfit || {}) };
  inc.ebitda = { ...(inc.ebitda || {}) };
  bal.totalEquity = { ...(bal.totalEquity || {}) };
  bal.tangibleEquity = {};
  bal.netDebt = { ...(bal.netDebt || {}) };
  cf.fcf = { ...(cf.fcf || {}) };
  yrs.forEach(y => {
    if (inc.grossProfit[y] == null && inc.revenue?.[y] != null && inc.costOfRevenue?.[y] != null) inc.grossProfit[y] = inc.revenue[y] - inc.costOfRevenue[y];
    if (inc.ebitda[y] == null && inc.opInc?.[y] != null && (inc.da?.[y] ?? cf.daCf?.[y]) != null) inc.ebitda[y] = inc.opInc[y] + (inc.da?.[y] ?? cf.daCf?.[y]);
    if (bal.totalEquity[y] == null && bal.equity?.[y] != null) bal.totalEquity[y] = bal.equity[y] + (bal.nciEquity?.[y] || 0);
    if (bal.totalEquity[y] != null) bal.tangibleEquity[y] = bal.totalEquity[y] - (bal.goodwill?.[y] || 0) - (bal.intangibles?.[y] || 0);
    const cashAll = bal.cashAndStInv?.[y] ?? ((bal.cash?.[y] != null || bal.stInvestments?.[y] != null) ? (bal.cash?.[y] || 0) + (bal.stInvestments?.[y] || 0) : null);
    if (bal.netDebt[y] == null && bal.debt?.[y] != null && cashAll != null) bal.netDebt[y] = bal.debt[y] - cashAll;
    if (cf.fcf[y] == null && cf.ocf?.[y] != null && cf.capex?.[y] != null) cf.fcf[y] = cf.ocf[y] - cf.capex[y];
  });
  return { yrs, inc, bal, cf };
}

/* SECTION 3: FINANCIAL RATIOS */
function computeRatiosForData(data, manualMcap = null) {
  const { yrs, inc, bal, cf } = _enrichedData(data);
  const mcap = manualMcap || data.profile?.marketCap || null;
  const seriesOf = fn => { const out = {}; yrs.forEach(y => { const v = fn(y); if (v != null && isFinite(v)) out[y] = v; }); return out; };
  const safeDiv = (a, b, mult = 1) => (a != null && b != null && b !== 0) ? (a / b) * mult : null;

  const lRev = _latestPair(inc.revenue, yrs).val, lGp = _latestPair(inc.grossProfit, yrs).val;
  const lOp = _latestPair(inc.opInc, yrs).val, lEb = _latestPair(inc.ebitda, yrs).val;
  const lNi = _latestPair(inc.netInc, yrs).val, lFcf = _latestPair(cf.fcf, yrs).val;
  const lEq = _latestPair(bal.totalEquity, yrs).val, lTb = _latestPair(bal.tangibleEquity, yrs).val;
  const lNd = _latestPair(bal.netDebt, yrs).val;
  const ev = (mcap != null && lNd != null) ? (mcap + lNd) : mcap;

  return {
    valuation: [
      { name: "Price / Earnings (P/E)", fmt: "x", latest: mcap != null ? safeDiv(mcap, lNi) : null, history: {}, formula: "Market Cap ÷ Net Income", explain: "Price paid per dollar of annual net earnings." },
      { name: "Price / Sales (P/S)", fmt: "x", latest: mcap != null ? safeDiv(mcap, lRev) : null, history: {}, formula: "Market Cap ÷ Revenue", explain: "Market value relative to annual sales." },
      { name: "Price / Book (P/B)", fmt: "x", latest: mcap != null ? safeDiv(mcap, lEq) : null, history: {}, formula: "Market Cap ÷ Total Equity", explain: "Market value relative to accounting net assets." },
      { name: "Price / Tangible Book (P/TBV)", fmt: "x", latest: (mcap != null && lTb > 0) ? safeDiv(mcap, lTb) : null, history: {}, formula: "Market Cap ÷ (Equity − Goodwill − Intangibles)", explain: "Valuation against hard tangible net assets." },
      { name: "Price / FCF (P/FCF)", fmt: "x", latest: mcap != null ? safeDiv(mcap, lFcf) : null, history: {}, formula: "Market Cap ÷ Free Cash Flow", explain: "Valuation relative to free cash flow generated." },
      { name: "EV / EBITDA", fmt: "x", latest: (ev != null && lEb > 0) ? safeDiv(ev, lEb) : null, history: {}, formula: "(Market Cap + Net Debt) ÷ EBITDA", explain: "Enterprise valuation multiple before D&A, interest & taxes." },
      { name: "EV / EBIT", fmt: "x", latest: (ev != null && lOp > 0) ? safeDiv(ev, lOp) : null, history: {}, formula: "(Market Cap + Net Debt) ÷ Operating Income", explain: "Enterprise valuation relative to core operating profit." },
      { name: "Free Cash Flow Yield", fmt: "%", latest: mcap != null ? safeDiv(lFcf, mcap, 100) : null, history: {}, formula: "(FCF ÷ Market Cap) × 100", explain: "Free cash return relative to market cap." }
    ],
    profitability: [
      { name: "Gross Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.grossProfit?.[y], inc.revenue?.[y], 100)), formula: "(Gross Profit ÷ Revenue) × 100", explain: "Percentage of revenue retained after Cost of Goods Sold; core indicator of pricing power." },
      { name: "Operating Margin (EBIT %)", fmt: "%", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.revenue?.[y], 100)), formula: "(Operating Income ÷ Revenue) × 100", explain: "Core operating profitability after operating expenses." },
      { name: "EBITDA Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.ebitda?.[y], inc.revenue?.[y], 100)), formula: "(EBITDA ÷ Revenue) × 100", explain: "Operating cash margin before depreciation & amortisation." },
      { name: "Net Profit Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], inc.revenue?.[y], 100)), formula: "(Net Income ÷ Revenue) × 100", explain: "Bottom-line profit earned per dollar of sales." },
      { name: "Free Cash Flow Margin", fmt: "%", history: seriesOf(y => safeDiv(cf.fcf?.[y], inc.revenue?.[y], 100)), formula: "(FCF ÷ Revenue) × 100", explain: "Share of sales converted into distributable cash flow." },
      { name: "Return on Equity (ROE)", fmt: "%", history: seriesOf(y => (bal.totalEquity?.[y] > 0 ? safeDiv(inc.netInc?.[y], bal.totalEquity?.[y], 100) : null)), formula: "(Net Income ÷ Total Equity) × 100", explain: "Return generated on shareholders' equity." },
      { name: "Pre-Tax ROIC", fmt: "%", history: seriesOf(y => { const cashAll = bal.cashAndStInv?.[y] ?? (bal.cash?.[y] || 0); const ic = (bal.debt?.[y] ?? 0) + (bal.totalEquity?.[y] ?? 0) - cashAll; return ic > 0 ? safeDiv(inc.opInc?.[y], ic, 100) : null; }), formula: "Operating Income ÷ (Debt + Equity − Cash)", explain: "Pre-tax operating return on net invested capital." },
      { name: "Return on Assets (ROA)", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], bal.assets?.[y], 100)), formula: "(Net Income ÷ Total Assets) × 100", explain: "Profit generated relative to total assets." }
    ],
    liquidity: [
      { name: "Current Ratio", fmt: "x", history: seriesOf(y => safeDiv(bal.currentAssets?.[y], bal.currentLiabilities?.[y])), formula: "Current Assets ÷ Current Liabilities", explain: "Short-term liquidity cushion covering 12-month obligations." },
      { name: "Quick Ratio", fmt: "x", history: seriesOf(y => { const cl = bal.currentLiabilities?.[y]; if (!cl) return null; if (bal.currentAssets?.[y] != null && bal.inventory?.[y] != null) return (bal.currentAssets[y] - bal.inventory[y]) / cl; if (bal.cashAndStInv?.[y] != null && bal.receivables?.[y] != null) return (bal.cashAndStInv[y] + bal.receivables[y]) / cl; return null; }), formula: "(Current Assets − Inventory) ÷ Current Liab.", explain: "Strict liquidity excluding inventory." },
      { name: "Cash & ST Inv. / Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y] ?? bal.cash?.[y], bal.assets?.[y], 100)), formula: "(Cash & ST Inv. ÷ Assets) × 100", explain: "Share of assets held in liquid cash." },
      { name: "Cash / Total Liabilities", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y] ?? bal.cash?.[y], bal.liabilities?.[y], 100)), formula: "(Cash & ST Inv. ÷ Liabilities) × 100", explain: "Immediate cash buffer against total liabilities." }
    ],
    solvency: [
      { name: "Debt-to-Equity", fmt: "x", history: seriesOf(y => (bal.totalEquity?.[y] > 0 ? safeDiv(bal.debt?.[y], bal.totalEquity?.[y]) : null)), formula: "Total Debt ÷ Total Equity", explain: "Leverage comparing debt against equity." },
      { name: "Net Debt / EBITDA", fmt: "x", history: seriesOf(y => (inc.ebitda?.[y] > 0 && bal.netDebt?.[y] != null ? bal.netDebt[y] / inc.ebitda[y] : null)), formula: "Net Debt ÷ EBITDA", explain: "Years of EBITDA needed to pay off net debt. Negative = net cash." },
      { name: "Net Debt / Operating Income", fmt: "x", history: seriesOf(y => (inc.opInc?.[y] > 0 && bal.netDebt?.[y] != null ? bal.netDebt[y] / inc.opInc[y] : null)), formula: "Net Debt ÷ Operating Income", explain: "Years of EBIT needed to pay off net debt." },
      { name: "Interest Coverage", fmt: "x", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.interestExpense?.[y])), formula: "Operating Income ÷ Interest Expense", explain: "How comfortably operating profit covers interest expense." },
      { name: "Debt-to-Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.debt?.[y], bal.assets?.[y], 100)), formula: "(Total Debt ÷ Total Assets) × 100", explain: "Percentage of assets financed with debt." },
      { name: "Cash / Total Debt", fmt: "%", history: seriesOf(y => (bal.debt?.[y] > 0 ? safeDiv(bal.cashAndStInv?.[y] ?? bal.cash?.[y], bal.debt?.[y], 100) : null)), formula: "(Cash & ST Inv. ÷ Total Debt) × 100", explain: "Share of debt covered directly by cash reserves." }
    ],
    efficiency: [
      { name: "Asset Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.revenue?.[y], bal.assets?.[y])), formula: "Revenue ÷ Total Assets", explain: "Revenue generated per dollar of assets." },
      { name: "Receivables Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.revenue?.[y], bal.receivables?.[y])), formula: "Revenue ÷ Accounts Receivable", explain: "How quickly customers pay invoices." },
      { name: "Days Sales Outstanding (DSO)", fmt: "d", history: seriesOf(y => (inc.revenue?.[y] > 0 && bal.receivables?.[y] != null ? (bal.receivables[y] / inc.revenue[y]) * 365 : null)), formula: "(Receivables ÷ Revenue) × 365", explain: "Average days to collect payment after a sale." },
      { name: "Inventory Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.costOfRevenue?.[y], bal.inventory?.[y])), formula: "Cost of Revenue ÷ Inventory", explain: "How often inventory turns over per year." },
      { name: "CapEx Intensity", fmt: "%", history: seriesOf(y => safeDiv(cf.capex?.[y], inc.revenue?.[y], 100)), formula: "(CapEx ÷ Revenue) × 100", explain: "Capital intensity; lower values mean asset-light economics." },
      { name: "FCF Conversion", fmt: "%", history: seriesOf(y => (inc.netInc?.[y] > 0 ? safeDiv(cf.fcf?.[y], inc.netInc?.[y], 100) : null)), formula: "(FCF ÷ Net Income) × 100", explain: "How cleanly accounting earnings convert into free cash." }
    ]
  };
}

function formatRatioVal(val, fmt) {
  if (val == null || !isFinite(val)) return "—";
  if (fmt === "%") return `${val.toFixed(1)}%`;
  if (fmt === "x") return `${val.toFixed(2)}x`;
  if (fmt === "d") return `${val.toFixed(0)}d`;
  return val.toFixed(2);
}

async function renderSectionRatios(stage, data) {
  if (!data || !data.years || !data.years.length) { stage.innerHTML = `<div class="card"><div class="loading-msg">Financial filings for <strong>${esc(currentStock.ticker)}</strong> aren't cached in <code>data/</code> yet.</div></div>`; return; }
  const key = stockStorageKey(currentStock);
  let savedMcap = safeGet(`finlens_mcap_v1_${key}`, null);
  if (!savedMcap && activeRatioCat === "valuation") {
    const q = await fetchLiveQuoteForStock(currentStock);
    const sh = _latestPair(data.income?.dilutedShares, data.years).val || _latestPair(data.income?.basicShares, data.years).val;
    if (q && q.price && sh) savedMcap = Math.round(q.price * sh);
  }
  const cats = [{ id: "profitability", label: "Profitability" }, { id: "valuation", label: "Valuation" }, { id: "liquidity", label: "Liquidity" }, { id: "solvency", label: "Debt & Solvency" }, { id: "efficiency", label: "Efficiency" }];
  const ratiosByCat = computeRatiosForData(data, savedMcap), items = ratiosByCat[activeRatioCat] || [], yrs = data.years;
  const gmLatest = _latestPair(ratiosByCat.profitability[0].history, yrs), omLatest = _latestPair(ratiosByCat.profitability[1].history, yrs);
  const roeLatest = _latestPair(ratiosByCat.profitability[5].history, yrs), deLatest = _latestPair(ratiosByCat.solvency[0].history, yrs);

  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Key Ratios Snapshot</h3><span class="badge">${esc(gmLatest.yr ? `FY ${gmLatest.yr}` : "Filings")}</span></div>
      <div class="stats-grid" style="margin-top:4px;margin-bottom:12px;">
        <div class="stat-box"><span>Gross Margin</span><strong class="num pos">${formatRatioVal(gmLatest.val, "%")}</strong></div>
        <div class="stat-box"><span>Operating Margin</span><strong class="num">${formatRatioVal(omLatest.val, "%")}</strong></div>
        <div class="stat-box"><span>Return on Equity</span><strong class="num">${formatRatioVal(roeLatest.val, "%")}</strong></div>
        <div class="stat-box"><span>Debt / Equity</span><strong class="num">${formatRatioVal(deLatest.val, "x")}</strong></div>
      </div>
      <div class="controls-row"><div class="mini-pills">${cats.map(c => `<button class="mini-pill ${activeRatioCat === c.id ? "active" : ""}" data-rcat="${c.id}">${c.label}</button>`).join("")}</div></div>
      ${activeRatioCat === "valuation" ? `
        <div class="controls-row" style="margin-bottom:12px;">
          <div class="field" style="flex:1;min-width:210px;"><label>Market Cap (${esc(data.currency)})</label><input id="ratioMcapInput" type="number" step="any" placeholder="Auto-filled from live quote or enter manually" value="${esc(savedMcap || "")}" /></div>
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
    const card = document.createElement("div"); card.className = "ratio-card";
    card.innerHTML = `<div class="ratio-top"><span class="ratio-name">${esc(r.name)}</span><span class="ratio-val num">${formatRatioVal(latestVal, r.fmt)}</span></div><div class="ratio-explain">${esc(r.explain)}</div><div class="ratio-formula">Formula: ${esc(r.formula)}</div>${histYrs.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="ratio-history-toggle" data-hist="${idx}">History (${histYrs.length}Y)</button><button class="ratio-history-toggle" data-plot="${idx}">Plot Trend</button></div><div class="ratio-history-drawer" id="rhist-${idx}"><div class="hist-pills">${[...histYrs].reverse().slice(0, 10).map(y => `<div class="hist-pill num"><span>${esc(y)}</span><strong>${formatRatioVal(r.history[y], r.fmt)}</strong></div>`).join("")}</div></div>` : `<div class="ratio-formula">${r.name === "Gross Margin" ? "Not reported (e.g. bank/insurer with no Cost of Revenue)." : "Requires live price / Balance Sheet line."}</div>`}`;
    grid.appendChild(card);
  });
  grid.querySelectorAll("[data-hist]").forEach(b => { b.onclick = () => document.getElementById(`rhist-${b.dataset.hist}`).classList.toggle("open"); });
  grid.querySelectorAll("[data-plot]").forEach(b => {
    b.onclick = () => {
      const item = items[parseInt(b.dataset.plot, 10)], histYrs = yrs.filter(y => item.history[y] != null).slice(-15), wrap = document.getElementById("ratioChartWrap");
      wrap.classList.remove("hidden"); document.getElementById("ratioChartTitle").textContent = `${item.name} (${histYrs[0]}–${histYrs[histYrs.length - 1]})`; destroyChart("ratio");
      activeCharts.ratio = new Chart(document.getElementById("ratioChartCanvas").getContext("2d"), { type: "line", data: { labels: histYrs, datasets: [{ label: item.name, data: histYrs.map(y => item.history[y]), borderColor: "#10b981", backgroundColor: "rgba(16,185,129,0.16)", fill: true, tension: 0.25, pointRadius: 3 }] }, options: buildChartOpts(data.currency, false, false, item.fmt === "%") });
      wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
  });
}

/* SECTIONS 5, 6, 7: CLEAN AI-ONLY VIEWS */
function renderSectionQuality(stage, data) {
  stage.innerHTML = `<div id="aiQualityMount"></div>`;
  renderAiSpotlightCard(document.getElementById("aiQualityMount"), "quality", data);
}
function renderSectionManagement(stage, data) {
  stage.innerHTML = `<div id="aiMgmtMount"></div>`;
  renderAiSpotlightCard(document.getElementById("aiMgmtMount"), "management", data);
}
function renderSectionRisks(stage, data) {
  stage.innerHTML = `<div id="aiRisksMount"></div>`;
  renderAiSpotlightCard(document.getElementById("aiRisksMount"), "risks", data);
}

/* SECTION 8: EXPANDED VALUATION MULTIPLES + 10Y DCF */
async function renderSectionValuation(stage, data) {
  if (!data || !data.years || !data.years.length) { stage.innerHTML = `<div class="card"><div class="loading-msg">Historical SEC filings are required for Valuation.</div></div>`; return; }
  const { yrs, inc, bal, cf } = _enrichedData(data);
  const lFcf = _latestPair(cf.fcf, yrs), lNi = _latestPair(inc.netInc, yrs), lRev = _latestPair(inc.revenue, yrs);
  const lOp = _latestPair(inc.opInc, yrs), lEb = _latestPair(inc.ebitda, yrs), lEq = _latestPair(bal.totalEquity, yrs);
  const lTb = _latestPair(bal.tangibleEquity, yrs), lCash = _latestPair(bal.cashAndStInv, yrs), lDebt = _latestPair(bal.debt, yrs);
  const lSh = _latestPair(inc.dilutedShares, yrs).val || _latestPair(inc.basicShares, yrs).val || ((lNi.val && _latestPair(inc.eps, yrs).val) ? Math.round(Math.abs(lNi.val / _latestPair(inc.eps, yrs).val)) : 0);

  const fcfCagr5 = calcCagr(cf.fcf, yrs, 5), revCagr5 = calcCagr(inc.revenue, yrs, 5), refG = fcfCagr5 != null ? Math.min(25, Math.max(0, fcfCagr5)) : (revCagr5 != null ? Math.min(20, Math.max(0, revCagr5)) : 8);
  const key = stockStorageKey(currentStock);
  let price = safeGet(`finlens_price_v1_${key}`, null);
  if (price == null) {
    const q = await fetchLiveQuoteForStock(currentStock);
    if (q && q.price) price = q.price;
  }
  const latestBaseFcf = lFcf.val ?? lNi.val ?? 0;
  const fcfLabel = lFcf.yr ? `Latest FCF (FY ${lFcf.yr})` : `Latest Net Inc (FY ${lNi.yr})`;

  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Valuation Multiples</h3><span class="badge">${esc(lRev.yr ? `FY ${lRev.yr} Fundamentals` : "SEC Filings")}</span></div>
      <div class="form-grid" style="margin-bottom:10px;">
        <div class="field"><label>Current Share Price (USD)</label><input id="valPriceInput" type="number" step="any" placeholder="Auto-fetched or enter price" value="${price != null ? price : ""}" /></div>
        <div class="field"><label>Diluted Shares</label><input id="valSharesInput" type="number" step="any" value="${lSh || ""}" placeholder="Shares count" /></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <span id="valMcapBanner" style="font-size:12px;color:var(--muted);"></span>
        <button id="applyValInputsB
