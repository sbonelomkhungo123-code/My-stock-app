let invIndexCache = null;
const invDetailCache = new Map();
let activeInvTab = "browse"; // "browse" | "compare" | "profile"
let activeInvestorId = null;
let activeInvQuarterIdx = -1;
let activeInvFilter = "all"; // "all"|"new"|"increased"|"reduced"|"exited"|"unchanged"
let activeInvChartMode = "value"; // "value"|"conc"|"stock"
let selectedInvHolding = null; // { cusip, putCall, label }
let compareInvestorIds = ["berkshire", "pershing", "himalaya"];
let invSearchQuery = "";

function getInvWatchlist() { return safeGet("finlens_inv_watch_v1", ["berkshire", "himalaya", "pershing"]); }
function setInvWatchlist(arr) { safeSet("finlens_inv_watch_v1", arr); }
function getInvSeenMap() { return safeGet("finlens_inv_seen_v1", {}); }
function markInvSeen(id, fdate) { const m = getInvSeenMap(); m[id] = fdate; safeSet("finlens_inv_seen_v1", m); }

async function loadInvestorsIndex() {
  if (invIndexCache) return invIndexCache;
  try {
    const r = await fetch(`./data/investors_index.json?t=${Date.now()}`);
    if (!r.ok) return [];
    invIndexCache = await r.json();
    return invIndexCache;
  } catch { return []; }
}

async function loadInvestorDetail(id) {
  if (invDetailCache.has(id)) return invDetailCache.get(id);
  try {
    const r = await fetch(`./data/investors/${encodeURIComponent(id)}.json?t=${Date.now()}`);
    if (!r.ok) return null;
    const j = await r.json();
    invDetailCache.set(id, j);
    return j;
  } catch { return null; }
}

function openStockFrom13F(ticker, issuer) {
  if (!ticker) return;
  const tvTick = ticker.replace("-", ".");
  const known = findStock(`NASDAQ:${tvTick}`) || findStock(`NYSE:${tvTick}`) || usDirectory.find(u => u.ticker === ticker);
  openCompanyDashboard(known || { symbol: `NASDAQ:${tvTick}`, ticker, exchange: "NASDAQ", market: "US", name: issuer || ticker }, "hub");
}

function fmtShareChange(h) {
  if (h.status === "new") return `<span class="pos">NEW (+${formatShares(h.shares)})</span>`;
  if (h.status === "exited") return `<span class="neg">EXITED (-${formatShares(h.prevShares)})</span>`;
  if (h.sharesDiff == null || h.sharesDiff === 0) return `<span style="color:var(--muted);">Unchanged</span>`;
  const sign = h.sharesDiff > 0 ? "+" : "-";
  const cls = h.sharesDiff > 0 ? "pos" : "neg";
  const pct = h.sharesPct != null ? ` (${h.sharesPct > 0 ? "+" : ""}${h.sharesPct.toFixed(1)}%)` : "";
  return `<span class="${cls}">${sign}${formatShares(Math.abs(h.sharesDiff))}${pct}</span>`;
}

async function renderInvestorsView() {
  const box = document.getElementById("investorsContent");
  if (!box) return;
  box.innerHTML = `<div class="loading-msg">Loading SEC Form 13F investor database...</div>`;
  const list = await loadInvestorsIndex();
  if (!list.length) {
    box.innerHTML = `<div class="card"><div class="loading-msg">No 13F investor portfolios cached yet. Run <strong>Actions → Update Financial Statements</strong> with <code>only_13f = 1</code> to populate <code>data/investors/</code>.</div></div>`;
    return;
  }

  if (activeInvTab === "profile" && activeInvestorId) {
    await renderInvestorProfile(box, activeInvestorId);
    return;
  }

  const watch = getInvWatchlist(), seen = getInvSeenMap();
  const alerts = list.filter(inv => watch.includes(inv.id) && seen[inv.id] && seen[inv.id] !== inv.filingDate);

  box.innerHTML = `
    <div class="controls-row">
      <div class="mini-pills">
        <button class="mini-pill ${activeInvTab === "browse" ? "active" : ""}" id="invTabBrowse">🏛️ Investors (${list.length})</button>
        <button class="mini-pill ${activeInvTab === "compare" ? "active" : ""}" id="invTabCompare">⚖️ Compare &amp; Common Holdings</button>
      </div>
    </div>
    ${alerts.length ? `<div class="info-banner">🔔 <strong>New 13F Filings:</strong> ${alerts.map(a => `${esc(a.manager)} (${esc(a.latestQuarter)}, filed ${esc(a.filingDate)})`).join(" • ")}</div>` : ""}
    <div id="invTabStage"></div>`;

  document.getElementById("invTabBrowse").onclick = () => { activeInvTab = "browse"; renderInvestorsView(); };
  document.getElementById("invTabCompare").onclick = () => { activeInvTab = "compare"; renderInvestorsView(); };

  const stage = document.getElementById("invTabStage");
  if (activeInvTab === "browse") renderInvestorsBrowse(stage, list);
  else await renderInvestorsCompare(stage, list);
}

function renderInvestorsBrowse(stage, list) {
  const watch = getInvWatchlist(), seen = getInvSeenMap();
  stage.innerHTML = `
    <div class="search-input-box" style="margin-bottom:12px;">
      <span>🔍</span>
      <input id="invSearchInput" type="text" placeholder="Search manager, fund, CIK, or top ticker (e.g. Buffett, Pabrai, AAPL)..." value="${esc(invSearchQuery)}" />
      <button id="invClearBtn" class="clear-btn" style="display:${invSearchQuery ? "block" : "none"};">✕</button>
    </div>
    <div class="info-banner">SEC Form 13F is delayed up to 45 days after quarter-end and covers long US-listed equities/ADRs/options only (excludes cash, shorts, bonds &amp; non-US ordinary shares).</div>
    <div id="invCardsList"></div>`;

  const inp = document.getElementById("invSearchInput"), clr = document.getElementById("invClearBtn"), cards = document.getElementById("invCardsList");
  function paintList() {
    const q = inp.value.trim().toLowerCase();
    invSearchQuery = inp.value;
    clr.style.display = q ? "block" : "none";
    const filtered = list.filter(inv => !q || inv.name.toLowerCase().includes(q) || inv.manager.toLowerCase().includes(q) || inv.cik.includes(q) || (inv.topHoldings || []).some(t => t.toLowerCase().includes(q)));
    filtered.sort((a, b) => (watch.includes(b.id) ? 1 : 0) - (watch.includes(a.id) ? 1 : 0) || b.totalValue - a.totalValue);

    if (!filtered.length) { cards.innerHTML = `<div class="card"><div class="loading-msg">No matching investors found.</div></div>`; return; }
    const wrap = document.createElement("div"); wrap.className = "company-list";
    filtered.forEach(inv => {
      const isFav = watch.includes(inv.id), isNewAlert = isFav && seen[inv.id] && seen[inv.id] !== inv.filingDate;
      const row = document.createElement("div"); row.className = "company-row";
      row.innerHTML = `
        <div class="company-row-main">
          <div class="company-row-title">
            <span>${isFav ? "★ " : ""}${esc(inv.manager)}</span>
            ${isNewAlert ? `<span class="tag-ready">New Filing</span>` : ""}
          </div>
          <div class="company-row-sub">${esc(inv.name)} • ${esc(inv.latestQuarter)} (Filed ${esc(inv.filingDate)})</div>
          <div class="company-row-sub num">Top: ${(inv.topHoldings || []).map(esc).join(", ")}</div>
        </div>
        <div class="company-row-actions">
          <div style="text-align:right;">
            <div class="num" style="font-weight:700;font-size:13.5px;">${formatMoney(inv.totalValue, "USD")}</div>
            <div style="font-size:11px;color:var(--muted);">${inv.positionsCount} pos · Top5 ${inv.top5Pct}%</div>
          </div>
          <button class="icon-btn" title="Follow">${isFav ? "★" : "☆"}</button>
        </div>`;
      row.onclick = e => {
        if (e.target.closest(".icon-btn")) return;
        activeInvestorId = inv.id; activeInvQuarterIdx = -1; activeInvFilter = "all"; selectedInvHolding = null; activeInvTab = "profile";
        renderInvestorsView();
      };
      row.querySelector(".icon-btn").onclick = e => {
        e.stopPropagation();
        const cur = getInvWatchlist(), idx = cur.indexOf(inv.id);
        if (idx >= 0) cur.splice(idx, 1); else { cur.unshift(inv.id); markInvSeen(inv.id, inv.filingDate); }
        setInvWatchlist(cur); renderInvestorsBrowse(stage, list);
      };
      wrap.appendChild(row);
    });
    cards.innerHTML = ""; cards.appendChild(wrap);
  }
  inp.oninput = paintList;
  clr.onclick = () => { inp.value = ""; paintList(); inp.focus(); };
  paintList();
}

async function renderInvestorProfile(box, id) {
  box.innerHTML = `<div class="loading-msg">Loading 13F portfolio history...</div>`;
  const inv = await loadInvestorDetail(id);
  if (!inv || !inv.quarters || !inv.quarters.length) {
    box.innerHTML = `<div class="card"><button class="nav-back-btn" id="invBackBtn">← All Investors</button><div class="loading-msg">Could not load investor file.</div></div>`;
    document.getElementById("invBackBtn").onclick = () => { activeInvTab = "browse"; renderInvestorsView(); };
    return;
  }

  const quarters = inv.quarters;
  if (activeInvQuarterIdx < 0 || activeInvQuarterIdx >= quarters.length) activeInvQuarterIdx = quarters.length - 1;
  const q = quarters[activeInvQuarterIdx];
  markInvSeen(inv.id, quarters[quarters.length - 1].filingDate);

  const watch = getInvWatchlist(), isFav = watch.includes(inv.id);
  const allRows = [...q.holdings, ...(q.exited || [])];
  const counts = {
    all: q.holdings.length,
    new: q.holdings.filter(h => h.status === "new").length,
    increased: q.holdings.filter(h => h.status === "increased").length,
    reduced: q.holdings.filter(h => h.status === "reduced").length,
    exited: (q.exited || []).length,
    unchanged: q.holdings.filter(h => h.status === "unchanged").length,
  };
  const filteredRows = activeInvFilter === "all" ? q.holdings : allRows.filter(h => h.status === activeInvFilter);

  box.innerHTML = `
    <div class="card">
      <div class="co-top-row">
        <div>
          <button class="nav-back-btn" id="invBackBtn" style="margin-bottom:8px;">← All Investors</button>
          <h2 class="co-title">${esc(inv.manager)}</h2>
          <div class="co-meta-row"><span>${esc(inv.name)}</span><span>•</span><span>${esc(inv.style)}</span><span>• CIK ${esc(q.cik)}</span></div>
        </div>
        <button class="star-btn ${isFav ? "saved" : ""}" id="invFollowBtn">${isFav ? "★ Following" : "☆ Follow"}</button>
      </div>
      <div class="info-banner" style="margin-top:12px;">
        <strong>SEC Form ${esc(q.form)}${q.isAmendment ? " (Amended)" : ""}</strong> • Quarter: <strong>${esc(q.quarter)}</strong> (Period End ${esc(q.reportDate)}) • Filed <strong>${esc(q.filingDate)}</strong>.<br>
        13F is delayed (up to 45 days) and excludes short positions, cash, bonds, and non-US ordinary shares.
      </div>
      <div class="controls-row">
        <div class="mini-pills">${quarters.map((qt, i) => `<button class="mini-pill ${i === activeInvQuarterIdx ? "active" : ""}" data-qidx="${i}">${esc(qt.quarter)}</button>`).join("")}</div>
        ${q.filingUrl ? `<a class="text-link-btn" href="${esc(q.filingUrl)}" target="_blank" rel="noopener">Open SEC 13F Filing ↗</a>` : ""}
      </div>
      <div class="stats-grid">
        <div class="stat-box"><span>13F Portfolio Value</span><strong class="num">${formatMoney(q.totalValue, "USD")}</strong></div>
        <div class="stat-box"><span>Positions</span><strong class="num">${q.positionsCount}</strong></div>
        <div class="stat-box"><span>Top 5 Concentration</span><strong class="num">${q.top5Pct}%</strong></div>
        <div class="stat-box"><span>Top 10 Concentration</span><strong class="num">${q.top10Pct}%</strong></div>
      </div>
      <div class="controls-row" style="margin-top:10px;">
        <div class="mini-pills">
          <button class="mini-pill ${activeInvChartMode === "value" ? "active" : ""}" data-icm="value">Portfolio Value ($)</button>
          <button class="mini-pill ${activeInvChartMode === "conc" ? "active" : ""}" data-icm="conc">Concentration %</button>
          ${selectedInvHolding ? `<button class="mini-pill ${activeInvChartMode === "stock" ? "active" : ""}" data-icm="stock">${esc(selectedInvHolding.label)} Shares</button>` : ""}
        </div>
      </div>
      <div class="chart-wrap"><canvas id="invChartCanvas"></canvas></div>
    </div>

    <div class="card">
      <div class="section-head"><h3 class="section-label">Holdings &amp; Share Changes (${esc(q.quarter)} vs Prior Q)</h3></div>
      <div class="controls-row">
        <div class="mini-pills">
          ${[["all", "All"], ["new", "New"], ["increased", "Increased"], ["reduced", "Reduced"], ["exited", "Exited"], ["unchanged", "Unchanged"]]
            .map(([k, l]) => `<button class="mini-pill ${activeInvFilter === k ? "active" : ""}" data-ifilt="${k}">${l} (${counts[k]})</button>`).join("")}
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Issuer / Ticker</th><th>Shares</th><th>Share Change (QoQ)</th><th>Value</th><th>Weight</th></tr></thead>
        <tbody>
          ${filteredRows.length ? filteredRows.map((h, i) => `
            <tr data-hidx="${i}" style="cursor:pointer;">
              <td>
                <strong>${esc(h.issuer)}</strong>
                <div style="font-size:11px;color:var(--muted);">
                  ${h.ticker ? `<button class="text-link-btn inv-tick-btn" data-tick="${esc(h.ticker)}" data-iss="${esc(h.issuer)}" style="padding:0;font-size:11.5px;">${esc(h.ticker)} ↗</button>` : esc(h.cusip)}
                  ${h.putCall ? ` • <span class="badge">${esc(h.putCall)}</span>` : ""}
                </div>
              </td>
              <td class="num">${h.shares ? formatShares(h.shares) : "0"}</td>
              <td class="num">${fmtShareChange(h)}</td>
              <td class="num">${h.value ? formatMoney(h.value, "USD") : "—"}</td>
              <td class="num">${h.weight ? h.weight.toFixed(2) + "%" : "0.00%"}</td>
            </tr>`).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted);">No positions in this category.</td></tr>`}
        </tbody>
      </table></div>
      <div style="font-size:11px;color:var(--muted);margin-top:8px;">Tap any row to chart its share-count history • Tap a blue ticker to open its FinLens stock analysis.</div>
    </div>`;

  document.getElementById("invBackBtn").onclick = () => { activeInvTab = "browse"; renderInvestorsView(); };
  document.getElementById("invFollowBtn").onclick = () => {
    const cur = getInvWatchlist(), idx = cur.indexOf(inv.id);
    if (idx >= 0) cur.splice(idx, 1); else { cur.unshift(inv.id); markInvSeen(inv.id, quarters[quarters.length - 1].filingDate); }
    setInvWatchlist(cur); renderInvestorProfile(box, id);
  };
  box.querySelectorAll("[data-qidx]").forEach(b => { b.onclick = () => { activeInvQuarterIdx = parseInt(b.dataset.qidx, 10); renderInvestorProfile(box, id); }; });
  box.querySelectorAll("[data-icm]").forEach(b => { b.onclick = () => { activeInvChartMode = b.dataset.icm; renderInvestorProfile(box, id); }; });
  box.querySelectorAll("[data-ifilt]").forEach(b => { b.onclick = () => { activeInvFilter = b.dataset.ifilt; renderInvestorProfile(box, id); }; });
  box.querySelectorAll(".inv-tick-btn").forEach(b => { b.onclick = e => { e.stopPropagation(); openStockFrom13F(b.dataset.tick, b.dataset.iss); }; });
  box.querySelectorAll("tr[data-hidx]").forEach(tr => {
    tr.onclick = () => {
      const h = filteredRows[parseInt(tr.dataset.hidx, 10)];
      if (!h) return;
      selectedInvHolding = { cusip: h.cusip, putCall: h.putCall || "", label: h.ticker || h.issuer.slice(0, 14) };
      activeInvChartMode = "stock";
      renderInvestorProfile(box, id);
    };
  });

  drawInvestorChart(quarters);
}

function drawInvestorChart(quarters) {
  const canvas = document.getElementById("invChartCanvas");
  if (!canvas) return;
  destroyChart("inv");
  const ctx = canvas.getContext("2d"), labels = quarters.map(q => q.quarter);
  if (activeInvChartMode === "conc") {
    activeCharts.inv = new Chart(ctx, {
      type: "line",
      data: { labels, datasets: [
        { label: "Top 5 Weight %", data: quarters.map(q => q.top5Pct), borderColor: "#10b981", backgroundColor: "#10b981", tension: 0.25 },
        { label: "Top 10 Weight %", data: quarters.map(q => q.top10Pct), borderColor: "#3b82f6", backgroundColor: "#3b82f6", tension: 0.25 }
      ] },
      options: buildChartOpts("USD", false, false, true)
    });
  } else if (activeInvChartMode === "stock" && selectedInvHolding) {
    const shData = quarters.map(q => {
      const hit = q.holdings.find(h => h.cusip === selectedInvHolding.cusip && (h.putCall || "") === selectedInvHolding.putCall);
      return hit ? hit.shares : 0;
    });
    activeCharts.inv = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets: [{ label: `${selectedInvHolding.label} Shares Held`, data: shData, backgroundColor: "rgba(59, 130, 246, 0.82)", borderRadius: 5 }] },
      options: buildChartOpts("USD", false, false, false, true)
    });
  } else {
    activeCharts.inv = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets: [{ label: "Reported 13F Value", data: quarters.map(q => q.totalValue), backgroundColor: "rgba(16, 185, 129, 0.82)", borderRadius: 5 }] },
      options: buildChartOpts("USD", false, false)
    });
  }
}

async function renderInvestorsCompare(stage, list) {
  stage.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">Select Investors to Compare (2–4)</h3></div>
      <div class="chips-wrap" id="cmpInvPills" style="margin-top:0;"></div>
    </div>
    <div id="cmpInvBody" style="margin-top:12px;"></div>`;

  const pills = document.getElementById("cmpInvPills");
  list.forEach(inv => {
    const active = compareInvestorIds.includes(inv.id);
    const b = document.createElement("button");
    b.className = "chip";
    if (active) { b.style.background = "var(--accent-soft)"; b.style.borderColor = "var(--accent)"; b.style.color = "#6ee7b7"; }
    b.textContent = `${active ? "✓ " : ""}${inv.manager.split("/")[0].trim()}`;
    b.onclick = () => {
      if (active && compareInvestorIds.length > 2) compareInvestorIds = compareInvestorIds.filter(x => x !== inv.id);
      else if (!active && compareInvestorIds.length < 4) compareInvestorIds.push(inv.id);
      renderInvestorsCompare(stage, list);
    };
    pills.appendChild(b);
  });

  const details = (await Promise.all(compareInvestorIds.map(loadInvestorDetail))).filter(Boolean);
  const body = document.getElementById("cmpInvBody");
  if (details.length < 2) { body.innerHTML = `<div class="card"><div class="loading-msg">Select at least 2 investors above.</div></div>`; return; }

  const latestByInv = details.map(d => ({ inv: d, q: d.quarters[d.quarters.length - 1] }));
  const byStock = new Map();
  latestByInv.forEach(({ inv, q }) => {
    q.holdings.forEach(h => {
      const k = h.ticker || h.cusip;
      if (!byStock.has(k)) byStock.set(k, { key: k, ticker: h.ticker, issuer: h.issuer, holders: [] });
      byStock.get(k).holders.push({ id: inv.id, mgr: inv.manager.split(" ")[0], weight: h.weight, status: h.status });
    });
  });

  const common = [...byStock.values()].filter(x => x.holders.length >= 2).sort((a, b) => b.holders.length - a.holders.length || b.holders.reduce((s, x) => s + x.weight, 0) - a.holders.reduce((s, x) => s + x.weight, 0));
  const multiNew = common.filter(x => x.holders.filter(h => h.status === "new").length >= 2);
  const multiBuy = common.filter(x => x.holders.filter(h => h.status === "new" || h.status === "increased").length >= 2);
  const multiTrim = common.filter(x => x.holders.filter(h => h.status === "reduced").length >= 2);

  body.innerHTML = `
    <div class="info-banner">The number of institutional investors holding a stock is <strong>not</strong> proof of investment quality or attractive valuation.</div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Portfolio Concentration &amp; Scale</h3></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Investor</th><th>Quarter</th><th>13F Value</th><th>Positions</th><th>Top 5 %</th><th>Top 10 %</th></tr></thead>
        <tbody>${latestByInv.map(({ inv, q }) => `<tr><td>${esc(inv.manager)}</td><td>${esc(q.quarter)}</td><td class="num">${formatMoney(q.totalValue, "USD")}</td><td class="num">${q.positionsCount}</td><td class="num">${q.top5Pct}%</td><td class="num">${q.top10Pct}%</td></tr>`).join("")}</tbody>
      </table></div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Overlapping Activity</h3></div>
      <div class="flag-item"><span>Newly Purchased by 2+</span><strong>${multiNew.length ? multiNew.map(x => esc(x.key)).join(", ") : "None"}</strong></div>
      <div class="flag-item"><span>Increased / Bought by 2+</span><strong class="pos">${multiBuy.length ? multiBuy.slice(0, 8).map(x => esc(x.key)).join(", ") : "None"}</strong></div>
      <div class="flag-item"><span>Reduced by 2+</span><strong class="neg">${multiTrim.length ? multiTrim.slice(0, 8).map(x => esc(x.key)).join(", ") : "None"}</strong></div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Common Holdings (${common.length})</h3></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Stock</th><th>Count</th>${latestByInv.map(({ inv }) => `<th>${esc(inv.manager.split(" ")[0])}</th>`).join("")}</tr></thead>
        <tbody>${common.length ? common.slice(0, 25).map(st => `<tr>
          <td>${st.ticker ? `<button class="text-link-btn cmp-tick-btn" data-tick="${esc(st.ticker)}" data-iss="${esc(st.issuer)}" style="padding:0;">${esc(st.ticker)} ↗</button>` : esc(st.issuer.slice(0, 16))}</td>
          <td class="num">${st.holders.length}/${details.length}</td>
          ${latestByInv.map(({ inv }) => {
            const h = st.holders.find(x => x.id === inv.id);
            if (!h) return `<td style="color:var(--muted);">—</td>`;
            const tag = h.status === "new" ? "NEW" : (h.status === "increased" ? "+" : (h.status === "reduced" ? "−" : ""));
            return `<td class="num">${h.weight.toFixed(1)}% ${tag ? `<span class="${h.status === "reduced" ? "neg" : "pos"}">${tag}</span>` : ""}</td>`;
          }).join("")}
        </tr>`).join("") : `<tr><td colspan="${2 + details.length}" style="text-align:center;color:var(--muted);">No overlapping holdings among selected investors.</td></tr>`}</tbody>
      </table></div>
    </div>`;

  body.querySelectorAll(".cmp-tick-btn").forEach(b => { b.onclick = () => openStockFrom13F(b.dataset.tick, b.dataset.iss); });
}
