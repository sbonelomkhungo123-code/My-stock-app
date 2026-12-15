function setCors(req, res) {
  const allowed = process.env.ALLOWED_ORIGIN || "https://sbonelomkhungo123-code.github.io";
  const origin = req.headers.origin || "";
  const allow = (origin === allowed || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1") || origin.endsWith(".vercel.app"))
    ? origin
    : allowed;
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

async function fetchSecFilingsContext(cik) {
  if (!cik) return [];
  const cleanCik = String(cik).replace(/\D/g, "").padStart(10, "0");
  const ua = process.env.SEC_USER_AGENT || "FinLensResearch/1.0 (https://github.com/sbonelomkhungo123-code/My-stock-app)";
  try {
    const r = await fetch(`https://data.sec.gov/submissions/CIK${cleanCik}.json`, {
      headers: { "User-Agent": ua, "Accept": "application/json" },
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
  } catch {
    return [];
  }
}

async function callGemini(prompt, systemInstruction, history) {
  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const contents = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      if (!h?.text) continue;
      contents.push({ role: h.role === "model" ? "model" : "user", parts: [{ text: String(h.text) }] });
    }
  }
  contents.push({ role: "user", parts: [{ text: prompt }] });

  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      tools: [{ google_search: {} }],
    }),
  });

  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `Gemini API error ${r.status}`);

  const cand = data?.candidates?.[0] || {};
  const text = (cand?.content?.parts || []).map(p => p.text || "").join("\n").trim();
  const gm = cand?.groundingMetadata || {};
  const webSources = (gm.groundingChunks || []).filter(c => c?.web?.uri).map(c => ({
    source: safeHost(c.web.uri), title: c.web.title || safeHost(c.web.uri), date: "", url: c.web.uri,
  }));

  return {
    text, model, webSources,
    searchQueries: gm.webSearchQueries || [],
    searchSuggestionHtml: gm.searchEntryPoint?.renderedContent || "",
  };
}

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const u = new URL(req.url, "http://localhost");
  const action = req.query?.action || u.searchParams.get("action") || "health";

  try {
    if (action === "health" || req.method === "GET") {
      return res.status(200).json({
        ok: true,
        geminiConfigured: !!process.env.GEMINI_API_KEY,
        model: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY environment variable is not set on Vercel." });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const stock = body.stock || {};

    if (action === "analyze") {
      if (!stock.ticker) return res.status(400).json({ error: "Missing stock ticker" });
      const secFilings = await fetchSecFilingsContext(body.cik || stock.cik);

      const sys = `You are an institutional equity research analyst for FinLens.
Rules:
1. Use web search to retrieve current filings, investor relations disclosures, proxy statements (DEF 14A), executive histories, competitor disclosures, and credible financial news.
2. NEVER fabricate sources, figures, management history, or achievements. If something cannot be verified, explicitly state "Could not be verified".
3. Evaluate business quality strictly independently of stock valuation. Do NOT assume a large or successful company has a wide moat.
4. For Management & Leadership, investigate the CEO, CFO, founder (if applicable), and board across their FULL career histories (including prior companies, failures, and capital allocation track record).
5. Tag key statements with prefixes: [FACT] (verified fact), [MGMT] (management statement), [3RD-PARTY] (third-party opinion), or [AI] (AI interpretation).
6. Output ONLY a single valid JSON block wrapped in \`\`\`json ... \`\`\` matching the requested schema.`;

      const prompt = `Conduct an independent investment research evaluation for ${stock.name || stock.ticker} (${stock.symbol || stock.ticker}, Exchange: ${stock.exchange || "Unknown"}).

Verified FinLens Financial Context:
${body.financialSummary || "No cached financial summary provided."}

Recent SEC Filings Retrieved:
${secFilings.length ? secFilings.map(f => `- ${f.form} | Filed: ${f.date} | Period: ${f.reportDate} | ${f.url}`).join("\n") : "None (use web search for official reports and investor relations)."}

Return JSON with this exact structure:
{
  "overallConclusion": "Concise independent business quality conclusion (separate from valuation)",
  "scores": { "businessQuality": 0, "economicMoat": 0, "management": 0, "capitalAllocation": 0, "competitivePosition": 0, "industryOutlook": 0, "longTermProspects": 0 },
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

      const ai = await callGemini(prompt, sys, []);
      const parsed = extractJsonBlock(ai.text);
      const seen = new Set(), sources = [];
      for (const item of [...secFilings, ...ai.webSources, ...(parsed?.citedSources || [])]) {
        if (!item?.url || seen.has(item.url)) continue;
        seen.add(item.url);
        sources.push({ source: item.source || safeHost(item.url), title: item.title || item.url, date: item.date || "", url: item.url });
      }
      return res.status(200).json({
        symbol: stock.symbol || stock.ticker,
        generatedAt: new Date().toISOString().slice(0, 10),
        model: ai.model,
        report: parsed,
        rawText: parsed ? "" : ai.text,
        sources,
        searchQueries: ai.searchQueries,
        searchSuggestionHtml: ai.searchSuggestionHtml,
      });
    }

    if (action === "chat") {
      const question = (body.question || "").trim();
      if (!question) return res.status(400).json({ error: "Empty question" });
      const secFilings = await fetchSecFilingsContext(body.cik || stock.cik);

      const sys = `You are FinLens's critical, evidence-based investment research assistant for ${stock.name || stock.ticker} (${stock.symbol || stock.ticker}).
- Use the provided FinLens financials, SEC filings, and live web search.
- Challenge weak assumptions or over-optimistic theses rather than simply agreeing with the user.
- Separate business quality from valuation.
- Tag statements with [FACT], [MGMT], [3RD-PARTY], or [AI], and cite sources with dates and links. Never fabricate figures or sources.`;

      const prompt = `Company: ${stock.name || stock.ticker} (${stock.symbol || stock.ticker})
Verified FinLens Financials:
${body.financialSummary || "None"}

AI Report Summary:
${body.reportSummary || "Not generated yet."}

Recent SEC Filings:
${secFilings.slice(0, 8).map(f => `- ${f.form} (${f.date}): ${f.url}`).join("\n") || "None"}

User Question: ${question}`;

      const ai = await callGemini(prompt, sys, body.history || []);
      return res.status(200).json({
        answer: ai.text,
        model: ai.model,
        sources: [...ai.webSources, ...secFilings.slice(0, 4)],
        searchSuggestionHtml: ai.searchSuggestionHtml,
      });
    }

    return res.status(404).json({ error: "Unknown action" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
};
