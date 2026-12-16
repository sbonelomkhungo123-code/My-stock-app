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
      { name: "Price / FCF (P/FCF)", fmt: "x", latest: mcap != null ? safeDiv(mcap, cf.fcf?.[latestYr]) : null, history: {}, formula: "Market Cap ÷ Free Cash Flow", explain: "Measures valuation against cash left over after CapEx." },
      { name: "Free Cash Flow Yield", fmt: "%", latest: mcap != null ? safeDiv(cf.fcf?.[latestYr], mcap, 100) : null, history: {}, formula: "(FCF ÷ Market Cap) × 100", explain: "Cash return generated relative to total equity value." },
      { name: "EV / Operating Income", fmt: "x", latest: (mcap != null && inc.opInc?.[latestYr] > 0) ? safeDiv(mcap + (bal.debt?.[latestYr] || 0) - (bal.cashAndStInv?.[latestYr] || 0), inc.opInc?.[latestYr]) : null, history: {}, formula: "(Market Cap + Debt − Cash) ÷ Op. Income", explain: "Capital-structure-neutral valuation multiple." }
    ],
    profitability: [
      { name: "Gross Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.grossProfit?.[y], inc.revenue?.[y], 100)), formula: "(Gross Profit ÷ Revenue) × 100", explain: "Share of revenue retained after direct costs." },
      { name: "Operating Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.revenue?.[y], 100)), formula: "(Op. Income ÷ Revenue) × 100", explain: "Core operating profitability before interest and taxes." },
      { name: "Net Profit Margin", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], inc.revenue?.[y], 100)), formula: "(Net Income ÷ Revenue) × 100", explain: "Share of revenue converted into bottom-line profit." },
      { name: "Free Cash Flow Margin", fmt: "%", history: seriesOf(y => safeDiv(cf.fcf?.[y], inc.revenue?.[y], 100)), formula: "(FCF ÷ Revenue) × 100", explain: "Share of sales turning into free cash flow." },
      { name: "Return on Equity (ROE)", fmt: "%", history: seriesOf(y => (bal.equity?.[y] > 0 ? safeDiv(inc.netInc?.[y], bal.equity?.[y], 100) : null)), formula: "(Net Income ÷ Equity) × 100", explain: "Profit generated per unit of shareholders' equity." },
      { name: "Return on Assets (ROA)", fmt: "%", history: seriesOf(y => safeDiv(inc.netInc?.[y], bal.assets?.[y], 100)), formula: "(Net Income ÷ Total Assets) × 100", explain: "Efficiency of total assets in generating profit." },
      { name: "Pre-Tax ROIC", fmt: "%", history: seriesOf(y => { const ic = (bal.debt?.[y] ?? 0) + (bal.equity?.[y] ?? 0) - (bal.cashAndStInv?.[y] ?? 0); return ic > 0 ? safeDiv(inc.opInc?.[y], ic, 100) : null; }), formula: "Op. Income ÷ (Debt + Equity − Cash)", explain: "Pre-tax return earned on net invested capital." }
    ],
    liquidity: [
      { name: "Current Ratio", fmt: "x", history: seriesOf(y => safeDiv(bal.currentAssets?.[y], bal.currentLiabilities?.[y])), formula: "Current Assets ÷ Current Liabilities", explain: "Short-term liquidity cushion covering 12-month obligations." },
      { name: "Quick Ratio", fmt: "x", history: seriesOf(y => { const cl = bal.currentLiabilities?.[y]; if (!cl) return null; if (bal.currentAssets?.[y] != null && bal.inventory?.[y] != null) return (bal.currentAssets[y] - bal.inventory[y]) / cl; if (bal.cashAndStInv?.[y] != null && bal.receivables?.[y] != null) return (bal.cashAndStInv[y] + bal.receivables[y]) / cl; return null; }), formula: "(Current Assets − Inventory) ÷ Current Liab.", explain: "Stricter liquidity test excluding inventory." },
      { name: "Cash & ST Inv. / Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y], bal.assets?.[y], 100)), formula: "(Cash & ST Inv. ÷ Assets) × 100", explain: "Share of assets held in liquid cash and short-term investments." },
      { name: "Cash / Total Liabilities", fmt: "%", history: seriesOf(y => safeDiv(bal.cashAndStInv?.[y], bal.liabilities?.[y], 100)), formula: "(Cash & ST Inv. ÷ Liabilities) × 100", explain: "Immediate cash buffer against total liabilities." }
    ],
    solvency: [
      { name: "Debt-to-Equity", fmt: "x", history: seriesOf(y => (bal.equity?.[y] > 0 ? safeDiv(bal.debt?.[y], bal.equity?.[y]) : null)), formula: "Total Debt ÷ Shareholders' Equity", explain: "Financial leverage comparing debt capital against equity." },
      { name: "Debt-to-Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.debt?.[y], bal.assets?.[y], 100)), formula: "(Total Debt ÷ Total Assets) × 100", explain: "Percentage of total assets financed through debt." },
      { name: "Liabilities-to-Assets", fmt: "%", history: seriesOf(y => safeDiv(bal.liabilities?.[y], bal.assets?.[y], 100)), formula: "(Total Liabilities ÷ Total Assets) × 100", explain: "Total claims against total assets." },
      { name: "Net Debt / Op. Income", fmt: "x", history: seriesOf(y => (inc.opInc?.[y] > 0 && bal.debt?.[y] != null ? ((bal.debt[y] - (bal.cashAndStInv?.[y] || 0)) / inc.opInc[y]) : null)), formula: "(Debt − Cash) ÷ Op. Income", explain: "Years of operating income needed to repay net debt." },
      { name: "Cash / Total Debt", fmt: "%", history: seriesOf(y => (bal.debt?.[y] > 0 ? safeDiv(bal.cashAndStInv?.[y], bal.debt?.[y], 100) : null)), formula: "(Cash & ST Inv. ÷ Total Debt) × 100", explain: "Percentage of total debt covered directly by cash reserves." },
      { name: "Interest Coverage", fmt: "x", history: seriesOf(y => safeDiv(inc.opInc?.[y], inc.interestExpense?.[y])), formula: "Op. Income ÷ Interest Expense", explain: "How comfortably operating profits cover interest payments." }
    ],
    efficiency: [
      { name: "Asset Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.revenue?.[y], bal.assets?.[y])), formula: "Revenue ÷ Total Assets", explain: "Revenue generated per unit of assets employed." },
      { name: "Inventory Turnover", fmt: "x", history: seriesOf(y => safeDiv(inc.costOfRevenue?.[y], bal.inventory?.[y])), formula: "Cost of Revenue ÷ Inventory", explain: "How many times inventory is sold and replaced per period." },
      { name: "CapEx Intensity", fmt: "%", history: seriesOf(y => safeDiv(cf.capex?.[y], inc.revenue?.[y], 100)), formula: "(CapEx ÷ Revenue) × 100", explain: "Capital intensity; lower values reflect asset-light economics." },
      { name: "CapEx / Operating Cash Flow", fmt: "%", history: seriesOf(y => (cf.ocf?.[y] > 0 ? safeDiv(cf.capex?.[y], cf.ocf?.[y], 100) : null)), formula: "(CapEx ÷ Operating Cash Flow) × 100", explain: "Share of operating cash consumed by CapEx." },
      { name: "FCF Conversion", fmt: "%", history: seriesOf(y => (inc.netInc?.[y] > 0 ? safeDiv(cf.fcf?.[y], inc.netInc?.[y], 100) : null)), formula: "(FCF ÷ Net Income) × 100", explain: "Values near/above 100% show strong cash conversion." }
    ]
  };
}

function formatRatioVal(val, fmt) {
  if (val == null || !isFinite(val)) return "—";
  return fmt === "%" ? `${val.toFixed(1)}%` : (fmt === "x" ? `${val.toFixed(2)}x` : val.toFixed(2));
}

function renderSectionRatios(stage, data) {
  if (!data || !data.years || !data.years.length) { stage.innerHTML = `<div class="card"><div class="loading-msg">Financial filings for <strong>${esc(currentStock.ticker)}</strong> aren't cached in <code>data/</code> yet.</div></div>`; return; }
  const key = stockStorageKey(currentStock), savedMcap = safeGet(`finlens_mcap_v1_${key}`, null), mcapInputVal = savedMcap || data.profile?.marketCap || "";
  const cats = [{ id: "valuation", label: "Valuation" }, { id: "profitability", label: "Profitability" }, { id: "liquidity", label: "Liquidity" }, { id: "solvency", label: "Debt & Solvency" }, { id: "efficiency", label: "Efficiency" }];
  const ratiosByCat = computeRatiosForData(data, savedMcap), items = ratiosByCat[activeRatioCat] || [], yrs = data.years, latestYr = yrs[yrs.length - 1];

  stage.innerHTML = `<div class="card"><div class="controls-row"><div class="mini-pills">${cats.map(c => `<button class="mini-pill ${activeRatioCat === c.id ? "active" : ""}" data-rcat="${c.id}">${c.label}</button>`).join("")}</div></div>${activeRatioCat === "valuation" ? `<div class="info-banner">Valuation multiples require Market Cap (${esc(data.currency)}). ${data.profile?.marketCap ? "Loaded from cached profile." : "Enter current Market Cap below."}</div><div class="controls-row" style="margin-bottom:12px;"><div class="field" style="flex:1;min-width:210px;"><label>Market Cap in ${esc(data.currency)}</label><input id="ratioMcapInput" type="number" step="any" placeholder="Enter Market Cap" value="${esc(mcapInputVal)}" /></div><button class="primary-btn" id="applyRatioMcapBtn" style="margin-top:18px;">Apply</button></div>` : ""}<div class="ratio-grid" id="ratioGridContainer"></div><div id="ratioChartWrap" class="hidden" style="margin-top:14px;"><div class="section-head"><h3 class="section-label" id="ratioChartTitle">Trend</h3></div><div class="chart-wrap"><canvas id="ratioChartCanvas"></canvas></div></div></div>`;

  stage.querySelectorAll("[data-rcat]").forEach(b => { b.onclick = () => { activeRatioCat = b.dataset.rcat; renderSectionRatios(stage, data); }; });
  const applyBtn = document.getElementById("applyRatioMcapBtn");
  if (applyBtn) applyBtn.onclick = () => { const v = parseFloat(document.getElementById("ratioMcapInput").value); safeSet(`finlens_mcap_v1_${key}`, isFinite(v) && v > 0 ? v : null); renderSectionRatios(stage, data); };

  const grid = document.getElementById("ratioGridContainer");
  items.forEach((r, idx) => {
    const histYrs = yrs.filter(y => r.history[y] != null);
    const latestVal = r.latest !== undefined ? r.latest : (histYrs.length ? r.history[histYrs[histYrs.length - 1]] : null);
    const card = document.createElement("div"); card.className = "ratio-card";
    card.innerHTML = `<div class="ratio-top"><span class="ratio-name">${esc(r.name)}</span><span class="ratio-val num">${formatRatioVal(latestVal, r.fmt)}</span></div><div class="ratio-explain">${esc(r.explain)}</div><div class="ratio-formula">Formula: ${esc(r.formula)}</div>${histYrs.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="ratio-history-toggle" data-hist="${idx}">History (${histYrs.length}Y)</button><button class="ratio-history-toggle" data-plot="${idx}">Plot Trend</button></div><div class="ratio-history-drawer" id="rhist-${idx}"><div class="hist-pills">${[...histYrs].reverse().slice(0, 10).map(y => `<div class="hist-pill num"><span>${esc(y)}</span><strong>${formatRatioVal(r.history[y], r.fmt)}</strong></div>`).join("")}</div></div>` : `<div class="ratio-formula">Historical series not available for ${esc(latestYr)}.</div>`}`;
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

/* SECTION 5: BUSINESS QUALITY & MOAT */
function renderSectionQuality(stage, data) {
  const key = stockStorageKey(currentStock), saved = safeGet(`finlens_moat_v1_${key}`, { pillars: { switching: "Unrated", network: "Unrated", cost: "Unrated", brand: "Unrated", scale: "Unrated" }, summary: "" });
  let quantHtml = `<div class="loading-msg" style="padding:12px;">Quantitative quality indicators appear when historical filings are cached.</div>`;
  if (data && data.years && data.years.length >= 2) {
    const yrs = data.years, inc = data.income || {}, cf = data.cashflow || {}, bal = data.balance || {};
    let revUp = 0, revCmp = 0;
    for (let i = 1; i < yrs.length; i++) { const p = inc.revenue?.[yrs[i - 1]], c = inc.revenue?.[yrs[i]]; if (p != null && c != null) { revCmp++; if (c > p) revUp++; } }
    const gm = yrs.map(y => (inc.grossProfit?.[y] != null && inc.revenue?.[y] > 0) ? (inc.grossProfit[y] / inc.revenue[y]) * 100 : null).filter(v => v != null);
    const om = yrs.map(y => (inc.opInc?.[y] != null && inc.revenue?.[y] > 0) ? (inc.opInc[y] / inc.revenue[y]) * 100 : null).filter(v => v != null);
    const latest = yrs[yrs.length - 1], netCash = (bal.cashAndStInv?.[latest] ?? 0) - (bal.debt?.[latest] ?? 0), fcfPos = yrs.filter(y => (cf.fcf?.[y] ?? 0) > 0).length;
    quantHtml = `<div class="stats-grid"><div class="stat-box"><span>Positive Rev Years</span><strong class="num">${revUp}/${revCmp}</strong></div><div class="stat-box"><span>Avg Gross Margin</span><strong class="num">${gm.length ? (gm.reduce((a, b) => a + b, 0) / gm.length).toFixed(1) + "%" : "—"}</strong></div><div class="stat-box"><span>Avg Operating Margin</span><strong class="num">${om.length ? (om.reduce((a, b) => a + b, 0) / om.length).toFixed(1) + "%" : "—"}</strong></div><div class="stat-box"><span>Positive FCF Years</span><strong class="num">${fcfPos}/${yrs.length}</strong></div></div><div class="flag-item"><span>Net Cash / (Net Debt) (FY ${esc(latest)})</span><span class="flag-badge ${netCash >= 0 ? "ok" : "warn"} num">${formatMoney(netCash, data.currency)}</span></div>`;
  }
  const pillars = [{ k: "switching", label: "Switching Costs", hint: "Friction to leave" }, { k: "network", label: "Network Effects", hint: "Value grows with users" }, { k: "cost", label: "Cost Advantage", hint: "Lower cost vs rivals" }, { k: "brand", label: "Brand / IP", hint: "Pricing power or IP" }, { k: "scale", label: "Efficient Scale", hint: "Niche dominance" }];
  stage.innerHTML = `<div id="aiQualityMount"></div><div class="card"><div class="section-head"><h3 class="section-label">Quantitative Quality Signals</h3></div>${quantHtml}</div><div class="card"><div class="section-head"><h3 class="section-label">Your Moat Scorecard</h3><span class="badge">Saved Locally</span></div><div class="form-grid">${pillars.map(p => `<div class="field"><label>${esc(p.label)} — <span style="font-weight:400;">${esc(p.hint)}</span></label><select data-pillar="${p.k}">${["Unrated", "None", "Narrow", "Wide"].map(o => `<option value="${o}" ${saved.pillars[p.k] === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>`).join("")}</div><div class="field" style="margin-top:10px;"><label>Your Moat Notes</label><textarea id="moatSummaryInput" rows="3" placeholder="Why competitors struggle to take share...">${esc(saved.summary || "")}</textarea></div><div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="moatSaveMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveMoatBtn" class="primary-btn">Save Assessment</button></div></div>`;
  renderAiSpotlightCard(document.getElementById("aiQualityMount"), "quality", data);
  document.getElementById("saveMoatBtn").onclick = () => {
    const updated = { pillars: {}, summary: document.getElementById("moatSummaryInput").value };
    stage.querySelectorAll("[data-pillar]").forEach(sel => { updated.pillars[sel.dataset.pillar] = sel.value; });
    safeSet(`finlens_moat_v1_${key}`, updated); document.getElementById("moatSaveMsg").textContent = "Saved!";
  };
}

/* SECTION 6: MANAGEMENT & LEADERSHIP */
function renderSectionManagement(stage, data) {
  const key = stockStorageKey(currentStock), saved = safeGet(`finlens_mgmt_v1_${key}`, { allocationRating: "Unrated", alignment: "Unrated", notes: "" });
  let capHtml = `<div class="loading-msg" style="padding:12px;">Capital allocation history requires cached statements.</div>`;
  if (data && data.years && data.years.length) {
    const yrs = data.years.slice(-5), ocfSum = yrs.reduce((s, y) => s + (data.cashflow?.ocf?.[y] || 0), 0), capexSum = yrs.reduce((s, y) => s + (data.cashflow?.capex?.[y] || 0), 0), fcfSum = yrs.reduce((s, y) => s + (data.cashflow?.fcf?.[y] || 0), 0);
    const firstY = yrs[0], lastY = yrs[yrs.length - 1], debtChg = (data.balance?.debt?.[lastY] != null && data.balance?.debt?.[firstY] != null) ? data.balance.debt[lastY] - data.balance.debt[firstY] : null;
    capHtml = `<div class="stats-grid"><div class="stat-box"><span>${yrs.length}Y OCF</span><strong class="num">${formatMoney(ocfSum, data.currency)}</strong></div><div class="stat-box"><span>${yrs.length}Y CapEx</span><strong class="num">${formatMoney(capexSum, data.currency)}</strong></div><div class="stat-box"><span>${yrs.length}Y FCF</span><strong class="num ${fcfSum >= 0 ? "pos" : "neg"}">${formatMoney(fcfSum, data.currency)}</strong></div><div class="stat-box"><span>${yrs.length}Y Debt Chg</span><strong class="num">${debtChg != null ? formatMoney(debtChg, data.currency) : "—"}</strong></div></div>${data.cik ? `<div class="source-bar"><span>Check executive bios &amp; pay in SEC DEF 14A filings:</span><a href="https://www.sec.gov/edgar/browse/?CIK=${encodeURIComponent(data.cik)}" target="_blank" rel="noopener">Open SEC Proxy Filings ↗</a></div>` : ""}`;
  }
  stage.innerHTML = `<div id="aiMgmtMount"></div><div class="card"><div class="section-head"><h3 class="section-label">Capital Allocation Track Record</h3></div>${capHtml}</div><div class="card"><div class="section-head"><h3 class="section-label">Your Leadership Notes</h3></div><div class="form-grid"><div class="field"><label>Capital Allocation</label><select id="mgmtAllocSel">${["Unrated", "Poor", "Average", "Strong", "Exceptional"].map(o => `<option ${saved.allocationRating === o ? "selected" : ""}>${o}</option>`).join("")}</select></div><div class="field"><label>Insider Alignment</label><select id="mgmtAlignSel">${["Unrated", "Low", "Moderate", "High / Founder-Led"].map(o => `<option ${saved.alignment === o ? "selected" : ""}>${o}</option>`).join("")}</select></div></div><div class="field" style="margin-top:10px;"><label>Your Notes</label><textarea id="mgmtNotesInput" rows="3" placeholder="CEO track record, M&A, buybacks/dividends...">${esc(saved.notes || "")}</textarea></div><div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="mgmtSaveMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveMgmtBtn" class="primary-btn">Save Notes</button></div></div>`;
  renderAiSpotlightCard(document.getElementById("aiMgmtMount"), "management", data);
  document.getElementById("saveMgmtBtn").onclick = () => { safeSet(`finlens_mgmt_v1_${key}`, { allocationRating: document.getElementById("mgmtAllocSel").value, alignment: document.getElementById("mgmtAlignSel").value, notes: document.getElementById("mgmtNotesInput").value }); document.getElementById("mgmtSaveMsg").textContent = "Saved!"; };
}

/* SECTION 7: RISKS */
function renderSectionRisks(stage, data) {
  const key = stockStorageKey(currentStock), savedRisks = safeGet(`finlens_risks_v1_${key}`, []), flags = [];
  if (data && data.years && data.years.length) {
    const yrs = data.years, latest = yrs[yrs.length - 1], prev = yrs.length > 1 ? yrs[yrs.length - 2] : null;
    const debt = data.balance?.debt?.[latest], eq = data.balance?.equity?.[latest], cash = data.balance?.cashAndStInv?.[latest], fcf = data.cashflow?.fcf?.[latest], net = data.income?.netInc?.[latest], rev = data.income?.revenue?.[latest], revPrev = prev ? data.income?.revenue?.[prev] : null;
    if (debt != null && eq != null) { const de = eq > 0 ? debt / eq : 99; flags.push({ label: `Leverage (Debt/Equity = ${eq > 0 ? de.toFixed(2) + "x" : "Neg. Equity"})`, level: de > 2 ? "high" : (de > 1 ? "warn" : "ok"), status: de > 2 ? "Elevated" : (de > 1 ? "Moderate" : "Conservative") }); }
    if (fcf != null) flags.push({ label: `Free Cash Flow (FY ${latest}: ${formatMoney(fcf, data.currency)})`, level: fcf < 0 ? "high" : "ok", status: fcf < 0 ? "Negative FCF" : "Cash Generative" });
    if (net != null) flags.push({ label: `Net Profit (FY ${latest}: ${formatMoney(net, data.currency)})`, level: net < 0 ? "high" : "ok", status: net < 0 ? "Net Loss" : "Profitable" });
    if (rev != null && revPrev != null && revPrev > 0) { const g = ((rev - revPrev) / revPrev) * 100; flags.push({ label: `YoY Revenue Trend (${g >= 0 ? "+" : ""}${g.toFixed(1)}%)`, level: g < -5 ? "high" : (g < 0 ? "warn" : "ok"), status: g < 0 ? "Contracting" : "Growing" }); }
    if (debt != null && cash != null) { const nd = debt - cash; flags.push({ label: `Net Debt (${formatMoney(nd, data.currency)})`, level: (fcf > 0 && nd / fcf > 4) ? "warn" : "ok", status: nd <= 0 ? "Net Cash" : "Net Debt" }); }
  }
  stage.innerHTML = `<div id="aiRisksMount"></div><div class="card"><div class="section-head"><h3 class="section-label">Automated Financial Risk Checks</h3></div>${flags.length ? flags.map(f => `<div class="flag-item"><span>${esc(f.label)}</span><span class="flag-badge ${f.level}">${esc(f.status)}</span></div>`).join("") : `<div class="loading-msg" style="padding:12px;">No cached filings for automated risk signals.</div>`}</div><div class="card"><div class="section-head"><h3 class="section-label">Your Risk Register</h3></div><div class="form-grid"><div class="field"><label>Category</label><select id="riskCatSel"><option>Competitive</option><option>Regulatory / Legal</option><option>Balance Sheet / Debt</option><option>Macro / Currency</option><option>Execution / Concentration</option></select></div><div class="field"><label>Severity</label><select id="riskSevSel"><option value="high">High</option><option value="warn">Medium</option><option value="ok">Low</option></select></div></div><div class="field" style="margin-top:8px;"><label>Risk Description</label><input id="riskDescInput" type="text" placeholder="e.g. Customer concentration..." /></div><div style="margin-top:10px;text-align:right;"><button id="addRiskBtn" class="primary-btn">+ Add Risk</button></div><div id="customRisksList" style="margin-top:12px;"></div></div>`;
  renderAiSpotlightCard(document.getElementById("aiRisksMount"), "risks", data);
  const listBox = document.getElementById("customRisksList");
  if (!savedRisks.length) listBox.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">No custom risks logged yet.</div>`;
  else {
    savedRisks.forEach((rk, i) => {
      const row = document.createElement("div"); row.className = "flag-item";
      row.innerHTML = `<div><strong style="font-size:12px;color:#93c5fd;">${esc(rk.cat)}</strong><div>${esc(rk.desc)}</div></div><div style="display:flex;align-items:center;gap:6px;"><span class="flag-badge ${esc(rk.sev)}">${rk.sev === "high" ? "High" : rk.sev === "warn" ? "Medium" : "Low"}</span><button class="icon-btn" data-del-risk="${i}">✕</button></div>`;
      listBox.appendChild(row);
    });
    listBox.querySelectorAll("[data-del-risk]").forEach(b => { b.onclick = () => { savedRisks.splice(parseInt(b.dataset.delRisk, 10), 1); safeSet(`finlens_risks_v1_${key}`, savedRisks); renderSectionRisks(stage, data); }; });
  }
  document.getElementById("addRiskBtn").onclick = () => { const desc = document.getElementById("riskDescInput").value.trim(); if (!desc) return; savedRisks.unshift({ cat: document.getElementById("riskCatSel").value, sev: document.getElementById("riskSevSel").value, desc }); safeSet(`finlens_risks_v1_${key}`, savedRisks); renderSectionRisks(stage, data); };
}

/* SECTION 8: VALUATION */
function renderSectionValuation(stage, data) {
  if (!data || !data.years || !data.years.length) { stage.innerHTML = `<div class="card"><div class="loading-msg">Historical financial filings are required for the Valuation model.</div></div>`; return; }
  const yrs = data.years, latest = yrs[yrs.length - 1], latestFcf = data.cashflow?.fcf?.[latest] ?? data.income?.netInc?.[latest] ?? 0, cash = data.balance?.cashAndStInv?.[latest] ?? 0, debt = data.balance?.debt?.[latest] ?? 0;
  const fcfCagr5 = calcCagr(data.cashflow?.fcf, yrs, 5), revCagr5 = calcCagr(data.income?.revenue, yrs, 5), refG = fcfCagr5 != null ? Math.min(25, Math.max(0, fcfCagr5)) : (revCagr5 != null ? Math.min(20, Math.max(0, revCagr5)) : 8);
  const estShares = data.income?.dilutedShares?.[latest] || ((data.income?.netInc?.[latest] && data.income?.eps?.[latest] && Math.abs(data.income.eps[latest]) > 0.001) ? Math.round(Math.abs(data.income.netInc[latest] / data.income.eps[latest])) : (data.profile?.sharesOutstanding || ""));
  stage.innerHTML = `<div class="card"><div class="section-head"><h3 class="section-label">Fundamentals Baseline (FY ${esc(latest)})</h3></div><div class="stats-grid"><div class="stat-box"><span>Latest FCF</span><strong class="num">${formatMoney(data.cashflow?.fcf?.[latest], data.currency)}</strong></div><div class="stat-box"><span>Cash &amp; ST Inv.</span><strong class="num">${formatMoney(cash, data.currency)}</strong></div><div class="stat-box"><span>Total Debt</span><strong class="num">${formatMoney(debt, data.currency)}</strong></div><div class="stat-box"><span>5Y Rev / FCF CAGR</span><strong class="num">${revCagr5 != null ? revCagr5.toFixed(1) + "%" : "—"} / ${fcfCagr5 != null ? fcfCagr5.toFixed(1) + "%" : "—"}</strong></div></div></div><div class="card"><div class="section-head"><h3 class="section-label">10-Year DCF Calculator</h3><span class="badge">${esc(data.currency)}</span></div><div class="form-grid"><div class="field"><label>Base Annual FCF (${esc(data.currency)})</label><input id="dcfBaseFcf" type="number" step="any" value="${Math.round(latestFcf)}" /></div><div class="field"><label>Diluted Shares</label><input id="dcfShares" type="number" step="any" value="${estShares}" placeholder="e.g. 15000000000" /></div><div class="field"><label>Yr 1–5 Growth (%)</label><input id="dcfG1" type="number" step="0.5" value="${refG.toFixed(1)}" /></div><div class="field"><label>Yr 6–10 Growth (%)</label><input id="dcfG2" type="number" step="0.5" value="${(refG * 0.6).toFixed(1)}" /></div><div class="field"><label>Discount Rate / WACC (%)</label><input id="dcfWacc" type="number" step="0.5" value="10.0" /></div><div class="field"><label>Terminal Growth (%)</label><input id="dcfTerm" type="number" step="0.25" value="2.5" /></div></div><div style="margin-top:12px;"><button id="runDcfBtn" class="primary-btn">Calculate Intrinsic Value</button></div><div id="dcfResults" class="stats-grid" style="margin-top:14px;"></div></div>`;
  function calcDcf() {
    const fcf0 = parseFloat(document.getElementById("dcfBaseFcf").value) || 0, shares = parseFloat(document.getElementById("dcfShares").value) || 0;
    const g1 = (parseFloat(document.getElementById("dcfG1").value) || 0) / 100, g2 = (parseFloat(document.getElementById("dcfG2").value) || 0) / 100, wacc = (parseFloat(document.getElementById("dcfWacc").value) || 10) / 100, tg = (parseFloat(document.getElementById("dcfTerm").value) || 2.5) / 100;
    if (wacc <= tg) { document.getElementById("dcfResults").innerHTML = `<div class="stat-box" style="grid-column:1/-1;"><strong class="neg">Discount Rate must exceed Terminal Growth.</strong></div>`; return; }
    let pvSum = 0, cur = fcf0; for (let y = 1; y <= 10; y++) { cur *= (1 + (y <= 5 ? g1 : g2)); pvSum += cur / Math.pow(1 + wacc, y); }
    const ev = pvSum + ((cur * (1 + tg)) / (wacc - tg)) / Math.pow(1 + wacc, 10), eqVal = ev + cash - debt, ps = shares > 0 ? eqVal / shares : null;
    document.getElementById("dcfResults").innerHTML = `<div class="stat-box"><span>Enterprise Value</span><strong class="num">${formatMoney(ev, data.currency)}</strong></div><div class="stat-box"><span>Intrinsic Equity</span><strong class="num pos">${formatMoney(eqVal, data.currency)}</strong></div><div class="stat-box"><span>Intrinsic Price</span><strong class="num pos">${ps != null ? formatMoney(ps, data.currency, true) : "Enter shares"}</strong></div><div class="stat-box"><span>20% Margin Safety</span><strong class="num">${ps != null ? formatMoney(ps * 0.8, data.currency, true) : formatMoney(eqVal * 0.8, data.currency)}</strong></div>`;
  }
  document.getElementById("runDcfBtn").onclick = calcDcf; calcDcf();
}

/* SECTION 9: COMPANY COMPARISON */
async function renderSectionComparison(stage, data) {
  stage.innerHTML = `<div class="card"><div class="section-head"><h3 class="section-label">Compare ${esc(currentStock.ticker)} Against Peers</h3></div><div class="search-wrap" id="cmpSearchWrap"><div class="search-input-box"><span>🔍</span><input id="cmpSearchInput" type="text" placeholder="Add peer (e.g. MSFT, GOOGL, FSR)..." autocomplete="off" /><button id="cmpClearBtn" class="clear-btn">✕</button></div><div id="cmpDropdown" class="dropdown"></div></div><div class="chips-wrap" id="cmpPeerChips" style="margin-top:12px;"></div><div class="controls-row" style="margin-top:12px;"><div class="mini-pills">${[{ k: "revenue", l: "Revenue" }, { k: "netInc", l: "Net Income" }, { k: "fcf", l: "Free Cash Flow" }, { k: "opMargin", l: "Operating Margin %" }].map(m => `<button class="mini-pill ${compareMetricKey === m.k ? "active" : ""}" data-cmp-m="${m.k}">${m.l}</button>`).join("")}</div></div><div class="chart-wrap"><canvas id="cmpChartCanvas"></canvas></div><div class="table-wrap" id="cmpTableWrap" style="margin-top:12px;"></div></div>`;
  const inp = document.getElementById("cmpSearchInput"), clr = document.getElementById("cmpClearBtn"), dd = document.getElementById("cmpDropdown"), wrap = document.getElementById("cmpSearchWrap");
  const refreshCmp = () => renderSearchDropdown(dd, inp, clr, "ALL", peer => { if (peer.symbol !== currentStock.symbol && !comparePeers.some(p => p.symbol === peer.symbol) && comparePeers.length < 3) { comparePeers.push(peer); renderSectionComparison(stage, data); } });
  inp.addEventListener("focus", refreshCmp); inp.addEventListener("input", refreshCmp); clr.addEventListener("click", () => { inp.value = ""; refreshCmp(); });
  document.addEventListener("click", e => { if (!wrap.contains(e.target)) dd.classList.remove("open"); });
  stage.querySelectorAll("[data-cmp-m]").forEach(b => { b.onclick = () => { compareMetricKey = b.dataset.cmpM; renderSectionComparison(stage, data); }; });
  const chipsBox = document.getElementById("cmpPeerChips"), baseChip = document.createElement("span");
  baseChip.className = "chip"; baseChip.style.borderColor = "var(--accent)"; baseChip.textContent = `📌 ${currentStock.ticker}`; chipsBox.appendChild(baseChip);
  comparePeers.forEach((p, idx) => { const c = document.createElement("button"); c.className = "chip"; c.textContent = `${p.ticker} ✕`; c.onclick = () => { comparePeers.splice(idx, 1); renderSectionComparison(stage, data); }; chipsBox.appendChild(c); });
  const loaded = await Promise.all([currentStock, ...comparePeers].map(async s => ({ stock: s, data: await loadCompanyData(s) })));
  const valid = loaded.filter(x => x.data && x.data.years && x.data.years.length), tblWrap = document.getElementById("cmpTableWrap");
  if (!valid.length) { tblWrap.innerHTML = `<div class="loading-msg">No cached statement files available for comparison yet.</div>`; return; }
  const allYrs = [...new Set(valid.flatMap(v => v.data.years))].sort().slice(-10), colors = ["#10b981", "#3b82f6", "#f59e0b", "#a855f7"], isMargin = compareMetricKey === "opMargin";
  destroyChart("cmp");
  activeCharts.cmp = new Chart(document.getElementById("cmpChartCanvas").getContext("2d"), { type: "line", data: { labels: allYrs, datasets: valid.map((v, i) => ({ label: `${v.stock.ticker} (${v.data.currency})`, data: allYrs.map(y => isMargin ? ((v.data.income?.revenue?.[y] > 0 && v.data.income?.opInc?.[y] != null) ? (v.data.income.opInc[y] / v.data.income.revenue[y]) * 100 : null) : (compareMetricKey === "fcf" ? v.data.cashflow?.fcf?.[y] ?? null : v.data.income?.[compareMetricKey]?.[y] ?? null)), borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], tension: 0.25, borderWidth: 2, pointRadius: 2.5 })) }, options: buildChartOpts(valid[0].data.currency, false, false, isMargin) });
  const rows = [
    { label: "Latest Year", fn: d => d.years[d.years.length - 1] }, { label: "Currency", fn: d => d.currency },
    { label: "Revenue", fn: d => formatMoney(d.income?.revenue?.[d.years[d.years.length - 1]], d.currency) }, { label: "Net Income", fn: d => formatMoney(d.income?.netInc?.[d.years[d.years.length - 1]], d.currency) },
    { label: "Free Cash Flow", fn: d => formatMoney(d.cashflow?.fcf?.[d.years[d.years.length - 1]], d.currency) },
    { label: "Operating Margin", fn: d => { const y = d.years[d.years.length - 1], r = d.income?.revenue?.[y], o = d.income?.opInc?.[y]; return (r > 0 && o != null) ? ((o / r) * 100).toFixed(1) + "%" : "—"; } },
    { label: "ROE", fn: d => { const y = d.years[d.years.length - 1], e = d.balance?.equity?.[y], n = d.income?.netInc?.[y]; return (e > 0 && n != null) ? ((n / e) * 100).toFixed(1) + "%" : "—"; } },
    { label: "Debt / Equity", fn: d => { const y = d.years[d.years.length - 1], e = d.balance?.equity?.[y], db = d.balance?.debt?.[y]; return (e > 0 && db != null) ? (db / e).toFixed(2) + "x" : "—"; } },
    { label: "5Y Rev CAGR", fn: d => { const c = calcCagr(d.income?.revenue, d.years, 5); return c != null ? (c >= 0 ? "+" : "") + c.toFixed(1) + "%" : "—"; } }
  ];
  tblWrap.innerHTML = `<table><thead><tr><th>Metric</th>${valid.map(v => `<th>${esc(v.stock.ticker)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td>${valid.map(v => `<td class="num">${esc(r.fn(v.data))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

/* SECTION 10: RESEARCH NOTES */
function renderSectionNotes(stage) {
  const key = stockStorageKey(currentStock), saved = safeGet(`finlens_notes_v1_${key}`, { thesis: "", bull: "", bear: "", entries: [] });
  stage.innerHTML = `<div class="card"><div class="section-head"><h3 class="section-label">Investment Thesis (${esc(currentStock.ticker)})</h3><button id="exportNotesBtn" class="secondary-btn">📋 Copy Markdown</button></div><div class="field"><label>Core Thesis</label><textarea id="noteThesis" rows="3" placeholder="Why own or watch this business?">${esc(saved.thesis || "")}</textarea></div><div class="form-grid" style="margin-top:10px;"><div class="field"><label>Bull Case</label><textarea id="noteBull" rows="3">${esc(saved.bull || "")}</textarea></div><div class="field"><label>Bear Case</label><textarea id="noteBear" rows="3">${esc(saved.bear || "")}</textarea></div></div><div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;"><span id="notesSavedMsg" style="font-size:12px;color:var(--accent);"></span><button id="saveThesisBtn" class="primary-btn">Save Thesis</button></div></div><div class="card"><div class="section-head"><h3 class="section-label">Research Journal</h3></div><div class="field"><label>New Entry</label><textarea id="newEntryText" rows="2"></textarea></div><div style="margin-top:8px;text-align:right;"><button id="addEntryBtn" class="primary-btn">+ Add Entry</button></div><div id="journalEntriesBox" style="margin-top:12px;"></div></div>`;
  document.getElementById("saveThesisBtn").onclick = () => { saved.thesis = document.getElementById("noteThesis").value; saved.bull = document.getElementById("noteBull").value; saved.bear = document.getElementById("noteBear").value; safeSet(`finlens_notes_v1_${key}`, saved); document.getElementById("notesSavedMsg").textContent = "Saved!"; };
  document.getElementById("addEntryBtn").onclick = () => { const txt = document.getElementById("newEntryText").value.trim(); if (!txt) return; saved.entries.unshift({ date: new Date().toISOString().slice(0, 10), text: txt }); safeSet(`finlens_notes_v1_${key}`, saved); renderSectionNotes(stage); };
  document.getElementById("exportNotesBtn").onclick = async () => { const md = `# ${currentStock.name} (${currentStock.symbol})\n\n## Thesis\n${saved.thesis}\n\n## Bull Case\n${saved.bull}\n\n## Bear Case\n${saved.bear}\n\n## Journal\n${saved.entries.map(e => `- **${e.date}**: ${e.text}`).join("\n")}`; try { await navigator.clipboard.writeText(md); document.getElementById("notesSavedMsg").textContent = "Copied!"; } catch (e) {} };
  const box = document.getElementById("journalEntriesBox");
  if (!saved.entries.length) box.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">No journal entries yet.</div>`;
  else {
    saved.entries.forEach((en, idx) => { const item = document.createElement("div"); item.className = "flag-item"; item.style.alignItems = "flex-start"; item.innerHTML = `<div><div style="font-size:11px;color:#93c5fd;font-weight:700;">${esc(en.date)}</div><div style="margin-top:3px;white-space:pre-wrap;">${esc(en.text)}</div></div><button class="icon-btn" data-del-entry="${idx}">✕</button>`; box.appendChild(item); });
    box.querySelectorAll("[data-del-entry]").forEach(b => { b.onclick = () => { saved.entries.splice(parseInt(b.dataset.delEntry, 10), 1); safeSet(`finlens_notes_v1_${key}`, saved); renderSectionNotes(stage); }; });
  }
}

/* INITIALIZATION */
renderHomeScreen();
loadUsDirectory();
