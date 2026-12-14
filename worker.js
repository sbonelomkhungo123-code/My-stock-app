export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = resolveOrigin(origin, env);
    const cors = {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    try {
      if (url.pathname === "/health") {
        return jsonResp({
          ok: true,
          geminiConfigured: !!env.GEMINI_API_KEY,
          kvConfigured: !!env.FINLENS_CACHE,
          model: env.GEMINI_MODEL || "gemini-4-hydrogen",
        }, 200, cors);
      }

      if (!env.GEMINI_API_KEY) {
        return jsonResp({ error: "GEMINI_API_KEY secret is not configured on the Worker." }, 500, cors);
      }

      if (request.method !== "POST") {
        return jsonResp({ error: "Method not allowed" }, 405, cors);
      }

      const body = await request.json();

      if (url.pathname === "/analyze") {
        return await handleAnalyze(body, env, cors);
      }
      if (url.pathname === "/chat") {
        return await handleChat(body, env, cors);
      }
      return jsonResp({ error: "Not found" }, 404, cors);
    } catch (err) {
      return jsonResp({ error: err.message || "Server error" }, 500, cors);
    }
  },
};

function resolveOrigin(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || "https://sbonelomkhungo123-code.github.io";
  if (origin === allowed || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
    return origin;
  }
  return allowed;
}

function jsonResp(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function fetchSecFilingsContext(cik, env) {
  if (!cik) return [];
  const cleanCik = String(cik).replace(/\D/g, "").padStart(10, "0");
  const ua = env.SEC_USER_AGENT || "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)";
  try {
    const res = await fetch(`https://data.sec.gov/submissions/CIK${cleanCik}.json`, {
      headers: { "User-Agent": ua, "Accept": "application/json" },
    });
    if (!res.ok) return [];
    const sub = await res.json();
    const rec = sub?.filings?.recent || {};
    const forms = rec.form || [];
    const accns = rec.accessionNumber || [];
    const fdates = rec.filingDate || [];
    const rdates = rec.reportDate || [];
    const docs = rec.primaryDocument || [];
    const cikNum = String(parseInt(cleanCik, 10));
    const wanted = new Set(["10-K", "10-K/A", "10-Q", "10-Q/A", "DEF 14A", "20-F", "8-K"]);
    const out = [];
    for (let i = 0; i < forms.length && out.length < 14; i++) {
      const f = String(forms[i] || "").toUpperCase();
      if (!wanted.has(f)) continue;
      const accn = accns[i] || "";
      const doc = docs[i] || "";
      out.push({
        source: "SEC EDGAR",
        form: f,
        title: `SEC Form ${f} (${rdates[i] || fdates[i]})`,
        date: fdates[i] || "",
        reportDate: rdates[i] || "",
        url: doc ? `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accn.replace(/-/g, "")}/${doc}` : `https://www.sec.gov/edgar/browse/?CIK=${cleanCik}`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function callGemini(prompt, systemInstruction, history, env) {
  const model = env.GEMINI_MODEL || "gemini-4-hydrogen";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const contents = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      if (!h?.text) continue;
      contents.push({ role: h.role === "model" ? "model" : "user", parts: [{ text: String(h.text) }] });
    }
  }
  contents.push({ role: "user", parts: [{ text: prompt }] });

  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
    tools: [{ google_search: {} }],
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error ${res.status}`);
  }

  const cand = data?.candidates?.[0] || {};
  const text = (cand?.content?.parts || []).map(p => p.text || "").join("\n").trim();
  const gm = cand?.groundingMetadata || {};
  const webSources = (gm.groundingChunks || [])
    .filter(c => c?.web?.uri)
    .map(c => ({
      source: safeHost(c.web.uri),
      title: c.web.title || safeHost(c.web.uri),
      date: "",
      url: c.web.uri,
    }));

  return {
    text,
    model,
    webSources,
    searchQueries: gm.webSearchQueries || [],
    searchSuggestionHtml: gm.searchEntryPoint?.renderedContent || "",
  };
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

async function handleAnalyze(body, env, cors) {
  const stock = body?.stock || {};
  const finSummary = body?.financialSummary || "";
  const refresh = !!body?.refresh;
  if (!stock.ticker) return jsonResp({ error: "Missing stock ticker" }, 400, cors);

  const cacheKey = `report_v1_${stock.symbol || stock.ticker}`;
  if (!refresh && env.FINLENS_CACHE) {
    const cached = await env.FINLENS_CACHE.get(cacheKey, "json");
    if (cached) return jsonResp({ ...cached, fromCache: true }, 200, cors);
  }

  const secFilings = await fetchSecFilingsContext(body?.cik || stock.cik, env);

  const sys = `You are an institutional equity research analyst for FinLens.
Rules:
1. Use web search to retrieve current filings, investor relations disclosures, proxy statements (DEF 14A), executive histories, competitor disclosures, and credible financial news.
2. NEVER fabricate sources, figures, management history, or achievements. If something cannot be verified, explicitly state "Could not be verified".
3. Evaluate business quality strictly independently of stock valuation. Do NOT assume a large or successful company has a wide moat.
4. For Management & Leadership, investigate the CEO, CFO, founder (if applicable), and board across their FULL career histories (including prior companies, failures, and capital allocation track record), not just their current role.
5. Tag important statements using prefixes: [FACT] (verified fact), [MGMT] (management statement), [3RD-PARTY] (third-party opinion), or [AI] (AI interpretation).
6. Output ONLY a single valid JSON block wrapped in \`\`\`json ... \`\`\` matching the requested schema.`;

  const prompt = `Conduct an independent investment research evaluation for ${stock.name || stock.ticker} (${stock.symbol || stock.ticker}, Exchange: ${stock.exchange || "Unknown"}).

Verified FinLens Financial Context:
${finSummary || "No cached financial statement summary provided."}

Recent SEC Filings Retrieved:
${secFilings.length ? secFilings.map(f => `- ${f.form} | Filed: ${f.date} | Period: ${f.reportDate} | ${f.url}`).join("\n") : "None (non-US or no CIK provided — use web search for official annual/quarterly reports and investor relations)."}

Return JSON with this exact structure:
{
  "overallConclusion": "Concise independent business quality conclusion (separate from valuation)",
  "scores": {
    "businessQuality": 0,
    "economicMoat": 0,
    "management": 0,
    "capitalAllocation": 0,
    "competitivePosition": 0,
    "industryOutlook": 0,
    "longTermProspects": 0
  },
  "sections": {
    "businessQuality": { "score": 0, "summary": "...", "revenueSources": ["..."], "strengths": ["..."], "weaknesses": ["..."] },
    "economicMoat": { "score": 0, "verdict": "None|Narrow|Wide", "summary": "...", "factors": { "brandPower": "...", "switchingCosts": "...", "networkEffects": "...", "costAdvantage": "...", "economiesOfScale": "...", "ipAndPatents": "...", "distribution": "...", "regulatory": "...", "customerLoyalty": "..." }, "whatProtectsIt": "...", "whatCouldDestroyIt": "..." },
    "management": { "score": 0, "summary": "...", "executives": [{ "role": "CEO|CFO|Founder|Chair", "name": "...", "backgroundAndTrackRecord": "...", "achievementsAndFailures": "..." }], "integrityAndTransparency": "...", "insiderOwnershipAndComp": "...", "strategicExecution": "..." },
    "capitalAllocation": { "score": 0, "summary": "...", "acquisitions": "...", "buybacksAndDividends": "...", "reinvestment": "..." },
    "competitivePosition": { "score": 0, "summary": "...", "competitors": [{ "name": "...", "comparison": "..." }] },
    "industryOutlook": { "score": 0, "trend": "Growing|Stagnating|Declining", "summary": "..." },
    "risks": { "shortTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }], "longTerm": [{ "risk": "...", "likelihood": "Low|Medium|High", "impact": "Low|Medium|High", "warningSigns": "...", "consequences": "..." }] },
    "longTermProspects": { "score": 0, "summary": "..." }
  },
  "citedSources": [{ "source": "...", "title": "...", "date": "...", "url": "..." }]
}`;

  const ai = await callGemini(prompt, sys, [], env);
  const parsed = extractJsonBlock(ai.text);

  // Merge SEC filings + Gemini grounding chunks + explicit citedSources (deduped by URL)
  const seen = new Set();
  const sources = [];
  for (const item of [...secFilings, ...ai.webSources, ...(parsed?.citedSources || [])]) {
    if (!item?.url || seen.has(item.url)) continue;
    seen.add(item.url);
    sources.push({ source: item.source || safeHost(item.url), title: item.title || item.url, date: item.date || "", url: item.url });
  }

  const result = {
    symbol: stock.symbol || stock.ticker,
    generatedAt: new Date().toISOString().slice(0, 10),
    model: ai.model,
    report: parsed,
    rawText: parsed ? "" : ai.text,
    sources,
    searchQueries: ai.searchQueries,
    searchSuggestionHtml: ai.searchSuggestionHtml,
  };

  if (env.FINLENS_CACHE && parsed) {
    await env.FINLENS_CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: 604800 });
  }
  return jsonResp(result, 200, cors);
}

async function handleChat(body, env, cors) {
  const stock = body?.stock || {};
  const question = (body?.question || "").trim();
  const finSummary = body?.financialSummary || "";
  const reportSummary = body?.reportSummary || "";
  const history = body?.history || [];
  if (!question) return jsonResp({ error: "Empty question" }, 400, cors);

  const secFilings = await fetchSecFilingsContext(body?.cik || stock.cik, env);

  const sys = `You are FinLens's critical, evidence-based investment research assistant.
- Answer questions about ${stock.name || stock.ticker} (${stock.symbol || stock.ticker}) using the provided verified FinLens financial context, SEC filings, and live web search.
- Challenge weak assumptions or over-optimistic theses rather than simply agreeing with the user.
- Separate business quality from valuation.
- Distinguish [FACT], [MGMT], [3RD-PARTY], and [AI] clearly, and cite sources with dates and links. Never fabricate figures or sources; state if something cannot be verified.`;

  const contextPrompt = `Company: ${stock.name || stock.ticker} (${stock.symbol || stock.ticker})
Verified FinLens Financials:
${finSummary || "None"}

AI Report Summary (if generated):
${reportSummary || "Not generated yet."}

Recent SEC Filings:
${secFilings.slice(0, 8).map(f => `- ${f.form} (${f.date}): ${f.url}`).join("\n") || "None"}

User Question: ${question}`;

  const ai = await callGemini(contextPrompt, sys, history, env);
  return jsonResp({
    answer: ai.text,
    model: ai.model,
    sources: [...ai.webSources, ...secFilings.slice(0, 4)],
    searchSuggestionHtml: ai.searchSuggestionHtml,
  }, 200, cors);
}

