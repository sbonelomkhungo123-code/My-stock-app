let searchDisabledOnKey = false;
const FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-4-hydrogen", "gemini-3.5-flash"];

function setCors(req, res) {
  const allowed = process.env.ALLOWED_ORIGIN || "https://sbonelomkhungo123-code.github.io";
  const origin = req.headers.origin || "";
  const allow = (origin === allowed || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1") || origin.endsWith(".vercel.app"))
    ? origin : allowed;
  res.setHeader("Access-Control-Allow-Origin", allow);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function safeHost(u) {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Web Source"; }
}

function extractJsonBlock(raw) {
  const fenced = raw.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const first = candidate.indexOf("{");
  const last = candidate.lastIndexOf("}");
  if (first === -1 || last <= first) return null;
  try { return JSON.parse(candidate.slice(first, last + 1)); } catch { return null; }
}

async function fetchLiveQuote(ticker) {
  const t = String(ticker || "").trim().toUpperCase().replace(".", "-");
  if (!t) return null;
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?range=5d&interval=1d`, {
      headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const meta = j?.chart?.result?.[0]?.meta;
    if (!meta || meta.regularMarketPrice == null) return null;
    return {
      ticker: t,
      price: Number(meta.regularMarketPrice),
      prevClose: meta.chartPreviousClose != null ? Number(meta.chartPreviousClose) : null,
      currency: meta.currency || "USD",
      exchange: meta.exchangeName || "",
    };
  } catch { return null; }
}

async function fetchSecFilingsContext(cik) {
  if (!cik) return [];
  const cleanCik = String(cik).replace(/\D/g, "").padStart(10, "0");
  const ua = process.env.SEC_USER_AGENT || "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)";
  try {
    const r = await fetch(`https://data.sec.gov/submissions/CIK${cleanCik}.json`, {
      headers: { "User-Agent": ua, "Accept": "application/json" }, signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return [];
    const sub = await r.json();
    const rec = sub?.filings?.recent || {};
    const forms = rec.form || [], accns = rec.accessionNumber || [], fdates = rec.filingDate || [], rdates = rec.reportDate || [], docs = rec.primaryDocument || [];
    const cikNum = String(parseInt(cleanCik, 10));
    const wanted = new Set(["10-K", "10-K/A", "10-Q", "10-Q/A", "DEF 14A", "20-F", "8-K"]);
    const out = [];
    for (let i = 0; i < forms.length && out.length < 14; i++) {
      const f = String(forms[i] || "").toUpperCase();
      if (!wanted.has(f)) continue;
      const accn = accns[i] || "", doc = docs[i] || "";
      out.push({
        source: "SEC EDGAR", form: f,
        title: `SEC Form ${f} (${rdates[i] || fdates[i]})`,
        date: fdates[i] || "", reportDate: rdates[i] || "",
        url: doc ? `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accn.replace(/-/g, "")}/${doc}` : `https://www.sec.gov/edgar/browse/?CIK=${cleanCik}`,
      });
    }
    return out;
  } catch { return []; }
}

async function fetchFilingExcerpt(url, keywords, maxChars = 2600) {
  if (!url || !url.includes("/Archives/")) return "";
  const ua = process.env.SEC_USER_AGENT || "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)";
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua }, signal: AbortSignal.timeout(3500) });
    if (!r.ok) return "";
    const raw = (await r.text()).slice(0, 350000);
    const clean = raw.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/\s+/g, " ").trim();
    const low = clean.toLowerCase();
    for (const kw of keywords) {
      let idx = low.indexOf(kw.toLowerCase(), Math.min(3000, Math.floor(low.length * 0.05)));
      if (idx === -1) idx = low.indexOf(kw.toLowerCase());
      if (idx !== -1) return clean.slice(idx, idx + maxChars);
    }
    return clean.slice(0, Math.min(1200, maxChars));
  } catch { return ""; }
}

async function fetchPublicWebContext(stock) {
  const sources = [], notes = [];
  const q = stock.ticker || stock.name;
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&newsCount=6`, {
      headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(3000),
    });
    if (r.ok) {
      const j = await r.json();
      for (const n of (j.news || []).slice(0, 6)) {
        if (!n.link) continue;
        const dt = n.providerPublishTime ? new Date(n.providerPublishTime * 1000).toISOString().slice(0, 10) : "";
        sources.push({ source: n.publisher || safeHost(n.link), title: n.title || n.link, date: dt, url: n.link });
        notes.push(`- [${dt || "Recent"}] ${n.publisher || "News"}: ${n.title} (${n.link})`);
      }
    }
  } catch {}
  try {
    const cleanName = (stock.name || stock.ticker).replace(/\s+(Inc\.?|Corp\.?|Corporation|Ltd\.?|Limited|plc|N\.V\.|Holdings)$/i, "").trim();
    const w = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanName)}`, { signal: AbortSignal.timeout(2500) });
    if (w.ok) {
      const wj = await w.json();
      if (wj.extract && wj.content_urls?.desktop?.page) {
        sources.push({ source: "Wikipedia", title: wj.title || cleanName, date: "", url: wj.content_urls.desktop.page });
        notes.push(`- Wikipedia (${wj.title}): ${wj.extract.slice(0, 600)}`);
      }
    }
  } catch {}
  return { sources, notes };
}

async function _postGemini(model, prompt, systemInstruction, history, useSearch, expectJson, useThinking = true) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const contents = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      if (!h?.text) continue;
      contents.push({ role: h.role === "model" ? "model" : "user", parts: [{ text: String(h.text) }] });
    }
  }
  contents.push({ role: "user", parts: [{ text: prompt }] });
  const genCfg = { maxOutputTokens: 16384 };
  if (useThinking && (model.startsWith("gemini-4") || model.startsWith("gemini-3"))) genCfg.thinkingConfig = { thinkingLevel: "low" };
  if (expectJson && !useSearch) genCfg.responseMimeType = "application/json";
  const body = { systemInstruction: { parts: [{ text: systemInstruction }] }, contents, generationConfig: genCfg };
  if (useSearch) body.tools = [{ google_search: {} }];
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const txt = await r.text();
    let data = {};
    try { data = JSON.parse(txt); } catch { data = { error: { message: txt.slice(0, 200) } }; }
    return { ok: r.ok, status: r.status, data };
  } catch (err) {
    return { ok: false, status: 504, data: { error: { message: err.message || "Model request timed out" } } };
  }
}

async function callGemini(prompt, systemInstruction, history, expectJson = false) {
  const primary = process.env.GEMINI_MODEL || FALLBACK_MODELS[0];
  const models = [primary, ...FALLBACK_MODELS.filter(m => m !== primary)];
  let searchUsed = !searchDisabledOnKey, lastResp = null, usedModel = primary;
  for (const model of models) {
    usedModel = model;
    let resp = await _postGemini(model, prompt, systemInstruction, history, searchUsed, expectJson, true);
    if (!resp.ok && searchUsed && (resp.status === 429 || resp.status === 403 || resp.status === 400)) {
      searchDisabledOnKey = true; searchUsed = false;
      resp = await _postGemini(model, prompt, systemInstruction, history, false, expectJson, true);
    }
    if (!resp.ok && resp.status === 400) resp = await _postGemini(model, prompt, systemInstruction, history, false, expectJson, false);
    lastResp = resp;
    if (resp.ok) break;
    if (resp.status !== 429 && resp.status !== 404 && resp.status < 500) break;
  }
  if (!lastResp || !lastResp.ok) throw new Error(lastResp?.data?.error?.message || `Gemini API error ${lastResp?.status || 500}`);
  const cand = lastResp.data?.candidates?.[0] || {};
  const text = (cand?.content?.parts || []).map(p => p.text || "").join("\n").trim();
  const gm = cand?.groundingMetadata || {};
  const webSources = (gm.groundingChunks || []).filter(c => c?.web?.uri).map(c => ({
    source: safeHost(c.web.uri), title: c.web.title || safeHost(c.web.uri), date: "", url: c.web.uri,
  }));
  return { text, model: searchUsed ? usedModel : `${usedModel} (Free Tier)`, webSources, searchQueries: gm.webSearchQueries || [], searchSuggestionHtml: gm.searchEntryPoint?.renderedContent || "" };
}

function buildFocusedPrompt(focus, stock, finSummary, secFilings, excerpts, pubNotes) {
  const header = `Company: ${stock.name || stock.ticker} (${stock.symbol || stock.ticker}, Exchange: ${stock.exchange || "Unknown"})\nFinancials:\n${finSummary || "None."}\nSEC Filings:\n${secFilings.slice(0, 8).map(f => `- ${f.form} (${f.date}): ${f.url}`).join("\n") || "None."}\nPublic Context:\n${pubNotes.join("\n") || "None."}`;
  if (focus === "quality") {
    return `${header}\nBusiness Overview Excerpt:\n${excerpts.biz || "None."}\n\nFocus ONLY on Business Quality and Economic Moat. Return JSON with:\n{\n  "businessQuality": { "score": 0, "summary": "...", "detailedNarrative": "Multi-paragraph plain-English explanation of business model, main revenue sources, stability, scalability, operational consistency", "revenueSources": ["..."], "strengths": ["..."], "weaknesses": ["..."] },\n  "economicMoat": { "score": 0, "verdict": "None|Narrow|Wide", "summary": "...", "detailedNarrative": "Detailed written explanation of competitive advantages and durability", "factors": { "brandPower": "...", "switchingCosts": "...", "networkEffects": "...", "costAdvantage": "...", "economiesOfScale": "...", "ipAndPatents": "...", "distribution": "...", "regulatory": "...", "customerLoyalty": "..." }, "whatProtectsIt": "...", "whatCouldDestroyIt": "..." },\n  "citedSources": [{ "source": "...", "title": "...", "date": "...", "url": "..." }]\n}`;
  }
  if (focus === "management") {
    return `${header}\nProxy / Executive Excerpt:\n${excerpts.proxy || "None."}\n\nFocus ONLY on Management, Leadership, and the Current CEO's past & current track record. Return JSON with:\n{\n  "management": { "score": 0, "summary": "...", "ceoDeepDive": { "name": "...", "tenure": "...", "beforeJoiningCompany": "Detailed career history and achievements/failures before joining", "atCurrentCompany": "Key achievements, capital allocation, and missteps at this company" }, "executives": [{ "role": "CFO|Founder|Chair", "name": "...", "backgroundAndTrackRecord": "...", "achievementsAndFailures": "..." }], "integrityAndTransparency": "...", "insiderOwnershipAndComp": "...", "strategicExecution": "..." },\n  "capitalAllocation": { "score": 0, "summary": "...", "acquisitions": "...", "buybacksAndDividends": "...", "reinvestment": "..." },\n  "citedSources": [{ "source": "...", "title": "...", "date": "...", "url": "..." }]\n}`;
  }
  if (focus === "risks") {
    return `${header}\n10-Q / 10-K Risk Excerpts:\n${excerpts.qRisk || ""}\n${excerpts.kRisk || ""}\n\nFocus ONLY on Risks. Separate risks cited in quarterly/annual reports and management speeches from future short-term and long-term threats. Return JSON with:\n{\n  "risks": {\n    "disclosedInFilingsAndSpeeches": ["..."],\n    "shortTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }],\n    "longTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }]\n  },\n  "citedSources": [{ "source": "...", "title": "...", "date": "...", "url": "..." }]\n}`;
  }
  return `${header}\nExcerpts:\n${excerpts.qRisk || ""} ${excerpts.kRisk || ""} ${excerpts.proxy || ""}\n\nReturn JSON with:\n{\n  "overallConclusion": "...",\n  "scores": { "businessQuality": 0, "economicMoat": 0, "management": 0, "capitalAllocation": 0, "competitivePosition": 0, "industryOutlook": 0, "longTermProspects": 0 },\n  "sections": {\n    "businessQuality": { "score": 0, "summary": "...", "detailedNarrative": "...", "revenueSources": ["..."], "strengths": ["..."], "weaknesses": ["..."] },\n    "economicMoat": { "score": 0, "verdict": "None|Narrow|Wide", "summary": "...", "detailedNarrative": "...", "factors": { "brandPower": "...", "switchingCosts": "...", "networkEffects": "...", "costAdvantage": "...", "economiesOfScale": "...", "ipAndPatents": "...", "distribution": "...", "regulatory": "...", "customerLoyalty": "..." }, "whatProtectsIt": "...", "whatCouldDestroyIt": "..." },\n    "management": { "score": 0, "summary": "...", "ceoDeepDive": { "name": "...", "tenure": "...", "beforeJoiningCompany": "...", "atCurrentCompany": "..." }, "executives": [{ "role": "CFO|Founder|Chair", "name": "...", "backgroundAndTrackRecord": "...", "achievementsAndFailures": "..." }], "integrityAndTransparency": "...", "insiderOwnershipAndComp": "...", "strategicExecution": "..." },\n    "capitalAllocation": { "score": 0, "summary": "...", "acquisitions": "...", "buybacksAndDividends": "...", "reinvestment": "..." },\n    "competitivePosition": { "score": 0, "summary": "...", "competitors": [{ "name": "...", "comparison": "..." }] },\n    "industryOutlook": { "score": 0, "trend": "Growing|Stagnating|Declining", "summary": "..." },\n    "risks": { "disclosedInFilingsAndSpeeches": ["..."], "shortTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }], "longTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }] },\n    "longTermProspects": { "score": 0, "summary": "..." }\n  },\n  "citedSources": [{ "source": "...", "title": "...", "date": "...", "url": "..." }]\n}`;
}

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const u = new URL(req.url, "http://localhost");
  const action = req.query?.action || u.searchParams.get("action") || "health";

  try {
    if (action === "quote") {
      const ticker = req.query?.ticker || u.searchParams.get("ticker") || "";
      const q = await fetchLiveQuote(ticker);
      return q ? res.status(200).json(q) : res.status(404).json({ error: "Quote not found" });
    }
    if (action === "health" || req.method === "GET") {
      return res.status(200).json({ ok: true, geminiConfigured: !!process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || FALLBACK_MODELS[0] });
    }
    if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "GEMINI_API_KEY is not set." });
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const stock = body.stock || {};

    if (action === "analyze") {
      if (!stock.ticker) return res.status(400).json({ error: "Missing stock ticker" });
      const focus = ["quality", "management", "risks", "full"].includes(body.focus) ? body.focus : "full";
      const [secFilings, pubWeb] = await Promise.all([fetchSecFilingsContext(body.cik || stock.cik), fetchPublicWebContext(stock)]);
      const latest10Q = secFilings.find(f => f.form === "10-Q" || f.form === "10-Q/A");
      const latest10K = secFilings.find(f => f.form === "10-K" || f.form === "10-K/A" || f.form === "20-F");
      const latestProxy = secFilings.find(f => f.form === "DEF 14A");
      const excerpts = {};
      if (focus === "quality" && latest10K) excerpts.biz = await fetchFilingExcerpt(latest10K.url, ["item 1. business", "our business", "overview"]);
      if (focus === "management" && latestProxy) excerpts.proxy = await fetchFilingExcerpt(latestProxy.url, ["chief executive officer", "executive officers", "biography"]);
      if (focus === "risks") {
        const [qr, kr] = await Promise.all([latest10Q ? fetchFilingExcerpt(latest10Q.url, ["risk factors", "forward-looking"]) : "", latest10K ? fetchFilingExcerpt(latest10K.url, ["item 1a. risk factors", "risk factors"]) : ""]);
        excerpts.qRisk = qr; excerpts.kRisk = kr;
      }
      if (focus === "full") {
        const [qr, kr, pr] = await Promise.all([latest10Q ? fetchFilingExcerpt(latest10Q.url, ["risk factors"], 1800) : "", latest10K ? fetchFilingExcerpt(latest10K.url, ["item 1a. risk factors"], 1800) : "", latestProxy ? fetchFilingExcerpt(latestProxy.url, ["chief executive officer", "executive officers"], 1800) : ""]);
        excerpts.qRisk = qr; excerpts.kRisk = kr; excerpts.proxy = pr;
      }
      const sys = `You are an institutional equity research analyst for FinLens. Never fabricate sources, figures, or history—state "Could not be verified" if unknown. Evaluate business quality independently of valuation. Tag key claims with [FACT], [MGMT], [3RD-PARTY], or [AI]. Output valid JSON only.`;
      const prompt = buildFocusedPrompt(focus, stock, body.financialSummary, secFilings, excerpts, pubWeb.notes);
      const ai = await callGemini(prompt, sys, [], true);
      const parsed = extractJsonBlock(ai.text);
      const seen = new Set(), sources = [];
      for (const item of [...secFilings, ...pubWeb.sources, ...ai.webSources, ...(parsed?.citedSources || [])]) {
        if (!item?.url || seen.has(item.url)) continue;
        seen.add(item.url);
        sources.push({ source: item.source || safeHost(item.url), title: item.title || item.url, date: item.date || "", url: item.url });
      }
      return res.status(200).json({ symbol: stock.symbol || stock.ticker, focus, generatedAt: new Date().toISOString().slice(0, 10), model: ai.model, report: parsed, rawText: parsed ? "" : ai.text, sources, searchQueries: ai.searchQueries, searchSuggestionHtml: ai.searchSuggestionHtml });
    }

    if (action === "chat") {
      const question = (body.question || "").trim();
      if (!question) return res.status(400).json({ error: "Empty question" });
      const [secFilings, pubWeb] = await Promise.all([fetchSecFilingsContext(body.cik || stock.cik), fetchPublicWebContext(stock)]);
      const sys = `You are FinLens's critical investment research assistant for ${stock.name || stock.ticker}. Challenge weak assumptions, separate business quality from valuation, tag [FACT], [MGMT], [3RD-PARTY], [AI], and never fabricate sources.`;
      const prompt = `Company: ${stock.name || stock.ticker}\nFinancials:\n${body.financialSummary || "None"}\nReport Summary:\n${body.reportSummary || "Not generated yet."}\nFilings:\n${secFilings.slice(0, 8).map(f => `- ${f.form} (${f.date}): ${f.url}`).join("\n") || "None"}\nNews:\n${pubWeb.notes.join("\n") || "None"}\nQuestion: ${question}`;
      const ai = await callGemini(prompt, sys, body.history || [], false);
      return res.status(200).json({ answer: ai.text, model: ai.model, sources: [...ai.webSources, ...secFilings.slice(0, 4), ...pubWeb.sources.slice(0, 4)], searchSuggestionHtml: ai.searchSuggestionHtml });
    }

    return res.status(404).json({ error: "Unknown action" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
};
