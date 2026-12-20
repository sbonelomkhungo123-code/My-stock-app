/* SECTION 8: EXPANDED VALUATION MULTIPLES + 10Y DCF */
function renderSectionValuation(stage, data) {
  if (!data || !data.years || !data.years.length) {
    stage.innerHTML = `<div class="card"><div class="loading-msg">Historical SEC filings are required for Valuation.</div></div>`;
    return;
  }
  const { yrs, inc, bal, cf } = _enrichedData(data);
  const lFcf = _latestPair(cf.fcf, yrs), lNi = _latestPair(inc.netInc, yrs), lRev = _latestPair(inc.revenue, yrs);
  const lOp = _latestPair(inc.opInc, yrs), lEb = _latestPair(inc.ebitda, yrs), lEq = _latestPair(bal.totalEquity, yrs);
  const lTb = _latestPair(bal.tangibleEquity, yrs), lCash = _latestPair(bal.cashAndStInv, yrs), lDebt = _latestPair(bal.debt, yrs);
  const lSh = _latestPair(inc.dilutedShares, yrs).val || _latestPair(inc.basicShares, yrs).val || ((lNi.val && _latestPair(inc.eps, yrs).val) ? Math.round(Math.abs(lNi.val / _latestPair(inc.eps, yrs).val)) : 0);

  const fcfCagr5 = calcCagr(cf.fcf, yrs, 5), revCagr5 = calcCagr(inc.revenue, yrs, 5);
  const refG = fcfCagr5 != null ? Math.min(25, Math.max(0, fcfCagr5)) : (revCagr5 != null ? Math.min(20, Math.max(0, revCagr5)) : 8);
  const key = stockStorageKey(currentStock);
  const savedPrice = safeGet(`finlens_price_v1_${key}`, null);
  const latestBaseFcf = lFcf.val ?? lNi.val ?? 0;
  const fcfLabel = lFcf.yr ? `Latest FCF (FY ${lFcf.yr})` : `Latest Net Inc (FY ${lNi.yr})`;

  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Valuation Multiples</h3><span class="badge">${esc(lRev.yr ? `FY ${lRev.yr} Fundamentals` : "SEC Filings")}</span></div>
      <div class="form-grid" style="margin-bottom:10px;">
        <div class="field"><label>Current Share Price (USD)</label><input id="valPriceInput" type="number" step="any" placeholder="Loading live price..." value="${savedPrice != null ? savedPrice : ""}" /></div>
        <div class="field"><label>Diluted Shares</label><input id="valSharesInput" type="number" step="any" value="${lSh || ""}" placeholder="Shares count" /></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <span id="valMcapBanner" style="font-size:12px;color:var(--muted);"></span>
        <button id="applyValInputsBtn" class="primary-btn">Update Multiples</button>
      </div>
      <div id="valMultiplesGrid" class="stats-grid"></div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Fundamentals Baseline</h3><span class="badge">5Y Rev / FCF CAGR: ${revCagr5 != null ? revCagr5.toFixed(1) + "%" : "—"} / ${fcfCagr5 != null ? fcfCagr5.toFixed(1) + "%" : "—"}</span></div>
      <div class="stats-grid">
        <div class="stat-box"><span>${esc(fcfLabel)}</span><strong class="num">${formatMoney(lFcf.val ?? lNi.val, data.currency)}</strong></div>
        <div class="stat-box"><span>Cash &amp; ST Inv.</span><strong class="num">${formatMoney(lCash.val ?? _latestPair(bal.cash, yrs).val, data.currency)}</strong></div>
        <div class="stat-box"><span>Total Debt</span><strong class="num">${formatMoney(lDebt.val, data.currency)}</strong></div>
        <div class="stat-box"><span>Tangible Book</span><strong class="num">${formatMoney(lTb.val, data.currency)}</strong></div>
      </div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">10-Year DCF Calculator</h3><span class="badge">USD</span></div>
      <div class="form-grid">
        <div class="field"><label>Base Annual FCF (USD)</label><input id="dcfBaseFcf" type="number" step="any" value="${Math.round(latestBaseFcf)}" /></div>
        <div class="field"><label>Diluted Shares</label><input id="dcfShares" type="number" step="any" value="${lSh || ""}" /></div>
        <div class="field"><label>Yr 1–5 Growth (%)</label><input id="dcfG1" type="number" step="0.5" value="${refG.toFixed(1)}" /></div>
        <div class="field"><label>Yr 6–10 Growth (%)</label><input id="dcfG2" type="number" step="0.5" value="${(refG * 0.6).toFixed(1)}" /></div>
        <div class="field"><label>Discount Rate / WACC (%)</label><input id="dcfWacc" type="number" step="0.5" value="10.0" /></div>
        <div class="field"><label>Terminal Growth (%)</label><input id="dcfTerm" type="number" step="0.25" value="2.5" /></div>
      </div>
      <div style="margin-top:12px;"><button id="runDcfBtn" class="primary-btn">Calculate Intrinsic Value</button></div>
      <div id="dcfResults" class="stats-grid" style="margin-top:14px;"></div>
    </div>`;

  function paintMultiples() {
    const pEl = document.getElementById("valPriceInput"), sEl = document.getElementById("valSharesInput");
    if (!pEl || !sEl) return;
    const p = parseFloat(pEl.value), sh = parseFloat(sEl.value);
    const mcap = (isFinite(p) && p > 0 && isFinite(sh) && sh > 0) ? p * sh : null;
    const cash = lCash.val ?? _latestPair(bal.cash, yrs).val ?? 0, debt = lDebt.val ?? 0;
    const ev = mcap != null ? (mcap + debt - cash) : null;
    document.getElementById("valMcapBanner").textContent = mcap ? `Market Cap: ${formatMoney(mcap, "USD")} • EV: ${formatMoney(ev, "USD")}` : "Enter Share Price & Shares above to compute multiples.";
    const dv = (a, b) => (a != null && b != null && b !== 0 && isFinite(a / b)) ? `${(a / b).toFixed(2)}x` : "—";
    const pct = (a, b) => (a != null && b != null && b > 0 && isFinite(a / b)) ? `${((a / b) * 100).toFixed(2)}%` : "—";
    const pe = (mcap != null && lNi.val > 0) ? mcap / lNi.val : null;
    const peg = (pe != null && revCagr5 > 0) ? (pe / revCagr5).toFixed(2) + "x" : "—";
    const cards = [
      ["P/E Ratio", pe != null ? pe.toFixed(2) + "x" : "—"], ["Price / Sales", dv(mcap, lRev.val)],
      ["Price / Book", (mcap != null && lEq.val > 0) ? dv(mcap, lEq.val) : "—"], ["Price / Tangible Book", (mcap != null && lTb.val > 0) ? dv(mcap, lTb.val) : "—"],
      ["Price / FCF", (mcap != null && lFcf.val > 0) ? dv(mcap, lFcf.val) : "—"], ["EV / EBITDA", (ev != null && lEb.val > 0) ? dv(ev, lEb.val) : "—"],
      ["EV / EBIT", (ev != null && lOp.val > 0) ? dv(ev, lOp.val) : "—"], ["EV / Sales", dv(ev, lRev.val)],
      ["EV / FCF", (ev != null && lFcf.val > 0) ? dv(ev, lFcf.val) : "—"], ["FCF Yield", pct(lFcf.val, mcap)],
      ["Earnings Yield", pct(lNi.val, mcap)], ["PEG (vs 5Y Rev)", peg],
      ["Book / Share", (lEq.val != null && sh > 0) ? formatMoney(lEq.val / sh, "USD", true) : "—"], ["Tangible Book / Sh", (lTb.val != null && sh > 0) ? formatMoney(lTb.val / sh, "USD", true) : "—"]
    ];
    document.getElementById("valMultiplesGrid").innerHTML = cards.map(([k, v]) => `<div class="stat-box"><span>${esc(k)}</span><strong class="num">${esc(v)}</strong></div>`).join("");
  }

  document.getElementById("applyValInputsBtn").onclick = () => {
    const p = parseFloat(document.getElementById("valPriceInput").value);
    safeSet(`finlens_price_v1_${key}`, isFinite(p) && p > 0 ? p : null);
    paintMultiples();
  };
  paintMultiples();

  if (savedPrice == null) {
    fetchLiveQuoteForStock(currentStock).then(q => {
      const pEl = document.getElementById("valPriceInput");
      if (q && q.price && pEl && !pEl.value) { pEl.value = q.price; paintMultiples(); }
    });
  }

  function calcDcf() {
    const fcf0 = parseFloat(document.getElementById("dcfBaseFcf").value) || 0, shares = parseFloat(document.getElementById("dcfShares").value) || 0;
    const g1 = (parseFloat(document.getElementById("dcfG1").value) || 0) / 100, g2 = (parseFloat(document.getElementById("dcfG2").value) || 0) / 100, wacc = (parseFloat(document.getElementById("dcfWacc").value) || 10) / 100, tg = (parseFloat(document.getElementById("dcfTerm").value) || 2.5) / 100;
    if (wacc <= tg) { document.getElementById("dcfResults").innerHTML = `<div class="stat-box" style="grid-column:1/-1;"><strong class="neg">Discount Rate must exceed Terminal Growth.</strong></div>`; return; }
    let pvSum = 0, cur = fcf0; for (let y = 1; y <= 10; y++) { cur *= (1 + (y <= 5 ? g1 : g2)); pvSum += cur / Math.pow(1 + wacc, y); }
    const cash = lCash.val ?? _latestPair(bal.cash, yrs).val ?? 0, debt = lDebt.val ?? 0;
    const ev = pvSum + ((cur * (1 + tg)) / (wacc - tg)) / Math.pow(1 + wacc, 10), eqVal = ev + cash - debt, ps = shares > 0 ? eqVal / shares : null;
    document.getElementById("dcfResults").innerHTML = `<div class="stat-box"><span>Enterprise Value</span><strong class="num">${formatMoney(ev, "USD")}</strong></div><div class="stat-box"><span>Intrinsic Equity</span><strong class="num pos">${formatMoney(eqVal, "USD")}</strong></div><div class="stat-box"><span>Intrinsic Price</span><strong class="num pos">${ps != null ? formatMoney(ps, "USD", true) : "Enter shares"}</strong></div><div class="stat-box"><span>20% Margin Safety</span><strong class="num">${ps != null ? formatMoney(ps * 0.8, "USD", true) : formatMoney(eqVal * 0.8, "USD")}</strong></div>`;
  }
  document.getElementById("runDcfBtn").onclick = calcDcf; calcDcf();
}

/* SECTION 9: COMPANY COMPARISON */
async function renderSectionComparison(stage, data) {
  stage.innerHTML = `<div class="card"><div class="section-head"><h3 class="section-label">Compare ${esc(currentStock.ticker)} Against US Peers</h3></div><div class="search-wrap" id="cmpSearchWrap"><div class="search-input-box"><span>🔍</span><input id="cmpSearchInput" type="text" placeholder="Add US peer (e.g. MSFT, GOOGL, NVDA)..." autocomplete="off" /><button id="cmpClearBtn" class="clear-btn">✕</button></div><div id="cmpDropdown" class="dropdown"></div></div><div class="chips-wrap" id="cmpPeerChips" style="margin-top:12px;"></div><div class="controls-row" style="margin-top:12px;"><div class="mini-pills">${[{ k: "revenue", l: "Revenue" }, { k: "netInc", l: "Net Income" }, { k: "fcf", l: "Free Cash Flow" }, { k: "opMargin", l: "Operating Margin %" }].map(m => `<button class="mini-pill ${compareMetricKey === m.k ? "active" : ""}" data-cmp-m="${m.k}">${m.l}</button>`).join("")}</div></div><div class="chart-wrap"><canvas id="cmpChartCanvas"></canvas></div><div class="table-wrap" id="cmpTableWrap" style="margin-top:12px;"></div></div>`;
  const inp = document.getElementById("cmpSearchInput"), clr = document.getElementById("cmpClearBtn"), dd = document.getElementById("cmpDropdown"), wrap = document.getElementById("cmpSearchWrap");
  const refreshCmp = () => renderSearchDropdown(dd, inp, clr, "US", peer => { if (peer.symbol !== currentStock.symbol && !comparePeers.some(p => p.symbol === peer.symbol) && comparePeers.length < 3) { comparePeers.push(peer); renderSectionComparison(stage, data); } });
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
  activeCharts.cmp = new Chart(document.getElementById("cmpChartCanvas").getContext("2d"), { type: "line", data: { labels: allYrs, datasets: valid.map((v, i) => ({ label: v.stock.ticker, data: allYrs.map(y => isMargin ? ((v.data.income?.revenue?.[y] > 0 && v.data.income?.opInc?.[y] != null) ? (v.data.income.opInc[y] / v.data.income.revenue[y]) * 100 : null) : (compareMetricKey === "fcf" ? v.data.cashflow?.fcf?.[y] ?? null : v.data.income?.[compareMetricKey]?.[y] ?? null)), borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], tension: 0.25, borderWidth: 2, pointRadius: 2.5 })) }, options: buildChartOpts("USD", false, false, isMargin) });
  const rows = [
    { label: "Latest Year", fn: d => d.years[d.years.length - 1] },
    { label: "Revenue", fn: d => formatMoney(d.income?.revenue?.[d.years[d.years.length - 1]], "USD") }, { label: "Net Income", fn: d => formatMoney(d.income?.netInc?.[d.years[d.years.length - 1]], "USD") },
    { label: "Free Cash Flow", fn: d => formatMoney(d.cashflow?.fcf?.[d.years[d.years.length - 1]], "USD") },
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
