const DEFAULT_AI_URL = "https://my-stock-app-liard.vercel.app/api/API/ai";
let activeAiSubTab = "report";
let aiBusy = false;

function getAiEndpoint() {
  const saved = safeGet("finlens_ai_url_v1", "");
  return (saved || DEFAULT_AI_URL).trim();
}

function safeHref(u) {
  const s = String(u || "").trim();
  return (s.startsWith("https://") || s.startsWith("http://")) ? s : "#";
}

function formatAiProse(raw) {
  let html = esc(raw || "");
  html = html.replace(/\[FACT\]/g, '<span class="ai-tag ai-tag-fact">FACT</span>');
  html = html.replace(/\[MGMT\]/g, '<span class="ai-tag ai-tag-mgmt">MGMT</span>');
  html = html.replace(/\[3RD-PARTY\]/g, '<span class="ai-tag ai-tag-third">3RD-PARTY</span>');
  html = html.replace(/\[AI\]/g, '<span class="ai-tag ai-tag-ai">AI</span>');
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return html.replace(/\n/g, "<br>");
}

function buildFinancialSummaryForAi(stock, data) {
  if (!data || !data.years || !data.years.length) {
    return `Company: ${stock.name || stock.ticker} (${stock.symbol}). No cached financial statement JSON yet.`;
  }
  const yrs = data.years.slice(-5);
  const lines = [`Company: ${data.name || stock.name} (${stock.symbol}), Currency: ${data.currency}, Template: ${data.industryTemplate || "standard"}, SIC: ${data.sicDescription || "N/A"}`];
  for (const y of yrs) {
    lines.push(`- FY ${y}: Rev ${formatMoney(data.income?.revenue?.[y], data.currency)}, GrossProfit ${formatMoney(data.income?.grossProfit?.[y], data.currency)}, OpInc ${formatMoney(data.income?.opInc?.[y], data.currency)}, NetInc ${formatMoney(data.income?.netInc?.[y], data.currency)}, FCF ${formatMoney(data.cashflow?.fcf?.[y], data.currency)}, Cash ${formatMoney(data.balance?.cashAndStInv?.[y], data.currency)}, Debt ${formatMoney(data.balance?.debt?.[y], data.currency)}`);
  }
  const c5 = calcCagr(data.income?.revenue, data.years, 5);
  if (c5 != null) lines.push(`5Y Revenue CAGR: ${c5.toFixed(1)}%/yr`);
  if (data.cik) lines.push(`SEC CIK: ${data.cik}`);
  return lines.join("\n");
}

function scoreColorClass(n) {
  const v = Number(n);
  if (!isFinite(v)) return "";
  return v >= 7.5 ? "pos" : (v <= 4.5 ? "neg" : "warn");
}

async function runAiAnalysis(data, forceRefresh, onDone, onError) {
  if (aiBusy) return;
  aiBusy = true;
  const key = stockStorageKey(currentStock);
  try {
    const res = await fetch(`${getAiEndpoint()}?action=analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stock: currentStock,
        cik: data?.cik || "",
        financialSummary: buildFinancialSummaryForAi(currentStock, data),
        refresh: !!forceRefresh
      })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
    safeSet(`finlens_ai_report_v1_${key}`, json);
    aiBusy = false;
    onDone(json);
  } catch (e) {
    aiBusy = false;
    onError(e.message || "Request failed");
  }
}

function renderQualityBlocksHtml(sec, sc) {
  const bq = sec.businessQuality || {}, moat = sec.economicMoat || {};
  const renderList = arr => (arr || []).length ? `<ul class="ai-list">${arr.map(x => `<li>${formatAiProse(x)}</li>`).join("")}</ul>` : "";
  return `
    <div class="ai-block">
      <div class="ai-block-head"><h4>Business Quality Explanation</h4><span class="badge num">${esc(bq.score ?? sc.businessQuality ?? "—")}/10</span></div>
      ${bq.detailedNarrative ? `<p>${formatAiProse(bq.detailedNarrative)}</p>` : `<p>${formatAiProse(bq.summary)}</p>`}
      ${bq.revenueSources?.length ? `<div class="ai-sub">Main Revenue Sources</div>${renderList(bq.revenueSources)}` : ""}
      ${bq.strengths?.length ? `<div class="ai-sub">Strengths</div>${renderList(bq.strengths)}` : ""}
      ${bq.weaknesses?.length ? `<div class="ai-sub">Weaknesses</div>${renderList(bq.weaknesses)}` : ""}
    </div>
    <div class="ai-block">
      <div class="ai-block-head"><h4>Economic Moat &amp; Competitive Advantage</h4><span class="badge">${esc(moat.verdict || "Evaluated")} • ${esc(moat.score ?? sc.economicMoat ?? "—")}/10</span></div>
      ${moat.detailedNarrative ? `<p>${formatAiProse(moat.detailedNarrative)}</p>` : `<p>${formatAiProse(moat.summary)}</p>`}
      ${moat.factors ? `<div class="ai-factors-grid">${Object.entries(moat.factors).map(([k, v]) => `<div class="ai-factor"><span>${esc(k.replace(/([A-Z])/g, " $1"))}</span><div>${formatAiProse(v)}</div></div>`).join("")}</div>` : ""}
      ${moat.whatProtectsIt ? `<div class="ai-sub">What Protects the Moat</div><p>${formatAiProse(moat.whatProtectsIt)}</p>` : ""}
      ${moat.whatCouldDestroyIt ? `<div class="ai-sub">What Could Weaken or Destroy It</div><p>${formatAiProse(moat.whatCouldDestroyIt)}</p>` : ""}
    </div>`;
}

function renderManagementBlocksHtml(sec, sc) {
  const mgmt = sec.management || {}, ceo = mgmt.ceoDeepDive || {};
  return `
    <div class="ai-block">
      <div class="ai-block-head"><h4>CEO &amp; Leadership Track Record</h4><span class="badge num">${esc(mgmt.score ?? sc.management ?? "—")}/10</span></div>
      <p>${formatAiProse(mgmt.summary)}</p>
      ${(ceo.name || ceo.beforeJoiningCompany || ceo.atCurrentCompany) ? `
        <div class="ai-exec-card" style="border-color:rgba(59,130,246,0.4);">
          <strong>Current CEO: ${esc(ceo.name || "See filing")}${ceo.tenure ? ` (${esc(ceo.tenure)})` : ""}</strong>
          ${ceo.beforeJoiningCompany ? `<div class="ai-sub">Before Joining ${esc(currentStock.ticker)}</div><div>${formatAiProse(ceo.beforeJoiningCompany)}</div>` : ""}
          ${ceo.atCurrentCompany ? `<div class="ai-sub">Achievements &amp; Record at ${esc(currentStock.ticker)}</div><div>${formatAiProse(ceo.atCurrentCompany)}</div>` : ""}
        </div>` : ""}
      ${(mgmt.executives || []).map(ex => `<div class="ai-exec-card"><strong>${esc(ex.role)}: ${esc(ex.name)}</strong><div>${formatAiProse(ex.backgroundAndTrackRecord)}</div>${ex.achievementsAndFailures ? `<div style="margin-top:4px;color:var(--muted);">${formatAiProse(ex.achievementsAndFailures)}</div>` : ""}</div>`).join("")}
      ${mgmt.integrityAndTransparency ? `<div class="ai-sub">Integrity &amp; Transparency</div><p>${formatAiProse(mgmt.integrityAndTransparency)}</p>` : ""}
      ${mgmt.insiderOwnershipAndComp ? `<div class="ai-sub">Insider Ownership &amp; Compensation</div><p>${formatAiProse(mgmt.insiderOwnershipAndComp)}</p>` : ""}
      ${mgmt.strategicExecution ? `<div class="ai-sub">Strategic Execution</div><p>${formatAiProse(mgmt.strategicExecution)}</p>` : ""}
    </div>`;
}

function renderRisksBlocksHtml(sec) {
  const rsk = sec.risks || {};
  return `
    <div class="ai-block">
      <h4>Disclosed &amp; Future Risks Analysis</h4>
      ${rsk.disclosedInFilingsAndSpeeches?.length ? `<div class="ai-sub">Disclosed in Quarterly/Annual Reports &amp; Management Speeches</div><ul class="ai-list">${rsk.disclosedInFilingsAndSpeeches.map(x => `<li>${formatAiProse(x)}</li>`).join("")}</ul>` : ""}
      <div class="ai-sub">Short-Term Risks</div>
      ${(rsk.shortTerm || []).map(r => `<div class="ai-exec-card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><strong>${formatAiProse(r.risk)}</strong><span class="badge">Likelihood: ${esc(r.likelihood)} · Impact: ${esc(r.impact)}</span></div><div style="margin-top:4px;"><em>Warning signs:</em> ${formatAiProse(r.warningSigns)}</div><div><em>Consequences:</em> ${formatAiProse(r.consequences)}</div></div>`).join("")}
      <div class="ai-sub">Long-Term &amp; Future Structural Threats</div>
      ${(rsk.longTerm || []).map(r => `<div class="ai-exec-card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><strong>${formatAiProse(r.risk)}</strong><span class="badge">Likelihood: ${esc(r.likelihood)} · Impact: ${esc(r.impact)}</span></div><div style="margin-top:4px;"><em>Warning signs:</em> ${formatAiProse(r.warningSigns)}</div><div><em>Consequences:</em> ${formatAiProse(r.consequences)}</div></div>`).join("")}
    </div>`;
}

function renderAiSpotlightCard(mountEl, type, data) {
  if (!mountEl) return;
  const key = stockStorageKey(currentStock);
  const savedReport = safeGet(`finlens_ai_report_v1_${key}`, null);
  const titles = {
    quality: "🤖 AI Business Quality & Competitive Advantage Analysis",
    management: "🤖 AI CEO Past, Achievements & Leadership Analysis",
    risks: "🤖 AI Risk Analysis (Reports, Speeches & Future Threats)"
  };
  const btnLabels = {
    quality: "✨ Analyse Business Quality & Moat",
    management: "✨ Analyse CEO & Leadership History",
    risks: "✨ Analyse Disclosed & Future Risks"
  };

  let inner = "";
  if (savedReport?.report?.sections) {
    const rep = savedReport.report, sc = rep.scores || {}, sec = rep.sections || {};
    inner = type === "quality" ? renderQualityBlocksHtml(sec, sc) : (type === "management" ? renderManagementBlocksHtml(sec, sc) : renderRisksBlocksHtml(sec));
  } else if (savedReport?.rawText) {
    inner = `<div class="ai-block"><p>${formatAiProse(savedReport.rawText)}</p></div>`;
  } else {
    inner = `<div class="loading-msg" style="padding:14px;">Tap the button above to let Gemini analyse <strong>${esc(currentStock.name || currentStock.ticker)}</strong> using SEC filings, public reports, and recent commentary.</div>`;
  }

  mountEl.innerHTML = `
    <div class="card">
      <div class="controls-row">
        <h3 class="section-label">${titles[type]}</h3>
        <button class="primary-btn" id="spotAiBtn-${type}" ${aiBusy ? "disabled" : ""}>${aiBusy ? "⏳ Analysing..." : (savedReport ? "↻ Refresh AI" : btnLabels[type])}</button>
      </div>
      ${savedReport ? `<div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">Generated ${esc(savedReport.generatedAt)} • ${esc(savedReport.model || "Gemini")} • Independent of valuation</div>` : ""}
      <div id="spotAiErr-${type}" class="info-banner hidden" style="background:var(--red-soft);border-color:rgba(239,68,68,0.4);color:#fca5a5;"></div>
      ${inner}
    </div>`;

  document.getElementById(`spotAiBtn-${type}`).onclick = () => {
    const btn = document.getElementById(`spotAiBtn-${type}`);
    btn.disabled = true; btn.textContent = "⏳ Analysing...";
    runAiAnalysis(data, !!savedReport, () => renderActiveSection(data), msg => {
      renderAiSpotlightCard(mountEl, type, data);
      const err = document.getElementById(`spotAiErr-${type}`);
      if (err) { err.textContent = "Error: " + msg; err.classList.remove("hidden"); }
    });
  };
}

function renderSectionAiAnalyst(stage, data) {
  const key = stockStorageKey(currentStock);
  const savedReport = safeGet(`finlens_ai_report_v1_${key}`, null);
  const savedChat = safeGet(`finlens_ai_chat_v1_${key}`, []);

  stage.innerHTML = `
    <div class="card">
      <div class="controls-row">
        <div class="mini-pills">
          <button class="mini-pill ${activeAiSubTab === "report" ? "active" : ""}" data-aitab="report">📄 Research Report</button>
          <button class="mini-pill ${activeAiSubTab === "sources" ? "active" : ""}" data-aitab="sources">📚 Sources (${savedReport?.sources?.length || 0})</button>
          <button class="mini-pill ${activeAiSubTab === "chat" ? "active" : ""}" data-aitab="chat">💬 Research Chat (${savedChat.length})</button>
        </div>
        <button class="secondary-btn" id="aiSettingsToggle">⚙️ API</button>
      </div>
      <div id="aiSettingsBox" class="verify-card hidden" style="margin-top:0;margin-bottom:12px;">
        <div class="verify-title">⚙️ AI Backend Endpoint</div>
        <div class="field"><label>Backend API URL</label><input id="aiEndpointInput" type="url" value="${esc(getAiEndpoint())}" /></div>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center;">
          <button class="primary-btn" id="saveAiUrlBtn">Save</button>
          <button class="secondary-btn" id="testAiUrlBtn">Test Connection</button>
          <span id="aiUrlStatus" style="font-size:12px;color:var(--muted);"></span>
        </div>
      </div>
      <div id="aiBody"></div>
    </div>`;

  stage.querySelectorAll("[data-aitab]").forEach(b => { b.onclick = () => { activeAiSubTab = b.dataset.aitab; renderSectionAiAnalyst(stage, data); }; });
  document.getElementById("aiSettingsToggle").onclick = () => document.getElementById("aiSettingsBox").classList.toggle("hidden");
  document.getElementById("saveAiUrlBtn").onclick = () => { safeSet("finlens_ai_url_v1", document.getElementById("aiEndpointInput").value.trim() || DEFAULT_AI_URL); document.getElementById("aiUrlStatus").textContent = "Saved!"; };
  document.getElementById("testAiUrlBtn").onclick = async () => {
    const st = document.getElementById("aiUrlStatus"); st.textContent = "Testing...";
    try { const r = await fetch(`${getAiEndpoint()}?action=health`); const j = await r.json(); st.textContent = j.ok && j.geminiConfigured ? `Connected ✓ (${j.model})` : "Connected, key missing!"; } catch (e) { st.textContent = "Failed: " + e.message; }
  };

  const body = document.getElementById("aiBody");
  if (activeAiSubTab === "report") renderAiReportTab(body, stage, data, savedReport);
  else if (activeAiSubTab === "sources") renderAiSourcesTab(body, savedReport);
  else renderAiChatTab(body, stage, data, savedReport, savedChat);
}

function renderAiReportTab(body, stage, data, savedReport) {
  const headerBar = `
    <div class="controls-row" style="margin-bottom:12px;">
      <div style="font-size:12px;color:var(--muted);">${savedReport ? `Generated ${esc(savedReport.generatedAt)} • ${esc(savedReport.model || "Gemini")}` : `Full AI research report (populates Sections 4, 5, 6 & 7)`}</div>
      <button id="runAiAnalyzeBtn" class="primary-btn" ${aiBusy ? "disabled" : ""}>${aiBusy ? "⏳ Researching..." : (savedReport ? "↻ Refresh Report" : "✨ Generate Research Report")}</button>
    </div>
    <div id="aiReportErr" class="info-banner hidden" style="background:var(--red-soft);border-color:rgba(239,68,68,0.4);color:#fca5a5;"></div>`;

  if (!savedReport) {
    body.innerHTML = headerBar + `<div class="loading-msg">Tap <strong>Generate Research Report</strong> for a full evaluation of <strong>${esc(currentStock.name || currentStock.ticker)}</strong>.</div>`;
  } else if (savedReport.report) {
    const rep = savedReport.report, sc = rep.scores || {}, sec = rep.sections || {};
    const scoreItems = [["Business Quality", sc.businessQuality], ["Economic Moat", sc.economicMoat], ["Management", sc.management], ["Capital Alloc.", sc.capitalAllocation], ["Competitive Pos.", sc.competitivePosition], ["Industry", sc.industryOutlook], ["Long-Term", sc.longTermProspects]];
    const cap = sec.capitalAllocation || {}, comp = sec.competitivePosition || {}, ind = sec.industryOutlook || {}, ltp = sec.longTermProspects || {};
    body.innerHTML = headerBar + `
      <div class="info-banner">Scores measure business quality independently of valuation. <span class="ai-tag ai-tag-fact">FACT</span> <span class="ai-tag ai-tag-mgmt">MGMT</span> <span class="ai-tag ai-tag-third">3RD-PARTY</span> <span class="ai-tag ai-tag-ai">AI</span></div>
      <div class="stats-grid" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr));">${scoreItems.map(([l, v]) => `<div class="stat-box"><span>${esc(l)}</span><strong class="num ${scoreColorClass(v)}">${v != null ? `${esc(v)}/10` : "—"}</strong></div>`).join("")}</div>
      <div class="ai-block"><h4>9. Overall Research Conclusion</h4><p>${formatAiProse(rep.overallConclusion)}</p></div>
      ${renderQualityBlocksHtml(sec, sc)}
      ${renderManagementBlocksHtml(sec, sc)}
      <div class="ai-block"><div class="ai-block-head"><h4>4. Capital Allocation</h4><span class="badge num">${esc(cap.score ?? sc.capitalAllocation ?? "—")}/10</span></div><p>${formatAiProse(cap.summary)}</p>${cap.acquisitions ? `<div class="ai-sub">Acquisitions</div><p>${formatAiProse(cap.acquisitions)}</p>` : ""}${cap.buybacksAndDividends ? `<div class="ai-sub">Buybacks &amp; Dividends</div><p>${formatAiProse(cap.buybacksAndDividends)}</p>` : ""}${cap.reinvestment ? `<div class="ai-sub">Reinvestment</div><p>${formatAiProse(cap.reinvestment)}</p>` : ""}</div>
      <div class="ai-block"><div class="ai-block-head"><h4>5. Competitive Position</h4><span class="badge num">${esc(comp.score ?? sc.competitivePosition ?? "—")}/10</span></div><p>${formatAiProse(comp.summary)}</p>${(comp.competitors || []).map(c => `<div class="flag-item" style="align-items:flex-start;"><div><strong>${esc(c.name)}</strong><div>${formatAiProse(c.comparison)}</div></div></div>`).join("")}</div>
      <div class="ai-block"><div class="ai-block-head"><h4>6. Industry Outlook</h4><span class="badge">${esc(ind.trend || "Outlook")} • ${esc(ind.score ?? sc.industryOutlook ?? "—")}/10</span></div><p>${formatAiProse(ind.summary)}</p></div>
      ${renderRisksBlocksHtml(sec)}
      <div class="ai-block"><div class="ai-block-head"><h4>8. Long-Term Business Prospects</h4><span class="badge num">${esc(ltp.score ?? sc.longTermProspects ?? "—")}/10</span></div><p>${formatAiProse(ltp.summary)}</p></div>`;
  } else {
    body.innerHTML = headerBar + `<div class="ai-block"><p>${formatAiProse(savedReport.rawText)}</p></div>`;
  }

  document.getElementById("runAiAnalyzeBtn").onclick = () => {
    const btn = document.getElementById("runAiAnalyzeBtn");
    btn.disabled = true; btn.textContent = "⏳ Researching...";
    runAiAnalysis(data, !!savedReport, () => renderSectionAiAnalyst(stage, data), msg => {
      renderAiReportTab(body, stage, data, savedReport);
      const err = document.getElementById("aiReportErr");
      if (err) { err.textContent = "Analysis error: " + msg; err.classList.remove("hidden"); }
    });
  };
}

function renderAiSourcesTab(body, savedReport) {
  if (!savedReport || !(savedReport.sources || []).length) {
    body.innerHTML = `<div class="loading-msg">Generate a Research Report first to view verified SEC filings and web citations.</div>`;
    return;
  }
  body.innerHTML = `<div class="section-head"><h3 class="section-label">Retrieved Sources &amp; Citations (${savedReport.sources.length})</h3></div>${savedReport.sources.map(s => `<div class="flag-item" style="align-items:flex-start;"><div style="min-width:0;"><strong style="font-size:12px;color:#93c5fd;">${esc(s.source)}${s.date ? ` • ${esc(s.date)}` : ""}</strong><div style="word-break:break-word;">${esc(s.title)}</div></div><a class="secondary-btn" style="text-decoration:none;white-space:nowrap;" href="${esc(safeHref(s.url))}" target="_blank" rel="noopener">Open ↗</a></div>`).join("")}`;
}

function renderAiChatTab(body, stage, data, savedReport, savedChat) {
  const key = stockStorageKey(currentStock);
  const quickQs = ["Why does this company have a competitive advantage?", "What could destroy its moat?", "How has management performed historically?", "What is the strongest argument against investing in this company?"];
  body.innerHTML = `
    <div class="info-banner">Ask follow-up questions about <strong>${esc(currentStock.ticker)}</strong>. Uses retrieved SEC filings, financial statements &amp; web sources.</div>
    <div class="chips-wrap" style="margin-top:0;margin-bottom:10px;">${quickQs.map((q, i) => `<button class="chip" data-qq="${i}">${esc(q)}</button>`).join("")}</div>
    <div id="aiChatThread" class="ai-chat-thread">${!savedChat.length ? `<div class="loading-msg" style="padding:14px;">No messages yet. Tap a question above or type your own below.</div>` : savedChat.map(m => `<div class="ai-msg ${m.role === "user" ? "ai-msg-user" : "ai-msg-bot"}"><div class="ai-msg-role">${m.role === "user" ? "You" : "FinLens AI Analyst"}</div><div>${formatAiProse(m.text)}</div>${(m.sources || []).length ? `<div class="ai-msg-srcs">${m.sources.slice(0, 5).map(s => `<a href="${esc(safeHref(s.url))}" target="_blank" rel="noopener">${esc(s.source || s.title)} ↗</a>`).join(" ")}</div>` : ""}</div>`).join("")}</div>
    <div class="field" style="margin-top:10px;"><textarea id="aiChatInput" rows="2" placeholder="Ask about moat, CEO history, risks, or test your thesis..."></textarea></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;"><button id="clearAiChatBtn" class="secondary-btn">Clear Chat</button><button id="sendAiChatBtn" class="primary-btn">${aiBusy ? "Thinking..." : "Ask AI Analyst"}</button></div>`;

  body.querySelectorAll("[data-qq]").forEach(b => { b.onclick = () => { document.getElementById("aiChatInput").value = quickQs[parseInt(b.dataset.qq, 10)]; }; });
  document.getElementById("clearAiChatBtn").onclick = () => { safeSet(`finlens_ai_chat_v1_${key}`, []); renderSectionAiAnalyst(stage, data); };
  document.getElementById("sendAiChatBtn").onclick = async () => {
    if (aiBusy) return;
    const q = document.getElementById("aiChatInput").value.trim();
    if (!q) return;
    aiBusy = true;
    const historyPayload = savedChat.map(m => ({ role: m.role === "user" ? "user" : "model", text: m.text }));
    savedChat.push({ role: "user", text: q });
    safeSet(`finlens_ai_chat_v1_${key}`, savedChat);
    renderAiChatTab(body, stage, data, savedReport, savedChat);
    try {
      const res = await fetch(`${getAiEndpoint()}?action=chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: currentStock, cik: data?.cik || "", question: q, history: historyPayload, financialSummary: buildFinancialSummaryForAi(currentStock, data), reportSummary: savedReport?.report?.overallConclusion || "" })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      savedChat.push({ role: "model", text: json.answer, sources: json.sources || [] });
      safeSet(`finlens_ai_chat_v1_${key}`, savedChat);
    } catch (e) {
      savedChat.push({ role: "model", text: `Error: ${e.message}` });
      safeSet(`finlens_ai_chat_v1_${key}`, savedChat);
    } finally {
      aiBusy = false;
      renderSectionAiAnalyst(stage, data);
    }
  };
}
