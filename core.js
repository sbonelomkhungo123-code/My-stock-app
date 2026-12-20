/* ========================================================================
   1. STATIC UNIVERSES & CONFIGURATION
   ======================================================================== */
const JSE_STOCKS = [
  { symbol: "JSE:SBK", ticker: "SBK", exchange: "JSE", market: "JSE", name: "Standard Bank Group", hasData: true },
  { symbol: "JSE:NPN", ticker: "NPN", exchange: "JSE", market: "JSE", name: "Naspers Ltd", hasData: true },
  { symbol: "JSE:PRX", ticker: "PRX", exchange: "JSE", market: "JSE", name: "Prosus N.V.", hasData: true },
  { symbol: "JSE:FSR", ticker: "FSR", exchange: "JSE", market: "JSE", name: "FirstRand Ltd", hasData: true },
  { symbol: "JSE:CPI", ticker: "CPI", exchange: "JSE", market: "JSE", name: "Capitec Bank Holdings", hasData: true },
  { symbol: "JSE:ABG", ticker: "ABG", exchange: "JSE", market: "JSE", name: "Absa Group Ltd", hasData: true },
  { symbol: "JSE:NED", ticker: "NED", exchange: "JSE", market: "JSE", name: "Nedbank Group", hasData: true },
  { symbol: "JSE:SHP", ticker: "SHP", exchange: "JSE", market: "JSE", name: "Shoprite Holdings", hasData: true },
  { symbol: "JSE:MTN", ticker: "MTN", exchange: "JSE", market: "JSE", name: "MTN Group Ltd", hasData: true },
  { symbol: "JSE:VOD", ticker: "VOD", exchange: "JSE", market: "JSE", name: "Vodacom Group", hasData: true },
  { symbol: "JSE:SOL", ticker: "SOL", exchange: "JSE", market: "JSE", name: "Sasol Ltd", hasData: true },
  { symbol: "JSE:BHG", ticker: "BHG", exchange: "JSE", market: "JSE", name: "BHP Group Ltd", hasData: true },
  { symbol: "JSE:BTI", ticker: "BTI", exchange: "JSE", market: "JSE", name: "British American Tobacco", hasData: true },
  { symbol: "JSE:GLN", ticker: "GLN", exchange: "JSE", market: "JSE", name: "Glencore plc", hasData: true },
  { symbol: "JSE:AGL", ticker: "AGL", exchange: "JSE", market: "JSE", name: "Anglo American plc", hasData: true },
  { symbol: "JSE:CFR", ticker: "CFR", exchange: "JSE", market: "JSE", name: "Richemont", hasData: true },
  { symbol: "JSE:BID", ticker: "BID", exchange: "JSE", market: "JSE", name: "Bidcorp", hasData: true },
  { symbol: "JSE:BVT", ticker: "BVT", exchange: "JSE", market: "JSE", name: "Bidvest Group", hasData: true },
  { symbol: "JSE:DSY", ticker: "DSY", exchange: "JSE", market: "JSE", name: "Discovery Ltd", hasData: true },
  { symbol: "JSE:SLM", ticker: "SLM", exchange: "JSE", market: "JSE", name: "Sanlam Ltd", hasData: true },
  { symbol: "JSE:OMU", ticker: "OMU", exchange: "JSE", market: "JSE", name: "Old Mutual Ltd", hasData: true },
  { symbol: "JSE:WHL", ticker: "WHL", exchange: "JSE", market: "JSE", name: "Woolworths Holdings", hasData: true },
  { symbol: "JSE:CLS", ticker: "CLS", exchange: "JSE", market: "JSE", name: "Clicks Group", hasData: true },
  { symbol: "JSE:MRP", ticker: "MRP", exchange: "JSE", market: "JSE", name: "Mr Price Group", hasData: true },
  { symbol: "JSE:TFG", ticker: "TFG", exchange: "JSE", market: "JSE", name: "The Foschini Group", hasData: true },
  { symbol: "JSE:PPH", ticker: "PPH", exchange: "JSE", market: "JSE", name: "Pepkor Holdings", hasData: true },
  { symbol: "JSE:TBS", ticker: "TBS", exchange: "JSE", market: "JSE", name: "Tiger Brands", hasData: true },
  { symbol: "JSE:GFI", ticker: "GFI", exchange: "JSE", market: "JSE", name: "Gold Fields Ltd", hasData: true },
  { symbol: "JSE:HAR", ticker: "HAR", exchange: "JSE", market: "JSE", name: "Harmony Gold", hasData: true },
  { symbol: "JSE:SSW", ticker: "SSW", exchange: "JSE", market: "JSE", name: "Sibanye Stillwater", hasData: true },
  { symbol: "JSE:IMP", ticker: "IMP", exchange: "JSE", market: "JSE", name: "Impala Platinum", hasData: true },
  { symbol: "JSE:EXX", ticker: "EXX", exchange: "JSE", market: "JSE", name: "Exxaro Resources", hasData: true },
  { symbol: "JSE:APN", ticker: "APN", exchange: "JSE", market: "JSE", name: "Aspen Pharmacare", hasData: true },
  { symbol: "JSE:GRT", ticker: "GRT", exchange: "JSE", market: "JSE", name: "Growthpoint Properties", hasData: true },
  { symbol: "JSE:PPE", ticker: "PPE", exchange: "JSE", market: "JSE", name: "Purple Group", hasData: true }
];

const FALLBACK_US = [
  { symbol: "NASDAQ:AAPL", ticker: "AAPL", exchange: "NASDAQ", market: "US", name: "Apple Inc.", hasData: true },
  { symbol: "NASDAQ:MSFT", ticker: "MSFT", exchange: "NASDAQ", market: "US", name: "Microsoft Corp.", hasData: true },
  { symbol: "NASDAQ:NVDA", ticker: "NVDA", exchange: "NASDAQ", market: "US", name: "NVIDIA Corp.", hasData: true },
  { symbol: "NYSE:BRK.B", ticker: "BRK-B", exchange: "NYSE", market: "US", name: "Berkshire Hathaway", hasData: true },
  { symbol: "NASDAQ:GOOGL", ticker: "GOOGL", exchange: "NASDAQ", market: "US", name: "Alphabet Inc.", hasData: true },
  { symbol: "NASDAQ:AMZN", ticker: "AMZN", exchange: "NASDAQ", market: "US", name: "Amazon.com Inc.", hasData: true },
  { symbol: "NASDAQ:META", ticker: "META", exchange: "NASDAQ", market: "US", name: "Meta Platforms", hasData: true },
  { symbol: "NASDAQ:TSLA", ticker: "TSLA", exchange: "NASDAQ", market: "US", name: "Tesla Inc.", hasData: true }
];

const STMT_METRICS = {
  income: [
    { key: "revenue", label: "Total Revenue", core: true, highlight: true },
    { key: "costOfRevenue", label: "Cost of Goods Sold" },
    { key: "grossProfit", label: "Gross Profit", core: true, highlight: true },
    { key: "opEx", label: "Operating Expenses (Excl. COGS)" },
    { key: "opInc", label: "Operating Income (EBIT)", core: true, highlight: true },
    { key: "nonOpInc", label: "Non-Operating Income / (Exp.)" },
    { key: "pretaxInc", label: "Pretax Income", highlight: true },
    { key: "taxExpense", label: "Income Taxes" },
    { key: "consolidatedNetInc", label: "Consolidated Net Income" },
    { key: "nciNetInc", label: "Non-Controlling / Minority Int." },
    { key: "netInc", label: "Net Income (Parent)", core: true, highlight: true },
    { key: "basicEps", label: "Basic EPS", perShare: true },
    { key: "eps", label: "Diluted EPS", perShare: true, core: true },
    { key: "basicShares", label: "Average Basic Shares", isShares: true },
    { key: "dilutedShares", label: "Diluted Shares Outstanding", isShares: true },
    { key: "ebitda", label: "EBITDA", highlight: true },
    { key: "totalOpEx", label: "Total Operating Expenses (Incl. COGS)" }
  ],
  balance: [
    { key: "cash", label: "Cash & Cash Equivalents", core: true },
    { key: "stInvestments", label: "Short-Term Investments", core: true },
    { key: "assets", label: "Total Assets", core: true, highlight: true },
    { key: "stDebt", label: "Short-Term Debt", core: true },
    { key: "ltDebt", label: "Long-Term Debt", core: true },
    { key: "debt", label: "Total Debt", core: true, highlight: true },
    { key: "liabilities", label: "Total Liabilities", core: true, highlight: true },
    { key: "totalEquity", label: "Total Equity", core: true, highlight: true },
    { key: "netDebt", label: "Net Debt", core: true, highlight: true }
  ],
  cashflow: [
    { key: "netIncomeCf", label: "Net Income", core: true },
    { key: "ocf", label: "Operating Cash Flow", core: true, highlight: true },
    { key: "capex", label: "Capital Expenditures", core: true },
    { key: "acquisitions", label: "Acquisitions", core: true },
    { key: "buybacks", label: "Share Repurchases", core: true },
    { key: "dividends", label: "Dividends Paid", core: true },
    { key: "fcf", label: "Free Cash Flow", core: true, highlight: true }
  ]
};

const COMPANY_SECTIONS = [
  { id: "overview",   num: 1, icon: "🧭", title: "Overview", desc: "Price chart, key financial highlights & company profile" },
  { id: "financials", num: 2, icon: "📊", title: "Financials", desc: "SEC EDGAR annual & quarterly statements, YoY % & verification" },
  { id: "ratios",     num: 3, icon: "📐", title: "Financial Ratios", desc: "Valuation, profitability, liquidity, solvency & efficiency" },
  { id: "ai",         num: 4, icon: "🤖", title: "AI Research Analyst", desc: "Gemini moat, management history, risks, citations & live chat" },
  { id: "quality",    num: 5, icon: "🏰", title: "Business Quality & Moat", desc: "Earnings consistency, margin quality & moat evaluation" },
  { id: "management", num: 6, icon: "👔", title: "Management & Leadership", desc: "Capital allocation track record, proxy links & notes" },
  { id: "risks",      num: 7, icon: "⚠️", title: "Risks", desc: "Automated balance sheet/margin flags & custom risk register" },
  { id: "valuation",  num: 8, icon: "💎", title: "Valuation", desc: "Real fundamentals baseline & interactive DCF calculator" },
  { id: "comparison", num: 9, icon: "⚖️", title: "Company Comparison", desc: "Side-by-side comparison with US or JSE peers" },
  { id: "notes",      num: 10, icon: "📝", title: "Research Notes", desc: "Thesis, bull/bear case & dated research journal" }
];

const CURRENCY_SYMBOL = { USD: "$", ZAR: "R", EUR: "€", GBP: "£", ZAc: "R" };

/* ========================================================================
   2. STORAGE & APPLICATION STATE
   ======================================================================== */
function safeGet(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
function safeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

let usDirectory = [];
let watchlist = safeGet("stock_watchlist_v1", ["NASDAQ:AAPL", "NYSE:BRK.B", "JSE:SBK"]);
let stockMetaCache = safeGet("stock_meta_v1", {});
let recentStocks = safeGet("stock_recent_v1", []);
let currentStock = safeGet("last_stock_v4", FALLBACK_US[0]);

let currentView = "home";
let prevView = "home";
let activeSection = "hub";
let marketFilter = "ALL";

let activeStmt = "income";
let finFreq = "annual";
let expandStmtLines = true;
let selectedMetricKey = "revenue";
let compareRevNet = false;
let showYoYLine = true;
let yearRange = 15;
let selectedCell = null;

let activeRatioCat = "profitability";
let comparePeers = [];
let compareMetricKey = "revenue";

const dataCache = new Map();
let mountedHeaderSymbol = null;
let activeCharts = {};

/* ========================================================================
   3. UTILITIES & FORMATTING
   ======================================================================== */
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function stockStorageKey(stock) { return stock.market === "JSE" ? `JSE:${stock.ticker}` : `US:${(stock.ticker || "").replace(".", "-")}`; }
function getFileSlug(stock) { return stock.market === "JSE" ? `JSE_${stock.ticker}` : `US_${(stock.ticker || "").replace(".", "-")}`; }
function getTvSymbol(stock) { const t = (stock.ticker || "").replace("-", "."), e = (stock.exchange === "US" || stock.exchange === "OTC") ? "NASDAQ" : stock.exchange; return `${e}:${t}`; }

function formatMoney(val, currency = "USD", perShare = false) {
  if (val == null || isNaN(val)) return "—";
  const sym = CURRENCY_SYMBOL[currency] || (currency + " "), sign = val < 0 ? "-" : "", abs = Math.abs(val);
  if (perShare) return `${sign}${sym}${abs.toFixed(2)}`;
  if (abs >= 1e12) return `${sign}${sym}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(0)}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

function formatShares(val) {
  if (val == null || isNaN(val)) return "—";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(abs / 1e3).toFixed(0)}K`;
  return Math.round(abs).toLocaleString("en-US");
}

function formatMetricVal(val, currency, def) {
  if (val == null || isNaN(val)) return "Unavailable";
  if (def && def.isShares) return formatShares(val);
  return formatMoney(val, currency, !!(def && def.perShare));
}

function formatExact(val, currency = "USD", perShare = false) {
  if (val == null || isNaN(val)) return "Unavailable";
  const sym = CURRENCY_SYMBOL[currency] || "";
  const numStr = perShare ? Number(val).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : Math.round(Number(val)).toLocaleString("en-US");
  return `${sym}${numStr} ${currency}`;
}

function formatExactMetric(val, currency, def) {
  if (val == null || isNaN(val)) return "Unavailable";
  if (def && def.isShares) return `${Math.round(Number(val)).toLocaleString("en-US")} shares`;
  return formatExact(val, currency, !!(def && def.perShare));
}

function calcCagr(series, years, span) {
  if (!series || !years) return null;
  const valid = years.filter(y => series[y] != null);
  if (valid.length < 2) return null;
  const latest = valid[valid.length - 1];
  let past = valid.find(y => y === String(Number(latest) - span)) || valid.find(y => Math.abs(Number(y) - (Number(latest) - span)) <= 1 && Number(y) < Number(latest));
  if (!past) { if (span >= 90 || valid.length < span) past = valid[0]; else return null; }
  const actualSpan = Number(latest) - Number(past);
  if (actualSpan <= 0 || series[past] <= 0 || series[latest] <= 0) return null;
  return (Math.pow(series[latest] / series[past], 1 / actualSpan) - 1) * 100;
}

function destroyChart(key) { if (activeCharts[key]) { activeCharts[key].destroy(); delete activeCharts[key]; } }

function mountTradingViewWidget(containerEl, scriptUrl, config) {
  if (!containerEl) return;
  containerEl.innerHTML = "";
  const wrapper = document.createElement("div"); wrapper.className = "tradingview-widget-container";
  const widgetDiv = document.createElement("div"); widgetDiv.className = "tradingview-widget-container__widget";
  wrapper.appendChild(widgetDiv);
  const script = document.createElement("script"); script.type = "text/javascript"; script.src = scriptUrl; script.async = true;
  script.textContent = JSON.stringify(config);
  wrapper.appendChild(script); containerEl.appendChild(wrapper);
}

function findStock(sym) {
  return JSE_STOCKS.find(s => s.symbol === sym) || usDirectory.find(s => s.symbol === sym) || FALLBACK_US.find(s => s.symbol === sym) || stockMetaCache[sym];
}

async function loadCompanyData(stock) {
  const key = stockStorageKey(stock);
  if (dataCache.has(key)) return dataCache.get(key);
  try {
    const res = await fetch(`./data/${encodeURIComponent(getFileSlug(stock))}.json?t=${Date.now()}`);
    if (!res.ok) return null;
    const json = await res.json();
    dataCache.set(key, json);
    return json;
  } catch (e) { return null; }
}

async function loadUsDirectory() {
  try {
    const res = await fetch(`./data/us_directory.json?t=${Date.now()}`);
    if (!res.ok) return;
    const rows = await res.json();
    usDirectory = rows.map(r => ({ symbol: `${r[2] || "NASDAQ"}:${r[0].replace("-", ".")}`, ticker: r[0], exchange: r[2] || "NASDAQ", market: "US", name: r[1], hasData: r[3] === 1 }));
    document.getElementById("dirCountBadge").textContent = `🇺🇸 ${usDirectory.length.toLocaleString()} US`;
    document.getElementById("homeUsBadge").textContent = `🇺🇸 ${usDirectory.length.toLocaleString()} US Equities`;
    renderHomeScreen();
    if (currentView === "watchlist") renderWatchlistView();
  } catch (e) {}
}

/* ========================================================================
   4. HAMBURGER DRAWER, NAVIGATION & SETTINGS
   ======================================================================== */
function openDrawer() {
  renderDrawerNav();
  document.getElementById("navDrawer").classList.add("open");
  document.getElementById("drawerBackdrop").classList.add("open");
}
function closeDrawer() {
  document.getElementById("navDrawer").classList.remove("open");
  document.getElementById("drawerBackdrop").classList.remove("open");
}
document.getElementById("menuBtn").addEventListener("click", openDrawer);
document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer);

function renderDrawerNav() {
  const box = document.getElementById("drawerNavContent");
  const mainItems = [
    { ico: "🏠", label: "Dashboard (Home)", active: currentView === "home", fn: () => setView("home") },
    { ico: "🔍", label: "Search Companies", active: false, fn: () => openSearchModal() },
    { ico: "📊", label: `Stock Research (${currentStock.ticker})`, active: currentView === "company" && activeSection === "hub", fn: () => openCompanyDashboard(currentStock, "hub") },
    { ico: "🏛️", label: "Investor Intelligence (13F)", active: currentView === "investors", fn: () => setView("investors") },
    { ico: "⭐", label: "Watchlist", active: currentView === "watchlist", fn: () => setView("watchlist") },
    { ico: "⚙️", label: "Settings", active: currentView === "settings", fn: () => setView("settings") }
  ];

  box.innerHTML = `<div class="drawer-group-title">Main Menu</div>`;
  mainItems.forEach(it => {
    const b = document.createElement("button");
    b.className = `drawer-item ${it.active ? "active" : ""}`;
    b.innerHTML = `<span class="dico">${it.ico}</span><span>${esc(it.label)}</span>`;
    b.onclick = () => { closeDrawer(); it.fn(); };
    box.appendChild(b);
  });

  const grp = document.createElement("div");
  grp.className = "drawer-group-title";
  grp.textContent = `${currentStock.ticker} Analysis`;
  box.appendChild(grp);

  COMPANY_SECTIONS.forEach(sec => {
    const b = document.createElement("button");
    b.className = `drawer-item ${currentView === "company" && activeSection === sec.id ? "active" : ""}`;
    b.innerHTML = `<span class="dico">${sec.icon}</span><span>${esc(sec.title)}</span>`;
    b.onclick = () => { closeDrawer(); openCompanyDashboard(currentStock, sec.id); };
    box.appendChild(b);
  });
}

function setView(view, opts = {}) {
  if (view !== currentView && currentView !== "company") prevView = currentView;
  currentView = view;
  ["home", "watchlist", "company", "settings", "investors"].forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.classList.toggle("hidden", view !== v);
  });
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
      backBtn.textContent = `← ${currentStock.ticker}`;
      ctxLabel.textContent = sec ? sec.title : currentStock.ticker;
    }
  }
}

function renderSettingsView() {
  const box = document.getElementById("settingsContent");
  const curUrl = typeof getAiEndpoint === "function" ? getAiEndpoint() : "https://my-stock-app-liard.vercel.app/api/API/ai";
  box.innerHTML = `
    <div class="card">
      <div class="section-head"><h3 class="section-label">AI Research Analyst Backend</h3></div>
      <div class="field"><label>Vercel API Endpoint URL</label><input id="setAiUrlInput" type="url" value="${esc(curUrl)}" /></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
        <button id="setSaveUrlBtn" class="primary-btn">Save URL</button>
        <button id="setTestUrlBtn" class="secondary-btn">Test Connection</button>
        <span id="setUrlStatus" style="font-size:12px;color:var(--muted);"></span>
      </div>
    </div>
    <div class="card">
      <div class="section-head"><h3 class="section-label">Data Universe &amp; Local Cache</h3></div>
      <div class="stats-grid">
        <div class="stat-box"><span>US Directory</span><strong class="num">${usDirectory.length ? usDirectory.length.toLocaleString() : FALLBACK_US.length}</strong></div>
        <div class="stat-box"><span>JSE Equities</span><strong class="num">${JSE_STOCKS.length}</strong></div>
        <div class="stat-box"><span>Watchlist</span><strong class="num">${watchlist.length}</strong></div>
        <div class="stat-box"><span>Recently Viewed</span><strong class="num">${recentStocks.length}</strong></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button id="clearAiCacheBtn" class="secondary-btn">Clear Cached AI Reports</button>
        <button id="clearRecSetBtn" class="secondary-btn">Clear Recent Stocks</button>
      </div>
      <div id="setCacheMsg" style="font-size:12px;color:var(--accent);margin-top:8px;"></div>
    </div>`;
  document.getElementById("setSaveUrlBtn").onclick = () => { safeSet("finlens_ai_url_v1", document.getElementById("setAiUrlInput").value.trim() || "https://my-stock-app-liard.vercel.app/api/API/ai"); document.getElementById("setUrlStatus").textContent = "Saved!"; };
  document.getElementById("setTestUrlBtn").onclick = async () => {
    const st = document.getElementById("setUrlStatus"); st.textContent = "Testing...";
    try { const r = await fetch(`${document.getElementById("setAiUrlInput").value.trim()}?action=health`); const j = await r.json(); st.textContent = j.ok && j.geminiConfigured ? `Connected ✓ (${j.model})` : "Connected, key missing!"; } catch (e) { st.textContent = "Failed: " + e.message; }
  };
  document.getElementById("clearAiCacheBtn").onclick = () => {
    try { Object.keys(localStorage).filter(k => k.startsWith("finlens_ai_")).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    document.getElementById("setCacheMsg").textContent = "Cached AI reports cleared (notes & watchlist kept).";
  };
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
  btn.addEventListener("click", () => {
    const target = btn.dataset.nav;
    if (target === "search") openSearchModal();
    else if (target === "company") openCompanyDashboard(currentStock, "hub");
    else setView(target);
  });
});

/* ========================================================================
   5. SEARCH ENGINE & GLOBAL SEARCH MODAL
   ======================================================================== */
function searchCompanies(query, filter) {
  const q = (query || "").trim().toUpperCase();
  const usPool = usDirectory.length > 0 ? usDirectory : FALLBACK_US;
  const pool = filter === "JSE" ? JSE_STOCKS : (filter === "US" ? usPool : [...JSE_STOCKS, ...usPool]);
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
    const cleanTicker = q.replace(/^(JSE:|NASDAQ:|NYSE:)/i, "").replace(/[^A-Z0-9.-]/g, "");
    if (cleanTicker && matches.length < 5) {
      (filter === "JSE" ? ["JSE"] : filter === "US" ? ["NASDAQ", "NYSE"] : ["NASDAQ", "NYSE", "JSE"]).forEach(ex => {
        const sym = `${ex}:${cleanTicker}`;
        if (!matches.some(m => m.symbol === sym)) extras.push({ symbol: sym, ticker: cleanTicker, exchange: ex, market: ex === "JSE" ? "JSE" : "US", name: cleanTicker, isLookup: true });
      });
    }
  }
  return { matches, extras };
}

function renderSearchDropdown(dropdownEl, inputEl, clearEl, filter, onSelect) {
  const q = inputEl.value;
  clearEl.style.display = q.trim() ? "block" : "none";
  const { matches, extras } = searchCompanies(q, filter);
  dropdownEl.innerHTML = "";
  [...matches, ...extras].forEach(s => {
    const item = document.createElement("div"); item.className = "result-item";
    item.innerHTML = `<div class="res-left"><span class="res-ticker">${esc(s.isLookup ? `Lookup "${s.ticker}"` : s.ticker)} ${s.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</span><span class="res-name">${esc(s.isLookup ? `Open from ${s.exchange}` : s.name)}</span></div><span class="res-exch ${s.exchange === "JSE" ? "jse" : "us"}">${esc(s.exchange)}</span>`;
    item.onclick = () => { dropdownEl.classList.remove("open"); inputEl.value = ""; clearEl.style.display = "none"; onSelect(s.isLookup ? { symbol: s.symbol, ticker: s.ticker, exchange: s.exchange, market: s.market, name: s.ticker } : s); };
    dropdownEl.appendChild(item);
  });
  dropdownEl.classList.toggle("open", dropdownEl.children.length > 0);
}

function wireSearchInstance(inputId, clearId, dropdownId, wrapId, filtersId, onSelect) {
  const input = document.getElementById(inputId), clear = document.getElementById(clearId), dropdown = document.getElementById(dropdownId), wrap = document.getElementById(wrapId), filterBox = document.getElementById(filtersId);
  const refresh = () => renderSearchDropdown(dropdown, input, clear, marketFilter, onSelect);
  input.addEventListener("focus", refresh); input.addEventListener("input", refresh);
  clear.addEventListener("click", () => { input.value = ""; refresh(); input.focus(); });
  document.addEventListener("click", e => { if (!wrap.contains(e.target)) dropdown.classList.remove("open"); });
  filterBox.querySelectorAll(".filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".filter-pill").forEach(p => p.classList.toggle("active", p.dataset.market === pill.dataset.market));
      marketFilter = pill.dataset.market; refresh();
    });
  });
}

wireSearchInstance("homeSearchInput", "homeClearBtn", "homeDropdown", "homeSearchWrap", "homeMarketFilters", s => openCompanyDashboard(s, "hub"));
wireSearchInstance("modalSearchInput", "modalClearBtn", "modalDropdown", "modalSearchWrap", "modalMarketFilters", s => { closeSearchModal(); openCompanyDashboard(s, "hub"); });

function openSearchModal() {
  document.getElementById("searchModal").classList.add("open");
  const inp = document.getElementById("modalSearchInput"); inp.focus();
  renderSearchDropdown(document.getElementById("modalDropdown"), inp, document.getElementById("modalClearBtn"), marketFilter, s => { closeSearchModal(); openCompanyDashboard(s, "hub"); });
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
    const s = findStock(sym) || { symbol: sym, ticker: sym.split(":")[1] || sym, exchange: sym.split(":")[0] || "NASDAQ", market: sym.startsWith("JSE:") ? "JSE" : "US", name: sym };
    const btn = document.createElement("button"); btn.className = "chip";
    btn.textContent = `${s.exchange === "JSE" ? "🇿🇦" : "🇺🇸"} ${s.ticker}`;
    btn.onclick = () => openCompanyDashboard(s, "hub");
    chipsBox.appendChild(btn);
  });

  const recBox = document.getElementById("homeRecentContainer"), clearBtn = document.getElementById("clearRecentBtn");
  clearBtn.classList.toggle("hidden", recentStocks.length === 0);
  if (!recentStocks.length) {
    recBox.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);font-size:13px;">Companies you view will appear here for quick access. Search above or select a watchlist stock to begin.</div>`;
    return;
  }
  const list = document.createElement("div"); list.className = "company-list";
  recentStocks.forEach(s => {
    const known = findStock(s.symbol) || s, row = document.createElement("div"); row.className = "company-row";
    row.innerHTML = `<div class="company-row-main"><div class="company-row-title"><span>${esc(known.name || known.ticker)}</span>${known.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</div><div class="company-row-sub num">${esc(known.ticker)} • ${esc(known.exchange)}</div></div><span class="res-exch ${known.exchange === "JSE" ? "jse" : "us"}">${esc(known.exchange)}</span>`;
    row.onclick = () => openCompanyDashboard(known, "hub");
    list.appendChild(row);
  });
  recBox.innerHTML = ""; recBox.appendChild(list);
}

document.getElementById("clearRecentBtn").addEventListener("click", () => { recentStocks = []; safeSet("stock_recent_v1", []); renderHomeScreen(); });

function renderWatchlistView() {
  const container = document.getElementById("watchlistListContainer");
  if (!watchlist.length) { container.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);font-size:13.5px;">Your watchlist is empty. Tap <strong>+ Add Company</strong> or star any stock from its dashboard.</div>`; return; }
  const list = document.createElement("div"); list.className = "company-list";
  watchlist.forEach(sym => {
    const s = findStock(sym) || { symbol: sym, ticker: sym.split(":")[1] || sym, exchange: sym.split(":")[0] || "NASDAQ", market: sym.startsWith("JSE:") ? "JSE" : "US", name: sym.split(":")[1] || sym };
    const row = document.createElement("div"); row.className = "company-row";
    row.innerHTML = `<div class="company-row-main"><div class="company-row-title"><span>${esc(s.name || s.ticker)}</span>${s.hasData ? '<span class="tag-ready">Stmts Ready</span>' : ""}</div><div class="company-row-sub num">${esc(s.ticker)} • ${esc(s.exchange)}</div></div><div class="company-row-actions"><span class="res-exch ${s.exchange === "JSE" ? "jse" : "us"}">${esc(s.exchange)}</span><button class="icon-btn" title="Remove">✕</button></div>`;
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
  const exBadge = document.getElementById("coExchangeBadge"); exBadge.textContent = stock.exchange; exBadge.className = `res-exch ${stock.exchange === "JSE" ? "jse" : "us"}`;
  document.getElementById("coTickerLabel").textContent = getTvSymbol(stock);
  document.getElementById("coMarketLabel").textContent = stock.exchange === "JSE" ? "• South Africa (JSE)" : "• United States";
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
    slot.innerHTML = `<div class="profile-meta-grid"><div class="meta-pill-box"><span>Market Capitalisation</span><strong class="num">${esc(mcap)}</strong></div><div class="meta-pill-box"><span>Sector</span><strong>${esc(prof.sector || "Not cached")}</strong></div><div class="meta-pill-box"><span>Industry</span><strong>${esc(prof.industry || "Not cached")}</strong></div></div>${prof.description ? `<p class="desc-text">${esc(prof.description.length > 260 ? prof.description.slice(0, 260) + "…" : prof.description)}</p>` : ""}`;
  } else if (slot.dataset.tvMounted !== stock.symbol) {
    slot.dataset.tvMounted = stock.symbol;
    slot.innerHTML = `<div class="widget-box" id="coProfileTvBox" style="margin-top:12px;"></div>`;
    mountTradingViewWidget(document.getElementById("coProfileTvBox"), "https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js", { width: "100%", height: 340, isTransparent: true, colorTheme: "dark", symbol: getTvSymbol(stock), locale: "en" });
  }
}

document.querySelectorAll(".exch-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const newExch = btn.dataset.exch, newSym = `${newExch}:${currentStock.ticker.replace("-", ".")}`, known = findStock(newSym);
    openCompanyDashboard(known || { symbol: newSym, ticker: currentStock.ticker, exchange: newExch, market: newExch === "JSE" ? "JSE" : "US", name: currentStock.name || currentStock.ticker }, activeSection);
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
    else if (sec.id === "notes" && hasNotes) { badgeText = "Notes Saved"; ready = true; }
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
