/* ========================================================================
   1. STATIC UNIVERSES & CONFIGURATION (US EQUITIES ONLY)
   ======================================================================== */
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

function getMetricsForStock(stmtName, template) {
  if (template === "bank") {
    if (stmtName === "income") return [
      { key: "interestIncome", label: "Interest Income", core: true },
      { key: "interestExpense", label: "Interest Expense" },
      { key: "netInterestIncome", label: "Net Interest Income", core: true, highlight: true },
      { key: "nonInterestIncome", label: "Non-Interest Income", core: true },
      { key: "revenue", label: "Total Revenue (Net of Int.)", core: true, highlight: true },
      { key: "creditProvision", label: "Provision for Credit Losses" },
      { key: "nonInterestExpense", label: "Non-Interest Expense" },
      { key: "pretaxInc", label: "Pretax Income", highlight: true },
      { key: "taxExpense", label: "Income Taxes" },
      { key: "netInc", label: "Net Income (Parent)", core: true, highlight: true },
      { key: "basicEps", label: "Basic EPS", perShare: true },
      { key: "eps", label: "Diluted EPS", perShare: true, core: true },
      { key: "basicShares", label: "Average Basic Shares", isShares: true },
      { key: "dilutedShares", label: "Diluted Shares Outstanding", isShares: true }
    ];
    if (stmtName === "balance") return [
      { key: "cash", label: "Cash & Due from Banks", core: true },
      { key: "totalInvestments", label: "Investments & Securities", core: true },
      { key: "netLoans", label: "Net Loans & Leases", core: true, highlight: true },
      { key: "assets", label: "Total Assets", core: true, highlight: true },
      { key: "deposits", label: "Total Deposits", core: true, highlight: true },
      { key: "stDebt", label: "Short-Term Debt" },
      { key: "ltDebt", label: "Long-Term Debt" },
      { key: "debt", label: "Total Debt", core: true },
      { key: "liabilities", label: "Total Liabilities", core: true, highlight: true },
      { key: "totalEquity", label: "Total Equity", core: true, highlight: true }
    ];
  }
  if (template === "insurance") {
    if (stmtName === "income") return [
      { key: "revenue", label: "Total Revenues", core: true, highlight: true },
      { key: "premiumsEarned", label: "Insurance Premiums Earned", core: true },
      { key: "investmentIncome", label: "Net Investment Income" },
      { key: "investmentGains", label: "Investment & Deriv. Gains/(Loss)" },
      { key: "policyholderBenefits", label: "Policyholder Benefits & Claims" },
      { key: "costOfRevenue", label: "Cost of Sales & Operating Costs" },
      { key: "opEx", label: "Operating Expenses" },
      { key: "opInc", label: "Operating Income", core: true, highlight: true },
      { key: "pretaxInc", label: "Pretax Income", highlight: true },
      { key: "taxExpense", label: "Income Taxes" },
      { key: "consolidatedNetInc", label: "Consolidated Net Income" },
      { key: "nciNetInc", label: "Non-Controlling / Minority Int." },
      { key: "netInc", label: "Net Income (Parent)", core: true, highlight: true },
      { key: "basicEps", label: "Basic EPS", perShare: true },
      { key: "eps", label: "Diluted EPS", perShare: true, core: true },
      { key: "basicShares", label: "Average Basic Shares", isShares: true },
      { key: "dilutedShares", label: "Diluted Shares Outstanding", isShares: true },
      { key: "ebitda", label: "EBITDA", highlight: true }
    ];
    if (stmtName === "balance") return [
      { key: "cash", label: "Cash & Cash Equivalents", core: true },
      { key: "stInvestments", label: "Short-Term Investments", core: true },
      { key: "totalInvestments", label: "Total Investments & Securities", core: true },
      { key: "assets", label: "Total Assets", core: true, highlight: true },
      { key: "insuranceReserves", label: "Insurance Reserves & Policy Liab." },
      { key: "stDebt", label: "Short-Term Debt", core: true },
      { key: "ltDebt", label: "Long-Term Debt", core: true },
      { key: "debt", label: "Total Debt", core: true, highlight: true },
      { key: "liabilities", label: "Total Liabilities", core: true, highlight: true },
      { key: "totalEquity", label: "Total Equity", core: true, highlight: true },
      { key: "netDebt", label: "Net Debt", core: true, highlight: true }
    ];
  }
  return STMT_METRICS[stmtName];
}

const COMPANY_SECTIONS = [
  { id: "overview",   num: 1, icon: "🧭", title: "Overview", desc: "Price chart, key financial highlights & company profile" },
  { id: "financials", num: 2, icon: "📊", title: "Financials", desc: "Yahoo Finance + SEC EDGAR annual & 5Y quarterly statements" },
  { id: "ratios",     num: 3, icon: "📐", title: "Financial Ratios", desc: "Gross margin, ROE, ROIC, liquidity, solvency & efficiency" },
  { id: "ai",         num: 4, icon: "🤖", title: "AI Research Analyst", desc: "Full Gemini report, citations & live research chat" },
  { id: "quality",    num: 5, icon: "🏰", title: "Business Quality & Moat", desc: "AI explanation of business quality & economic moat" },
  { id: "management", num: 6, icon: "👔", title: "Management & Leadership", desc: "AI analysis of CEO history & achievements" },
  { id: "risks",      num: 7, icon: "⚠️", title: "Risks", desc: "AI analysis of filing/speech & future risks" },
  { id: "valuation",  num: 8, icon: "💎", title: "Valuation", desc: "P/E, P/B, P/TBV, EV/EBITDA, yields & 10Y DCF model" },
  { id: "comparison", num: 9, icon: "⚖️", title: "Company Comparison", desc: "Side-by-side comparison with US peers" },
  { id: "notes",      num: 10, icon: "📝", title: "Research Notes", desc: "Thesis, bull/bear case & dated research journal" }
];

const CURRENCY_SYMBOL = { USD: "$", EUR: "€", GBP: "£" };

/* ========================================================================
   2. STORAGE & APPLICATION STATE
   ======================================================================== */
function safeGet(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
function safeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

let usDirectory = [];
let watchlist = safeGet("stock_watchlist_v1", ["NASDAQ:AAPL", "NYSE:BRK.B", "NASDAQ:NVDA"]).filter(s => !String(s).startsWith("JSE:"));
let stockMetaCache = safeGet("stock_meta_v1", {});
let recentStocks = safeGet("stock_recent_v1", []).filter(r => r && r.market !== "JSE" && !String(r.symbol || "").startsWith("JSE:"));
let currentStock = safeGet("last_stock_v4", FALLBACK_US[0]);
if (!currentStock || currentStock.market === "JSE" || String(currentStock.symbol || "").startsWith("JSE:")) currentStock = FALLBACK_US[0];

let currentView = "home";
let prevView = "home";
let activeSection = "hub";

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
const quoteCache = new Map();
let mountedHeaderSymbol = null;
let activeCharts = {};

/* ========================================================================
   3. UTILITIES & FORMATTING
   ======================================================================== */
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function stockStorageKey(stock) { return `US:${(stock.ticker || "").replace(".", "-")}`; }
function getFileSlug(stock) { return `US_${(stock.ticker || "").replace(".", "-")}`; }
function getTvSymbol(stock) { const t = (stock.ticker || "").replace("-", "."), e = (!stock.exchange || stock.exchange === "US" || stock.exchange === "OTC") ? "NASDAQ" : stock.exchange; return `${e}:${t}`; }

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
  if (val == null || isNaN(val)) return "Not Available";
  if (def && def.isShares) return formatShares(val);
  return formatMoney(val, currency, !!(def && def.perShare));
}

function formatExact(val, currency = "USD", perShare = false) {
  if (val == null || isNaN(val)) return "Not Available";
  const sym = CURRENCY_SYMBOL[currency] || "";
  const numStr = perShare ? Number(val).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : Math.round(Number(val)).toLocaleString("en-US");
  return `${sym}${numStr} ${currency}`;
}

function formatExactMetric(val, currency, def) {
  if (val == null || isNaN(val)) return "Not Available";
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

function findStock(sym) { return usDirectory.find(s => s.symbol === sym) || FALLBACK_US.find(s => s.symbol === sym) || stockMetaCache[sym]; }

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

async function fetchLiveQuoteForStock(stock) {
  const tick = (stock.ticker || "").replace(".", "-").toUpperCase();
  if (!tick) return null;
  if (quoteCache.has(tick)) return quoteCache.get(tick);
  try {
    const ep = typeof getAiEndpoint === "function" ? getAiEndpoint() : "https://my-stock-app-liard.vercel.app/api/API/ai";
    const r = await fetch(`${ep}?action=quote&ticker=${encodeURIComponent(tick)}`);
    if (!r.ok) return null;
    const q = await r.json();
    if (q && q.price != null) { quoteCache.set(tick, q); return q; }
  } catch (e) {}
  return null;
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
    backBtn.classList.add("hidden"); brandBtn.classList.remove("hidden"); ctx
