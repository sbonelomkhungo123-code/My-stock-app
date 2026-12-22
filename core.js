/* ========================================================================
   4. HAMBURGER DRAWER, NAVIGATION & SETTINGS
   ======================================================================== */
function openDrawer() { renderDrawerNav(); document.getElementById("navDrawer").classList.add("open"); document.getElementById("drawerBackdrop").classList.add("open"); }
function closeDrawer() { document.getElementById("navDrawer").classList.remove("open"); document.getElementById("drawerBackdrop").classList.remove("open"); }
document.getElementById("menuBtn").addEventListener("click", openDrawer);
document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer);

function renderDrawerNav() {
  const box = document.getElementById("drawerNavContent");
  const mainItems = [
    { ico: "🏠", label: "Dashboard (Home)", active: currentView === "home", fn: () => setView("home") },
    { ico: "🔍", label: "Search US Stocks", active: false, fn: () => openSearchModal() },
    { ico: "📊", label: `Stock Research (${currentStock.ticker})`, active: currentView === "company" && activeSection === "hub", fn: () => openCompanyDashboard(currentStock, "hub") },
    { ico: "🏛️", label: "Investor Intelligence (13F)", active: currentView === "investors", fn: () => setView("investors") },
    { ico: "⭐", label: "Watchlist", active: currentView === "watchlist", fn: () => setView("watchlist") },
    { ico: "⚙️", label: "Settings", active: currentView === "settings", fn: () => setView("settings") }
  ];
  box.innerHTML = `<div class="drawer-group-title">Main Menu</div>`;
  mainItems.forEach(it => {
    const b = document.createElement("button"); b.className = `drawer-item ${it.active ? "active" : ""}`;
    b.innerHTML = `<span class="dico">${it.ico}</span><span>${esc(it.label)}</span>`;
    b.onclick = () => { closeDrawer(); it.fn(); };
    box.appendChild(b);
  });
  const grp = document.createElement("div"); grp.className = "drawer-group-title"; grp.textContent = `${currentStock.ticker} Analysis`;
  box.appendChild(grp);
  COMPANY_SECTIONS.forEach(sec => {
    const b = document.createElement("button"); b.className = `drawer-item ${currentView === "company" && activeSection === sec.id ? "active" : ""}`;
    b.innerHTML = `<span class="dico">${sec.icon}</span><span>${esc(sec.title)}</span>`;
    b.onclick = () => { closeDrawer(); openCompanyDashboard(currentStock, sec.id); };
    box.appendChild(b);
  });
}

function setView(view, opts = {}) {
  if (view !== currentView && currentView !== "company") prevView = currentView;
  currentView = view;
  ["home", "watchlist", "company", "settings", "investors"].forEach(v => { const el = document.getElementById(`view-${v}`); if (el) el.classList.toggle("hidden", view !== v); });
  document.querySelectorAll(".bnav-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.nav === view));
  updateTopBar();
  if (view === "home") renderHomeScreen();
  if (view === "watchlist") renderWatchlistView();
  if (view === "settings") renderSettingsView();
  if (view === "investors" && typeof renderInvestorsView === "function") renderInvestorsView();
  if (view === "company" && !opts.skipCompanyRender) openCompanyDashboard(currentStock, opts.section || activeSection);
  window.scrollTo({ top: 0, behavior: "instant" });
}

function updateTopBar() {
  const backBtn = document.getElementById("topBackBtn"), brandBtn = document.getElementById("brandHomeBtn"), ctxLabel = document.getElementById("topContextLabel");
  if (currentView === "home") {
    backBtn.classList.add("hidden"); brandBtn.classList.remove("hidden"); ctxLabel.classList.add("hidden");
  } else if (currentView === "watchlist" || currentView === "settings" || currentView === "investors") {
    backBtn.classList.remove("hidden"); backBtn.textContent = "← Home"; brandBtn.classList.add("hidden");
    ctxLabel.classList.remove("hidden");
    ctxLabel.textContent = currentView === "watchlist" ? "Watchlist" : (currentView === "investors" ? "Investor Intelligence" : "Settings");
  } else if (currentView === "company") {
    backBtn.classList.remove("hidden"); brandBtn.classList.add("hidden"); ctxLabel.classList.remove("hidden");
    if (activeSection === "hub") {
      backBtn.textContent = prevView === "watchlist" ? "← Watchlist" : (prevView === "investors" ? "← Investors" : "← Home");
      ctxLabel.textContent = `${currentStock.ticker} • ${currentStock.exchange}`;
    } else {
      const sec = COMPANY_SECTIONS.find(s => s.id === activeSection);
      backBtn.textContent = `← ${currentStock.ticker}`; ctxLabel.textContent = sec ? sec.title : currentStock.ticker;
    }
  }
}

function renderSettingsView() {
  const box = document.getElementById("settingsContent");
  const curUrl = typeof getAiEndpoint === "function" ? getAiEndpoint() : "https://my-stock-app-liard.vercel.app/api/API/ai";
  box.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">AI Research &amp; Live Quote Backend</h3></div>
      <div class="field"><label>Vercel API Endpoint URL</label><input id="setAiUrlInput" type="url" value="${esc(curUrl)}" /></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
        <button id="setSaveUrlBtn" class="primary-btn">Save URL</button><button id="setTestUrlBtn" class="secondary-btn">Test Connection</button>
        <span id="setUrlStatus" style="font-size:12px;color:var(--muted);"></span>
      </div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">US Data Universe &amp; Local Cache</h3></div>
      <div class="stats-grid">
        <div class="stat-box"><span>US Directory</span><strong class="num">${usDirectory.length ? usDirectory.length.toLocaleString() : FALLBACK_US.length}</strong></div>
        <div class="stat-box"><span>Market Coverage</span><strong>USA (SEC)</strong></div>
        <div class="stat-box"><span>Watchlist</span><strong class="num">${watchlist.length}</strong></div>
        <div class="stat-box"><span>Recently Viewed</span><strong class="num">${recentStocks.length}</strong></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button id="clearAiCacheBtn" class="secondary-btn">Clear Cached AI Reports</button><button id="clearRecSetBtn" class="secondary-btn">Clear Recent Stocks</button>
      </div>
      <div id="setCacheMsg" style="font-size:12px;color:var(--accent);margin-top:8px;"></div>
    </div>`;
  document.getElementById("setSaveUrlBtn").onclick = () => { safeSet("finlens_ai_url_v1", document.getElementById("setAiUrlInput").value.trim() || "https://my-stock-app-liard.vercel.app/api/API/ai"); document.getElementById("setUrlStatus").textContent = "Saved!"; };
  document.getElementById("setTestUrlBtn").onclick = async () => {
    const st = document.getElementById("setUrlStatus"); st.textContent = "Testing...";
    try { const r = await fetch(`${document.getElementById("setAiUrlInput").value.trim()}?action=health`); const j = await r.json(); st.textContent = j.ok && j.geminiConfigured ? `Connected ✓ (${j.model})` : "Connected, key missing!"; } catch (e) { st.textContent = "Failed: " + e.message; }
  };
  document.getElementById("clearAiCacheBtn").onclick = () => { try { Object.keys(localStorage).filter(k => k.startsWith("finlens_ai_")).forEach(k => localStorage.removeItem(k)); } catch (e) {} document.getElementById("setCacheMsg").textContent = "Cached AI reports cleared."; };
  document.getElementById("clearRecSetBtn").onclick = () => { recentStocks = []; safeSet("stock_recent_v1", []); document.getElementById("setCacheMsg").textContent = "Recent stocks cleared."; };
}

document.getElementById("topBackBtn").addEventListener("click", () => {
  if (currentView === "company" && activeSection !== "hub") openCompanySection("hub");
  else if (currentView === "company") setView(prevView === "watchlist" ? "watchlist" : (prevView === "investors" ? "investors" : "home"));
  else setView("home");
});
document.getElementById("brandHomeBtn").addEventListener("click", () => setView("home"));
document.getElementById("openWatchlistBtn").addEventListener("click", () => setView("watchlist"));
document.getElementById("openWatchlistBtn2").addEventListener("click", () => setView("watchlist"));
document.getElementById("backToHubBtn").addEventListener("click", () => openCompanySection("hub"));
document.querySelectorAll(".bnav-btn").forEach(btn => {
  btn.addEventListener("click", () => { const t = btn.dataset.nav; if (t === "search") openSearchModal(); else if (t === "company") openCompanyDashboard(currentStock, "hub"); else setView(t); });
});

/* ========================================================================
   5. SEARCH ENGINE (US EQUITIES ONLY)
   ======================================================================== */
function searchCompanies(query) {
  const q = (query || "").trim().toUpperCase(), pool = usDirectory.length > 0 ? usDirectory : FALLBACK_US;
  let matches;
  if (!q) matches = pool.filter(s => s.hasData).slice(0, 18);
  else {
    const exact = [], starts = [], includes = [];
    for (const s of pool) {
      const t = (s.ticker || "").toUpperCase(), n = (s.name || "").toUpperCase();
      if (t === q || t.replace("-", ".") === q) exact.push(s);
      else if (t.startsWith(q)) starts.push(s);
      else if (n.includes(q) || t.includes(q)) includes.push(s);
      if (exact.length + starts.length + includes.length >= 40) break;
    }
    matches = [...exact, ...starts, ...includes].slice(0, 20);
  }
  const extras = [];
  if (q.length >= 1) {
    const cleanTicker = q.replace(/^(NASDAQ:|NYSE:|AMEX:)/i, "").replace(/[^A-Z0-9.-]/g, "");
    if (cleanTicker && matches.length < 5) {
      ["NASDAQ", "NYSE", "AMEX"].forEach(ex => {
        const sym = `${ex}:${cleanTicker}`;
        if (!matches.some(m => m.symbol === sym)) extras.push({ symbol: sym, ticker: cleanTicker, exchange: ex, market: "US", name: cleanTicker, isLookup: true });
      });
    }
  }
  return { matches, extras };
}

function renderSearchDropdown(dropdownEl, inputEl, clearEl, _filter, onSelect) {
  const q = inputEl.value; clearEl.style.display = q.trim() ? "block" : "none";
  const { matches, extras } = searchCompanies(q);
  dropdownEl.innerHTML = "";
  [...matches, ...extras].forEach(s => {
    const item = document.createElement("div"); item.className = "result-item";
    item.innerHTML = `<div class="res-left"><span class="res-ticker">${esc(s.isLookup ? `Lookup "${s.ticker}"` : s.ticker)} ${s.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</span><span class="res-name">${esc(s.isLookup ? `Open from ${s.exchange}` : s.name)}</span></div><span class="res-exch us">${esc(s.exchange)}</span>`;
    item.onclick = () => { dropdownEl.classList.remove("open"); inputEl.value = ""; clearEl.style.display = "none"; onSelect(s.isLookup ? { symbol: s.symbol, ticker: s.ticker, exchange: s.exchange, market: "US", name: s.ticker } : s); };
    dropdownEl.appendChild(item);
  });
  dropdownEl.classList.toggle("open", dropdownEl.children.length > 0);
}

function wireSearchInstance(inputId, clearId, dropdownId, wrapId, onSelect) {
  const input = document.getElementById(inputId), clear = document.getElementById(clearId), dropdown = document.getElementById(dropdownId), wrap = document.getElementById(wrapId);
  const refresh = () => renderSearchDropdown(dropdown, input, clear, "US", onSelect);
  input.addEventListener("focus", refresh); input.addEventListener("input", refresh);
  clear.addEventListener("click", () => { input.value = ""; refresh(); input.focus(); });
  document.addEventListener("click", e => { if (!wrap.contains(e.target)) dropdown.classList.remove("open"); });
}
wireSearchInstance("homeSearchInput", "homeClearBtn", "homeDropdown", "homeSearchWrap", s => openCompanyDashboard(s, "hub"));
wireSearchInstance("modalSearchInput", "modalClearBtn", "modalDropdown", "modalSearchWrap", s => { closeSearchModal(); openCompanyDashboard(s, "hub"); });

function openSearchModal() {
  document.getElementById("searchModal").classList.add("open");
  const inp = document.getElementById("modalSearchInput"); inp.focus();
  renderSearchDropdown(document.getElementById("modalDropdown"), inp, document.getElementById("modalClearBtn"), "US", s => { closeSearchModal(); openCompanyDashboard(s, "hub"); });
}
function closeSearchModal() { document.getElementById("searchModal").classList.remove("open"); }
document.getElementById("topSearchBtn").addEventListener("click", openSearchModal);
document.getElementById("watchlistSearchBtn").addEventListener("click", openSearchModal);
document.getElementById("closeModalBtn").addEventListener("click", closeSearchModal);
document.getElementById("searchModal").addEventListener("click", e => { if (e.target.id === "searchModal") closeSearchModal(); });

/* ========================================================================
   6. HOME SCREEN & WATCHLIST RENDERERS
   ======================================================================== */
function recordRecentStock(stock) {
  stockMetaCache[stock.symbol] = stock; safeSet("stock_meta_v1", stockMetaCache);
  recentStocks = [stock, ...recentStocks.filter(r => r.symbol !== stock.symbol)].slice(0, 8);
  safeSet("stock_recent_v1", recentStocks);
}

function renderHomeScreen() {
  document.getElementById("watchlistSummaryText").textContent = watchlist.length ? `${watchlist.length} saved ${watchlist.length === 1 ? "company" : "companies"}` : "No saved companies yet";
  const chipsBox = document.getElementById("homeWatchlistChips"); chipsBox.innerHTML = "";
  watchlist.slice(0, 6).forEach(sym => {
    const s = findStock(sym) || { symbol: sym, ticker: sym.split(":")[1] || sym, exchange: sym.split(":")[0] || "NASDAQ", market: "US", name: sym };
    const btn = document.createElement("button"); btn.className = "chip"; btn.textContent = `🇺🇸 ${s.ticker}`;
    btn.onclick = () => openCompanyDashboard(s, "hub"); chipsBox.appendChild(btn);
  });
  const recBox = document.getElementById("homeRecentContainer"), clearBtn = document.getElementById("clearRecentBtn");
  clearBtn.classList.toggle("hidden", recentStocks.length === 0);
  if (!recentStocks.length) { recBox.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);font-size:13px;">Companies you view will appear here for quick access. Search above or select a watchlist stock to begin.</div>`; return; }
  const list = document.createElement("div"); list.className = "company-list";
  recentStocks.forEach(s => {
    const known = findStock(s.symbol) || s, row = document.createElement("div"); row.className = "company-row";
    row.innerHTML = `<div class="company-row-main"><div class="company-row-title"><span>${esc(known.name || known.ticker)}</span>${known.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</div><div class="company-row-sub num">${esc(known.ticker)} • ${esc(known.exchange)}</div></div><span class="res-exch us">${esc(known.exchange)}</span>`;
    row.onclick = () => openCompanyDashboard(known, "hub"); list.appendChild(row);
  });
  recBox.innerHTML = ""; recBox.appendChild(list);
}
document.getElementById("clearRecentBtn").addEventListener("click", () => { recentStocks = []; safeSet("stock_recent_v1", []); renderHomeScreen(); });

function renderWatchlistView() {
  const container = document.getElementById("watchlistListContainer");
  if (!watchlist.length) { container.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);font-size:13.5px;">Your watchlist is empty. Tap <strong>+ Add Company</strong> or star any stock from its dashboard.</div>`; return; }
  const list = document.createElement("div"); list.className = "company-list";
  watchlist.forEach(sym => {
    const s = findStock(sym) || { symbol: sym, ticker: sym.split(":")[1] || sym, exchange: sym.split(":")[0] || "NASDAQ", market: "US", name: sym.split(":")[1] || sym };
    const row = document.createElement("div"); row.className = "company-row";
    row.innerHTML = `<div class="company-row-main"><div class="company-row-title"><span>${esc(s.name || s.ticker)}</span>${s.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</div><div class="company-row-sub num">${esc(s.ticker)} • ${esc(s.exchange)}</div></div><div class="company-row-actions"><span class="res-exch us">${esc(s.exchange)}</span><button class="icon-btn" title="Remove">✕</button></div>`;
    row.onclick = e => { if (!e.target.closest(".icon-btn")) openCompanyDashboard(s, "hub"); };
    row.querySelector(".icon-btn").onclick = e => { e.stopPropagation(); watchlist = watchlist.filter(w => w !== sym); safeSet("stock_watchlist_v1", watchlist); renderWatchlistView(); updateStarButtons(); };
    list.appendChild(row);
  });
  container.innerHTML = ""; container.appendChild(list);
}

function updateStarButtons() {
  const saved = watchlist.includes(currentStock.symbol);
  ["coStarBtn", "subStarBtn"].forEach(id => { const btn = document.getElementById(id); if (btn) { btn.classList.toggle("saved", saved); btn.textContent = saved ? "★ Saved" : "☆ Save"; } });
}
function toggleWatchlistCurrent() {
  stockMetaCache[currentStock.symbol] = currentStock; safeSet("stock_meta_v1", stockMetaCache);
  const idx = watchlist.indexOf(currentStock.symbol);
  if (idx >= 0) watchlist.splice(idx, 1); else watchlist.unshift(currentStock.symbol);
  safeSet("stock_watchlist_v1", watchlist); updateStarButtons();
}
document.getElementById("coStarBtn").addEventListener("click", toggleWatchlistCurrent);
document.getElementById("subStarBtn").addEventListener("click", toggleWatchlistCurrent);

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
    const mcap = prof.marketCap ? formatMoney(prof.
