/* Clinic OS View & Component Renderers (iPad Split-Ready + Mobile First) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderMarkdown(mdText, bundle) {
    if (!mdText) return "";
    const lines = String(mdText).replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let inList = false;

    function formatInline(line) {
      let out = esc(line);
      out = out.replace(/\[\[(drug|disease|case|pearl):([a-z0-9_]+)(?:\|([^\]]+))?\]\]/g, (_, type, id, label) => {
        let display = label || id;
        if (!label && bundle) {
          if (type === "drug" && bundle.drugs[id]) display = bundle.drugs[id].generic_name;
          if (type === "disease" && bundle.diseases[id]) display = bundle.diseases[id].title_en;
          if (type === "case" && bundle.cases[id]) display = bundle.cases[id].title_en;
          if (type === "pearl" && bundle.pearls[id]) display = bundle.pearls[id].title_en;
        }
        if (type === "drug") {
          return '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(id) + '">💊 ' + esc(display) + "</button>";
        }
        return '<button type="button" class="btn-outline sm" data-open-record="' + esc(type) + ":" + esc(id) + '">' + esc(display) + "</button>";
      });
      out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      out = out.replace(/`([^`]+)`/g, '<code class="mono">$1</code>');
      return out;
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        continue;
      }
      if (trimmed.startsWith("### ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<h4 dir="auto" style="margin:12px 0 6px;">' + formatInline(trimmed.slice(4)) + "</h4>";
      } else if (trimmed.startsWith("## ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<h3 dir="auto" style="margin:14px 0 6px;">' + formatInline(trimmed.slice(3)) + "</h3>";
      } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += '<li dir="auto">' + formatInline(trimmed.slice(2)) + "</li>";
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<p dir="auto">' + formatInline(trimmed) + "</p>";
      }
    }
    if (inList) html += "</ul>";
    return '<div class="md-body">' + html + "</div>";
  }

  function renderSafetyBadge(safetyResult) {
    if (!safetyResult || safetyResult.worstStatus === "safe") return "";
    if (safetyResult.worstStatus === "contraindicated") {
      const reasons = safetyResult.alerts.filter((a) => a.status === "contraindicated").map((a) => a.short).join(", ");
      return '<span class="badge danger">⛔ CONTRAINDICATED (' + esc(reasons) + ")</span>";
    }
    const reasons = safetyResult.alerts.map((a) => a.short).join(", ");
    return '<span class="badge warn">⚠️ CAUTION (' + esc(reasons) + ")</span>";
  }

  function renderAlternativeButtons(safetyResult) {
    if (!safetyResult || !safetyResult.safeAlternatives.length) return "";
    return (
      '<div class="badge-row" style="margin-top:8px;">' +
      '<span class="muted" style="font-size:0.78rem;font-weight:700;">Safe Alternative:</span>' +
      safetyResult.safeAlternatives.map((alt) =>
        '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(alt.id) + '">✅ ' +
        esc(alt.name) + (alt.brand ? " (" + esc(alt.brand) + ")" : "") +
        "</button>"
      ).join("") +
      "</div>"
    );
  }

  function renderMissingBundleNotice() {
    return (
      '<div class="alert-box info">' +
      "<h4>📦 Medical Library Bundle Ready for Phase 4</h4>" +
      "<p>The PWA shell, offline Service Worker, calculators, safety bar, and shift notes are active. " +
      "Once you upload the medical Markdown files into <code>content/</code>, GitHub Actions will automatically compile <code>docs/data/clinic_bundle.json</code> and populate all drugs, protocols, and cases here.</p>" +
      '<div class="badge-row" style="margin-top:8px;">' +
      '<button type="button" class="btn-primary sm" data-route="tools">🧮 Open Calculators</button>' +
      '<button type="button" class="btn-outline sm" data-route="notes">📝 Open Quick Notes</button>' +
      "</div></div>"
    );
  }

  /* ==================== HOME DASHBOARD ==================== */
  function renderHome(state) {
    const counts = state.bundle.meta.counts || { drugs: 0, diseases: 0, cases: 0, pearls: 0 };
    const criticalPearls = Object.values(state.bundle.pearls || {}).filter((p) => p.severity === "critical");
    const diseases = Object.values(state.bundle.diseases || {});
    const cases = Object.values(state.bundle.cases || {});

    let html = "";
    if (state.bundleMissing || counts.drugs === 0) {
      html += renderMissingBundleNotice();
    }

    html +=
      '<div class="page-header">' +
      '<div><h2>Clinic OS Dashboard</h2>' +
      '<p class="page-subtitle">Personal Offline Clinical Decision Support &amp; Egyptian Drug Reference</p></div>' +
      '<div class="badge-row">' +
      '<button type="button" class="btn-primary sm" data-route="tools">🧮 Calculators</button>' +
      '<button type="button" class="btn-outline sm" data-route="notes">📝 + Shift Note</button>' +
      "</div></div>";

    html +=
      '<div class="grid-4">' +
      '<div class="stat-card" data-route="diseases"><div class="stat-num">' + esc(counts.diseases) + '</div><div class="stat-lbl">📋 Diseases &amp; Protocols</div></div>' +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc(counts.drugs) + '</div><div class="stat-lbl">💊 Egyptian Drugs</div></div>' +
      '<div class="stat-card" data-route="cases"><div class="stat-num">' + esc(counts.cases) + '</div><div class="stat-lbl">🗂️ Cases &amp; Analyzed Rx</div></div>' +
      '<div class="stat-card" data-route="pearls"><div class="stat-num">' + esc(counts.pearls) + '</div><div class="stat-lbl">⚡ Clinical Pearls</div></div>' +
      "</div>";

    if (criticalPearls.length) {
      html += '<div class="section-title"><span>🚨 Critical ER &amp; Clinical Pearls</span><button type="button" class="btn-outline sm" data-route="pearls">View All</button></div>';
      html += '<div class="grid-2">' + criticalPearls.map((p) =>
        '<div class="card clickable danger-card" data-open-record="pearl:' + esc(p.id) + '">' +
        '<div class="badge-row"><span class="badge danger">CRITICAL PEARL</span></div>' +
        '<h3 style="margin:8px 0 4px;font-size:1rem;">' + esc(p.title_en) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.86rem;margin-bottom:6px;">' + esc(p.title_ar) + "</div>" +
        '<p dir="auto" style="margin:0;font-size:0.85rem;">' + esc(p.summary) + "</p>" +
        "</div>"
      ).join("") + "</div>";
    }

    if (diseases.length) {
      html += '<div class="section-title"><span>📋 Clinical Protocols</span><button type="button" class="btn-outline sm" data-route="diseases">All Protocols</button></div>';
      html += '<div class="grid-2">' + diseases.slice(0, 4).map((d) =>
        '<div class="card clickable" data-open-record="disease:' + esc(d.id) + '">' +
        '<div class="badge-row">' +
        (d.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
        (d.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
        "</div>" +
        '<h3 style="margin:8px 0 2px;font-size:1rem;">' + esc(d.title_en) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.85rem;">' + esc(d.title_ar) + "</div>" +
        "</div>"
      ).join("") + "</div>";
    }

    if (cases.length) {
      html += '<div class="section-title"><span>🗂️ Recent Cases &amp; Analyzed Rx</span><button type="button" class="btn-outline sm" data-route="cases">All Cases</button></div>';
      html += '<div class="grid-2">' + cases.slice(0, 4).map((c) =>
        '<div class="card clickable" data-open-record="case:' + esc(c.id) + '">' +
        '<div class="badge-row"><span class="badge case">' + esc(c.subtype === "analyzed_rx" ? "ANALYZED RX" : "CLINICAL CASE") + "</span></div>" +
        '<h3 style="margin:8px 0 2px;font-size:0.98rem;">' + esc(c.title_en) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.84rem;margin-bottom:6px;">' + esc(c.title_ar) + "</div>" +
        '<p dir="auto" class="muted" style="margin:0;font-size:0.82rem;">' + esc(c.assessment) + "</p>" +
        "</div>"
      ).join("") + "</div>";
    }

    return html;
  }

  /* ==================== INSTANT SEARCH RESULTS ==================== */
  function renderSearchResults(state) {
    const query = state.searchQuery;
    const typeFilter = state.uiFilters.searchType || "all";
    const results = ClinicOS.Search.searchIndex(query, state.bundle.search_index, typeFilter);

    let html =
      '<div class="page-header">' +
      '<div><h2>Search Results</h2><p class="page-subtitle">' +
      results.length + ' match(es) for "' + esc(query) + '"</p></div>' +
      '<button type="button" class="btn-outline sm" id="btnExitSearchView">✕ Close Search</button>' +
      "</div>";

    const filterDefs = [
      { key: "all", label: "All" },
      { key: "drug", label: "💊 Drugs" },
      { key: "disease", label: "📋 Diseases" },
      { key: "case", label: "🗂️ Cases" },
      { key: "pearl", label: "⚡ Pearls" }
    ];
    html += '<div class="filter-pills">' + filterDefs.map((f) =>
      '<button type="button" class="filter-pill ' + (typeFilter === f.key ? "active" : "") + '" data-search-filter="' + f.key + '">' + f.label + "</button>"
    ).join("") + "</div>";

    if (!results.length) {
      html += '<div class="card"><p class="muted" style="margin:0;">No matches found. Try searching by generic name, Egyptian brand (Arabic/English), or symptom.</p></div>';
      return html;
    }

    html += '<div class="grid-2">' + results.map((item) => {
      if (item.type === "drug") {
        const drug = state.bundle.drugs[item.id];
        const safety = ClinicOS.Safety.evaluateDrugSafety(drug, state.safetyFlags, state.bundle.drugs);
        const cardCls = safety.worstStatus === "contraindicated" ? "danger-card" : safety.worstStatus === "caution" ? "warn-card" : "";
        return (
          '<div class="card clickable ' + cardCls + '" data-open-drug="' + esc(item.id) + '">' +
          '<div class="badge-row"><span class="badge drug">DRUG</span>' + renderSafetyBadge(safety) + "</div>" +
          '<h3 style="margin:8px 0 2px;font-size:1rem;">' + esc(item.title) + "</h3>" +
          '<div class="muted" style="font-size:0.84rem;">' + esc(item.subtitle) + "</div>" +
          '<div class="rtl-text muted" style="font-size:0.83rem;margin-top:2px;">' + esc(item.arabic) + "</div>" +
          (safety.alerts.length ? '<div style="margin-top:6px;font-size:0.8rem;" dir="auto">' + esc(safety.alerts[0].reason) + "</div>" : "") +
          renderAlternativeButtons(safety) +
          "</div>"
        );
      }

      const typeBadgeCls = item.type === "disease" ? "disease" : item.type === "case" ? "case" : "pearl";
      return (
        '<div class="card clickable" data-open-record="' + esc(item.type) + ":" + esc(item.id) + '">' +
        '<div class="badge-row"><span class="badge ' + typeBadgeCls + '">' + esc(item.type.toUpperCase()) + "</span></div>" +
        '<h3 style="margin:8px 0 2px;font-size:1rem;">' + esc(item.title) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.84rem;">' + esc(item.arabic) + "</div>" +
        '<div class="muted" style="font-size:0.82rem;margin-top:4px;" dir="auto">' + esc(item.subtitle) + "</div>" +
        "</div>"
      );
    }).join("") + "</div>";

    return html;
  }

  /* ==================== DISEASES LIST & DETAIL ==================== */
  function renderDiseasesList(state) {
    const settingFilter = state.uiFilters.diseaseSetting || "all";
    const allDiseases = Object.values(state.bundle.diseases || {});
    const filtered = settingFilter === "all"
      ? allDiseases
      : allDiseases.filter((d) => (d.setting || []).includes(settingFilter));

    let html =
      '<div class="page-header"><div><h2>Diseases &amp; Clinical Protocols</h2>' +
      '<p class="page-subtitle">ER &amp; Outpatient management plans with live safety-checked drug links</p></div></div>';

    html += '<div class="filter-pills">' + ["all", "er", "outpatient", "icu"].map((s) =>
      '<button type="button" class="filter-pill ' + (settingFilter === s ? "active" : "") + '" data-disease-setting="' + s + '">' +
      (s === "all" ? "All Settings" : s.toUpperCase()) + "</button>"
    ).join("") + "</div>";

    if (!filtered.length) {
      html += state.bundleMissing ? renderMissingBundleNotice() : '<div class="card"><p class="muted">No protocols match this filter.</p></div>';
      return html;
    }

    html += '<div class="grid-2">' + filtered.map((d) =>
      '<div class="card clickable" data-open-record="disease:' + esc(d.id) + '">' +
      '<div class="badge-row">' +
      (d.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
      (d.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
      "</div>" +
      '<h3 style="margin:8px 0 3px;font-size:1.04rem;">' + esc(d.title_en) + "</h3>" +
      '<div class="rtl-text muted" style="font-size:0.88rem;margin-bottom:8px;">' + esc(d.title_ar) + "</div>" +
      '<div class="muted" style="font-size:0.8rem;">Red flags: ' + (d.red_flags || []).length +
      " • ER steps: " + ((d.protocols && d.protocols.er) || []).length +
      " • OPD steps: " + ((d.protocols && d.protocols.outpatient) || []).length + "</div>" +
      "</div>"
    ).join("") + "</div>";

    return html;
  }

  function renderProtocolStepCard(step, idx, state) {
    const drug = step.drug_id ? state.bundle.drugs[step.drug_id] : null;
    const safety = drug ? ClinicOS.Safety.evaluateDrugSafety(drug, state.safetyFlags, state.bundle.drugs) : null;
    const stepCls = safety && safety.worstStatus !== "safe" ? safety.worstStatus : "";
    const calc = drug && state.childWeightKg
      ? ClinicOS.Calculators.calcProtocolStepDose(step, drug, state.childWeightKg)
      : null;

    let html = '<div class="rx-step-card ' + stepCls + '">';
    html += '<div class="rx-step-top">';
    html += '<div class="badge-row"><span class="badge">Step ' + esc(step.step_order || (idx + 1)) + "</span>";
    if (step.role) html += '<strong dir="auto" style="font-size:0.9rem;">' + esc(step.role) + "</strong>";
    if (safety) html += renderSafetyBadge(safety);
    html += "</div>";

    if (drug) {
      const pillCls = safety && safety.worstStatus === "contraindicated" ? "danger" : "";
      html +=
        '<div class="badge-row">' +
        '<button type="button" class="drug-link-pill ' + pillCls + '" data-open-drug="' + esc(drug.id) + '">💊 ' +
        esc(step.preferred_brand ? step.preferred_brand + " (" + drug.generic_name + ")" : drug.generic_name) +
        "</button>" +
        '<button type="button" class="btn-outline sm" data-add-rx="' + esc(drug.id) + '" data-rx-brand="' + esc(step.preferred_brand || "") + '">+ Rx</button>' +
        "</div>";
    }
    html += "</div>";

    if (step.action) {
      html += '<p dir="auto" style="margin:8px 0 4px;font-weight:700;">' + esc(step.action) + "</p>";
    }
    if (step.preferred_formulation) {
      html += '<div class="muted" style="font-size:0.82rem;margin-top:4px;">Formulation: <strong class="mono">' + esc(step.preferred_formulation) + "</strong></div>";
    }
    if (step.clinical_note) {
      html += '<p dir="auto" style="margin:6px 0 0;font-size:0.88rem;">' + esc(step.clinical_note) + "</p>";
    }

    if (calc) {
      html +=
        '<div class="calc-inline-box">' +
        "👶 <strong>Auto-Dose for " + esc(calc.weightKg) + " kg:</strong> " +
        '<span class="mono" style="font-weight:800;">' + esc(calc.singleDoseMg) + " mg</span>" +
        (calc.singleDoseMl !== null ? ' = <span class="mono" style="font-weight:900;font-size:0.96rem;">' + esc(calc.singleDoseMl) + " ml</span>" : "") +
        (calc.frequency ? " (" + esc(calc.frequency) + ")" : "") +
        (calc.durationDays ? " × " + esc(calc.durationDays) + " days" : "") +
        (calc.formulationLabel ? ' <span class="muted">[' + esc(calc.formulationLabel) + "]</span>" : "") +
        (calc.warnings.length ? '<div style="color:var(--warn);margin-top:4px;">⚠️ ' + esc(calc.warnings.join(" ")) + "</div>" : "") +
        "</div>";
    } else if (step.calc_rule && !state.childWeightKg) {
      html += '<div class="muted" style="font-size:0.78rem;margin-top:6px;">💡 Enter child weight (kg) in the top Safety Bar to auto-calculate exact mg &amp; ml.</div>';
    }

    if (safety && safety.alerts.length) {
      html += '<div style="margin-top:8px;font-size:0.82rem;">' + safety.alerts.map((a) =>
        '<div style="color:' + (a.status === "contraindicated" ? "var(--danger)" : "var(--warn)") + ';" dir="auto">' +
        esc(a.icon + " " + a.label + ": " + a.reason) + "</div>"
      ).join("") + renderAlternativeButtons(safety) + "</div>";
    }

    html += "</div>";
    return html;
  }

  function renderDiseaseDetail(diseaseId, state) {
    const dis = state.bundle.diseases[diseaseId];
    if (!dis) {
      return '<div class="card"><p>Protocol not found.</p><button class="btn-outline" data-route="diseases">← Back</button></div>';
    }

    const erSteps = (dis.protocols && dis.protocols.er) || [];
    const opdSteps = (dis.protocols && dis.protocols.outpatient) || [];
    let activeTab = state.uiFilters.protocolTab[diseaseId];
    if (!activeTab) {
      activeTab = erSteps.length ? "er" : "outpatient";
    }

    let html =
      '<div class="page-header"><div>' +
      '<button type="button" class="btn-outline sm" data-route="diseases" style="margin-bottom:8px;">← All Diseases</button>' +
      "<h2>" + esc(dis.title_en) + "</h2>" +
      '<div class="rtl-text muted" style="font-size:0.96rem;margin-top:2px;">' + esc(dis.title_ar) + "</div>" +
      '</div><div class="badge-row">' +
      (dis.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
      (dis.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
      "</div></div>";

    if (dis.red_flags && dis.red_flags.length) {
      html +=
        '<div class="alert-box danger"><h4>🚨 Red Flags (Immediate Escalation / Admission)</h4><ul>' +
        dis.red_flags.map((rf) => '<li dir="auto">' + esc(rf) + "</li>").join("") +
        "</ul></div>";
    }

    html += '<div class="grid-2">';
    html +=
      '<div class="card"><h3 style="margin:0 0 8px;font-size:0.95rem;">🩺 Clinical Picture</h3><ul style="margin:0;padding-left:18px;">' +
      (dis.clinical_picture || []).map((c) => '<li dir="auto" style="margin-bottom:4px;font-size:0.88rem;">' + esc(c) + "</li>").join("") +
      "</ul></div>";

    if (dis.diagnosis) {
      html += '<div class="card"><h3 style="margin:0 0 8px;font-size:0.95rem;">🔎 Diagnosis &amp; Differential (DDx)</h3>';
      if (dis.diagnosis.clinical_clues && dis.diagnosis.clinical_clues.length) {
        html += '<div class="muted" style="font-size:0.78rem;font-weight:800;margin-bottom:4px;">KEY CLUES</div><ul style="margin:0 0 8px;padding-left:18px;">' +
          dis.diagnosis.clinical_clues.map((c) => '<li dir="auto" style="font-size:0.86rem;">' + esc(c) + "</li>").join("") + "</ul>";
      }
      if (dis.diagnosis.ddx && dis.diagnosis.ddx.length) {
        html += '<div class="muted" style="font-size:0.78rem;font-weight:800;margin-bottom:4px;">DIFFERENTIAL DIAGNOSIS</div><div class="badge-row">' +
          dis.diagnosis.ddx.map((x) => '<span class="badge">' + esc(x) + "</span>").join("") + "</div>";
      }
      html += "</div>";
    }
    html += "</div>";

    if (dis.investigations && dis.investigations.length) {
      html += '<div class="section-title">🧪 Investigations &amp; Interpretation</div>';
      html += '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Investigation</th><th>Clinical Interpretation</th></tr></thead><tbody>' +
        dis.investigations.map((inv) =>
          '<tr><td><strong>' + esc(inv.test) + '</strong></td><td dir="auto">' + esc(inv.interpretation) + "</td></tr>"
        ).join("") +
        "</tbody></table></div>";
    }

    html += '<div class="section-title">💊 Management Protocol &amp; Live Prescription</div>';
    html += '<div class="tabs-bar">' +
      '<button type="button" class="tab-btn ' + (activeTab === "er" ? "active" : "") + '" data-protocol-tab="' + esc(diseaseId) + ':er">🚑 ER Protocol (' + erSteps.length + ")</button>" +
      '<button type="button" class="tab-btn ' + (activeTab === "outpatient" ? "active" : "") + '" data-protocol-tab="' + esc(diseaseId) + ':outpatient">🏠 Outpatient Rx (' + opdSteps.length + ")</button>" +
      "</div>";

    const currentSteps = activeTab === "er" ? erSteps : opdSteps;
    if (!currentSteps.length) {
      html += '<div class="card"><p class="muted" style="margin:0;">No steps listed for this setting. Switch tabs to view the primary protocol.</p></div>';
    } else {
      html += currentSteps.map((step, idx) => renderProtocolStepCard(step, idx, state)).join("");
    }

    if (dis.body_md) {
      html += '<div class="section-title">📖 Detailed Clinical Notes</div>';
      html += '<div class="card">' + renderMarkdown(dis.body_md, state.bundle) + "</div>";
    }

    const bl = dis.backlinks || { cases: [], pearls: [] };
    if (bl.cases.length || bl.pearls.length) {
      html += '<div class="section-title">🔗 Connected Cases &amp; Pearls</div><div class="badge-row">';
      bl.cases.forEach((c) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="case:' + esc(c.id) + '">🗂️ ' + esc(c.title_en) + "</button>";
      });
      bl.pearls.forEach((p) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="pearl:' + esc(p.id) + '">⚡ ' + esc(p.title_en) + "</button>";
      });
      html += "</div>";
    }

    return html;
  }

  /* ==================== DRUGS LIBRARY & LIVE DRAWER ==================== */
  function renderDrugsList(state) {
    const classFilter = state.uiFilters.drugClass || "all";
    const allDrugs = Object.values(state.bundle.drugs || {});
    const categories = ["all", "NSAID", "Analgesic", "Antibiotic", "Cardio", "GI", "Respiratory"];

    const filtered = classFilter === "all"
      ? allDrugs
      : allDrugs.filter((d) => {
          const hay = (d.drug_class + " " + (d.tags || []).join(" ")).toLowerCase();
          return hay.includes(classFilter.toLowerCase());
        });

    let html =
      '<div class="page-header"><div><h2>Egyptian Drug Library</h2>' +
      '<p class="page-subtitle">Tap any drug for brands, dosing, IV compatibility, safety alerts &amp; backlinks</p></div></div>';

    html += '<div class="filter-pills">' + categories.map((cat) =>
      '<button type="button" class="filter-pill ' + (classFilter === cat ? "active" : "") + '" data-drug-class="' + esc(cat) + '">' +
      (cat === "all" ? "All (" + allDrugs.length + ")" : esc(cat)) + "</button>"
    ).join("") + "</div>";

    if (!filtered.length) {
      html += state.bundleMissing ? renderMissingBundleNotice() : '<div class="card"><p class="muted">No drugs match this filter.</p></div>';
      return html;
    }

    html += '<div class="grid-3">' + filtered.map((d) => {
      const safety = ClinicOS.Safety.evaluateDrugSafety(d, state.safetyFlags, state.bundle.drugs);
      const fatalWarn = ClinicOS.Safety.hasFatalRouteWarning(d);
      const cardCls = safety.worstStatus === "contraindicated" ? "danger-card" : safety.worstStatus === "caution" ? "warn-card" : "";
      const brandsStr = (d.egyptian_brands || []).map((b) => b.name).join(" • ");

      return (
        '<div class="card clickable ' + cardCls + '" data-open-drug="' + esc(d.id) + '">' +
        '<div class="badge-row">' +
        '<span class="badge drug">' + esc(d.drug_class) + "</span>" +
        renderSafetyBadge(safety) +
        (fatalWarn.length ? '<span class="badge danger">⚠️ Route Alert</span>' : "") +
        "</div>" +
        '<h3 style="margin:8px 0 2px;font-size:1rem;">' + esc(d.generic_name) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.84rem;">' + esc(d.arabic_name) + "</div>" +
        '<div style="font-size:0.82rem;margin-top:6px;"><strong>EG Brands:</strong> ' + esc(brandsStr) + "</div>" +
        renderAlternativeButtons(safety) +
        "</div>"
      );
    }).join("") + "</div>";

    return html;
  }

  function renderDrugDrawerContent(drugId, state) {
    const drug = state.bundle.drugs[drugId];
    if (!drug) return '<p class="muted">Drug not found.</p>';

    const safety = ClinicOS.Safety.evaluateDrugSafety(drug, state.safetyFlags, state.bundle.drugs);
    const fatalRoutes = ClinicOS.Safety.hasFatalRouteWarning(drug);

    let html = "";

    html +=
      '<div class="badge-row" style="margin-bottom:10px;">' +
      '<span class="badge drug">' + esc(drug.drug_class) + "</span>" +
      renderSafetyBadge(safety) +
      "</div>" +
      '<div class="rtl-text" style="font-size:0.96rem;font-weight:700;margin-bottom:10px;">' + esc(drug.arabic_name) + "</div>";

    if (safety.alerts.length) {
      const boxCls = safety.worstStatus === "contraindicated" ? "danger" : "warn";
      html += '<div class="alert-box ' + boxCls + '"><h4>' +
        (boxCls === "danger" ? "⛔ CONTRAINDICATED FOR ACTIVE PATIENT PROFILE" : "⚠️ USE WITH CAUTION") +
        "</h4><ul>" +
        safety.alerts.map((a) => '<li dir="auto"><strong>' + esc(a.icon + " " + a.label) + ":</strong> " + esc(a.reason) + "</li>").join("") +
        "</ul>" + renderAlternativeButtons(safety) + "</div>";
    }

    if (fatalRoutes.length) {
      html += '<div class="alert-box danger"><h4>☠️ Critical Route Warning</h4><ul>' +
        fatalRoutes.map((w) =>
          '<li dir="auto"><strong>NO ' + esc(w.route) + "</strong> (" + esc(w.formLabel) + "): " + esc(w.reason) + "</li>"
        ).join("") + "</ul></div>";
    }

    html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">🇪🇬 Egyptian Brands &amp; Direct Alternatives</h4><div class="badge-row">' +
      (drug.egyptian_brands || []).map((b) =>
        '<span class="badge ' + (b.is_primary ? "drug" : "") + '">' + esc(b.name) +
        (b.arabic ? " — " + esc(b.arabic) : "") +
        (b.salt_note ? " (" + esc(b.salt_note) + ")" : "") +
        "</span>"
      ).join("") + "</div></div>";

    html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">💉 Formulations &amp; Routes</h4>' +
      '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Formulation</th><th>Routes</th><th>Conc.</th></tr></thead><tbody>' +
      (drug.formulations || []).map((f) => {
        const conc = ClinicOS.Calculators.getMgPerMl(f);
        return (
          "<tr><td><strong>" + esc(f.label) + "</strong></td>" +
          "<td>" + esc((f.allowed_routes || []).join(", ")) + "</td>" +
          '<td class="mono">' + (conc ? esc(ClinicOS.Calculators.roundSmart(conc, 2)) + " mg/ml" : "—") + "</td></tr>"
        );
      }).join("") +
      "</tbody></table></div>";

    if (drug.iv_compatibility) {
      const iv = drug.iv_compatibility;
      html +=
        '<div style="margin-top:8px;font-size:0.84rem;" class="badge-row">' +
        '<span class="badge ' + (iv.ns_09 ? "safe" : "danger") + '">NS 0.9%: ' + (iv.ns_09 ? "Compatible" : "No") + "</span>" +
        '<span class="badge ' + (iv.ringer ? "safe" : "danger") + '">Ringer: ' + (iv.ringer ? "Compatible" : "No") + "</span>" +
        '<span dir="auto" class="muted">' + esc(iv.notes || "") + "</span>" +
        "</div>";
    }
    html += "</div>";

    const adult = drug.dosing && drug.dosing.adult ? drug.dosing.adult : {};
    const peds = drug.dosing && drug.dosing.pediatric ? drug.dosing.pediatric : {};
    html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">📏 Dosing</h4>';
    html += '<p style="margin:0 0 6px;font-size:0.88rem;"><strong>Adult:</strong> <span dir="auto">' + esc(adult.standard || "—") + "</span></p>";
    if (adult.max_daily_mg || adult.max_duration_days) {
      html += '<div class="badge-row" style="margin-bottom:8px;">' +
        (adult.max_daily_mg ? '<span class="badge warn">Max/day: ' + esc(adult.max_daily_mg) + " mg</span>" : "") +
        (adult.max_duration_days ? '<span class="badge warn">Max duration: ' + esc(adult.max_duration_days) + " days</span>" : "") +
        "</div>";
    }

    html += '<p style="margin:0;font-size:0.88rem;"><strong>Pediatric:</strong> ' +
      (peds.allowed
        ? '<span class="badge safe">Allowed</span> '
        : '<span class="badge danger">NOT ALLOWED</span> ') +
      '<span dir="auto">' + esc(peds.notes || (peds.mg_per_kg_dose ? peds.mg_per_kg_dose + " mg/kg/dose" : "")) + "</span></p>";

    if (peds.allowed && state.childWeightKg && (peds.mg_per_kg_dose || peds.mg_per_kg_day_min)) {
      const liquidForm = (drug.formulations || []).find((f) => ClinicOS.Calculators.getMgPerMl(f) !== null);
      const calc = ClinicOS.Calculators.calcPediatricDose({
        weightKg: state.childWeightKg,
        mgPerKg: peds.mg_per_kg_dose || peds.mg_per_kg_day_min,
        isPerDay: Boolean(!peds.mg_per_kg_dose && peds.mg_per_kg_day_min),
        dividedDoses: peds.divided_doses || 1,
        mgPerMl: liquidForm ? ClinicOS.Calculators.getMgPerMl(liquidForm) : null,
        maxSingleMg: peds.max_single_mg || null,
        maxDailyMg: peds.max_daily_mg || null
      });
      if (calc) {
        html +=
          '<div class="calc-inline-box">' +
          "👶 <strong>Live Dose for " + esc(calc.weightKg) + " kg:</strong> " +
          '<span class="mono" style="font-weight:900;">' + esc(calc.singleDoseMg) + " mg</span>" +
          (calc.singleDoseMl !== null ? ' → <span class="mono" style="font-weight:900;">' + esc(calc.singleDoseMl) + " ml</span> (" + esc(liquidForm.label) + ")" : "") +
          (calc.warnings.length ? '<div style="color:var(--warn);margin-top:4px;">⚠️ ' + esc(calc.warnings.join(" ")) + "</div>" : "") +
          "</div>";
      }
    }
    html += "</div>";

    if (drug.common_side_effects && drug.common_side_effects.length) {
      html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">⚡ Side Effects &amp; Clinical Management</h4><ul style="margin:0;padding-left:18px;">' +
        drug.common_side_effects.map((se) =>
          '<li dir="auto" style="margin-bottom:4px;font-size:0.86rem;"><strong>' + esc(se.effect) + "</strong>" +
          (se.management ? " — " + esc(se.management) : "") + "</li>"
        ).join("") + "</ul></div>";
    }

    html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">🛡️ Patient Safety Matrix</h4><div class="badge-row">';
    Object.keys(ClinicOS.Safety.FLAG_META).forEach((k) => {
      const info = drug.safety_flags && drug.safety_flags[k];
      if (!info) return;
      const meta = ClinicOS.Safety.FLAG_META[k];
      const cls = info.status === "contraindicated" ? "danger" : info.status === "caution" ? "warn" : "safe";
      html += '<span class="badge ' + cls + '" title="' + esc(info.reason || "Safe") + '">' +
        esc(meta.icon + " " + meta.short + ": " + info.status.toUpperCase()) + "</span>";
    });
    html += "</div></div>";

    if (drug.body_md) {
      html += '<div class="card" style="margin-bottom:10px;"><h4 style="margin:0 0 6px;">📖 Clinical Notes</h4>' +
        renderMarkdown(drug.body_md, state.bundle) + "</div>";
    }

    const bl = drug.backlinks || { diseases: [], cases: [], pearls: [], alternative_for: [] };
    const totalBl = bl.diseases.length + bl.cases.length + bl.pearls.length + bl.alternative_for.length;
    html += '<div class="card"><h4 style="margin:0 0 8px;">🔗 Bidirectional Backlinks (' + totalBl + ")</h4>";
    if (!totalBl) {
      html += '<p class="muted" style="margin:0;font-size:0.84rem;">No protocols or cases linked to this drug yet.</p>';
    } else {
      if (bl.diseases.length) {
        html += '<div class="muted" style="font-size:0.75rem;font-weight:800;margin:6px 0 4px;">USED IN PROTOCOLS</div><div class="badge-row">' +
          bl.diseases.map((d) => '<button type="button" class="btn-outline sm" data-open-record="disease:' + esc(d.id) + '">📋 ' + esc(d.title_en) + " (" + esc(d.context.toUpperCase()) + ")</button>").join("") +
          "</div>";
      }
      if (bl.cases.length) {
        html += '<div class="muted" style="font-size:0.75rem;font-weight:800;margin:8px 0 4px;">MENTIONED IN CASES / RX</div><div class="badge-row">' +
          bl.cases.map((c) => '<button type="button" class="btn-outline sm" data-open-record="case:' + esc(c.id) + '">🗂️ ' + esc(c.title_en) + "</button>").join("") +
          "</div>";
      }
      if (bl.pearls.length) {
        html += '<div class="muted" style="font-size:0.75rem;font-weight:800;margin:8px 0 4px;">RELATED PEARLS</div><div class="badge-row">' +
          bl.pearls.map((p) => '<button type="button" class="btn-outline sm" data-open-record="pearl:' + esc(p.id) + '">⚡ ' + esc(p.title_en) + "</button>").join("") +
          "</div>";
      }
      if (bl.alternative_for.length) {
        html += '<div class="muted" style="font-size:0.75rem;font-weight:800;margin:8px 0 4px;">SAFE ALTERNATIVE FOR</div><div class="badge-row">' +
          bl.alternative_for.map((a) => '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(a.id) + '">↔ ' + esc(a.title_en) + " (" + esc(a.context) + ")</button>").join("") +
          "</div>";
      }
    }
    html += "</div>";

    return html;
  }

  /* ==================== CASES & ANALYZED RX ==================== */
  function renderCasesList(state) {
    const subFilter = state.uiFilters.caseSubtype || "all";
    const allCases = Object.values(state.bundle.cases || {});
    const filtered = subFilter === "all" ? allCases : allCases.filter((c) => c.subtype === subFilter);

    let html =
      '<div class="page-header"><div><h2>Cases &amp; Analyzed Prescriptions</h2>' +
      '<p class="page-subtitle">Real clinical encounters and dissected Egyptian prescriptions linked to your drug library</p></div></div>';

    html += '<div class="filter-pills">' + [
      { k: "all", l: "All (" + allCases.length + ")" },
      { k: "clinical_case", l: "🩺 Clinical Cases" },
      { k: "analyzed_rx", l: "📜 Analyzed Rx" }
    ].map((f) =>
      '<button type="button" class="filter-pill ' + (subFilter === f.k ? "active" : "") + '" data-case-subtype="' + f.k + '">' + f.l + "</button>"
    ).join("") + "</div>";

    if (!filtered.length) {
      html += state.bundleMissing ? renderMissingBundleNotice() : '<div class="card"><p class="muted">No cases match this filter.</p></div>';
      return html;
    }

    html += '<div class="grid-2">' + filtered.map((c) =>
      '<div class="card clickable" data-open-record="case:' + esc(c.id) + '">' +
      '<div class="badge-row"><span class="badge case">' + esc(c.subtype === "analyzed_rx" ? "ANALYZED RX" : "CLINICAL CASE") + "</span>" +
      (c.patient && c.patient.age ? '<span class="badge">' + esc(c.patient.age) + "</span>" : "") +
      "</div>" +
      '<h3 style="margin:8px 0 2px;font-size:1.02rem;">' + esc(c.title_en) + "</h3>" +
      '<div class="rtl-text muted" style="font-size:0.86rem;margin-bottom:6px;">' + esc(c.title_ar) + "</div>" +
      '<p dir="auto" style="margin:0;font-size:0.84rem;"><strong>Assessment:</strong> ' + esc(c.assessment) + "</p>" +
      "</div>"
    ).join("") + "</div>";

    return html;
  }

  function renderCaseDetail(caseId, state) {
    const c = state.bundle.cases[caseId];
    if (!c) {
      return '<div class="card"><p>Case not found.</p><button class="btn-outline" data-route="cases">← Back</button></div>';
    }

    const pt = c.patient || {};
    let html =
      '<div class="page-header"><div>' +
      '<button type="button" class="btn-outline sm" data-route="cases" style="margin-bottom:8px;">← All Cases</button>' +
      "<h2>" + esc(c.title_en) + "</h2>" +
      '<div class="rtl-text muted" style="font-size:0.95rem;margin-top:2px;">' + esc(c.title_ar) + "</div>" +
      '</div><div class="badge-row"><span class="badge case">' + esc(c.subtype === "analyzed_rx" ? "ANALYZED RX" : "CLINICAL CASE") + "</span>";

    if ((pt.safety_flags && pt.safety_flags.length) || pt.weight_kg) {
      html += '<button type="button" class="btn-primary sm" data-apply-case-profile="' + esc(c.id) + '">🛡️ Load Patient Safety Profile</button>';
    }
    html += "</div></div>";

    html += '<div class="grid-2">';
    html += '<div class="card"><h3 style="margin:0 0 8px;font-size:0.95rem;">👤 Presentation</h3>';
    if (pt.age || pt.weight_kg || pt.setting) {
      html += '<div class="badge-row" style="margin-bottom:8px;">' +
        (pt.age ? '<span class="badge">Age: ' + esc(pt.age) + "</span>" : "") +
        (pt.weight_kg ? '<span class="badge disease">Weight: ' + esc(pt.weight_kg) + " kg</span>" : "") +
        (pt.setting ? '<span class="badge">' + esc(pt.setting) + "</span>" : "") +
        "</div>";
    }
    if (Array.isArray(c.presentation)) {
      html += '<ul style="margin:0;padding-left:18px;">' + c.presentation.map((p) => '<li dir="auto">' + esc(p) + "</li>").join("") + "</ul>";
    } else {
      html += '<p dir="auto" style="margin:0;font-size:0.9rem;">' + esc(c.presentation) + "</p>";
    }
    html += "</div>";

    html += '<div class="card"><h3 style="margin:0 0 8px;font-size:0.95rem;">🎯 Clinical Assessment</h3>' +
      '<p dir="auto" style="margin:0 0 10px;font-size:0.92rem;font-weight:700;">' + esc(c.assessment) + "</p>";
    if (c.linked_diseases && c.linked_diseases.length) {
      html += '<div class="badge-row">' + c.linked_diseases.map((did) => {
        const d = state.bundle.diseases[did];
        return '<button type="button" class="btn-outline sm" data-open-record="disease:' + esc(did) + '">📋 ' + esc(d ? d.title_en : did) + "</button>";
      }).join("") + "</div>";
    }
    html += "</div></div>";

    if (c.labs && c.labs.length) {
      html += '<div class="section-title">🧪 Labs &amp; Vitals</div>';
      html += '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Test / Vital</th><th>Value</th><th>Interpretation</th></tr></thead><tbody>' +
        c.labs.map((l) =>
          "<tr><td><strong>" + esc(l.name) + '</strong></td><td class="mono">' + esc(l.value) + '</td><td dir="auto">' + esc(l.note || "") + "</td></tr>"
        ).join("") + "</tbody></table></div>";
    }

    if (c.prescription && c.prescription.length) {
      html += '<div class="section-title">💊 Analyzed Prescription / Regimen</div>';
      html += c.prescription.map((item, idx) => {
        const drug = state.bundle.drugs[item.drug_id];
        const safety = drug ? ClinicOS.Safety.evaluateDrugSafety(drug, state.safetyFlags, state.bundle.drugs) : null;
        const stepCls = safety && safety.worstStatus !== "safe" ? safety.worstStatus : "";
        return (
          '<div class="rx-step-card ' + stepCls + '">' +
          '<div class="rx-step-top">' +
          '<div class="badge-row"><span class="badge">' + (idx + 1) + "</span>" +
          (drug
            ? '<button type="button" class="drug-link-pill" data-open-drug="' + esc(drug.id) + '">💊 ' + esc(item.brand ? item.brand + " — " + drug.generic_name : drug.generic_name) + "</button>"
            : "<strong>" + esc(item.drug_id) + "</strong>") +
          (safety ? renderSafetyBadge(safety) : "") +
          "</div>" +
          (drug ? '<button type="button" class="btn-outline sm" data-add-rx="' + esc(drug.id) + '" data-rx-brand="' + esc(item.brand || "") + '">+ Rx Check</button>' : "") +
          "</div>" +
          (item.dose_note ? '<p dir="auto" style="margin:8px 0 2px;font-weight:700;font-size:0.88rem;">' + esc(item.dose_note) + "</p>" : "") +
          (item.rationale ? '<p dir="auto" class="muted" style="margin:2px 0 0;font-size:0.84rem;">' + esc(item.rationale) + "</p>" : "") +
          (safety ? renderAlternativeButtons(safety) : "") +
          "</div>"
        );
      }).join("");
    }

    if (c.body_md) {
      html += '<div class="section-title">📖 Case Walkthrough &amp; Key Takeaways</div>';
      html += '<div class="card">' + renderMarkdown(c.body_md, state.bundle) + "</div>";
    }

    return html;
  }

  /* ==================== PEARLS ==================== */
  function renderPearlsList(state) {
    const pearls = Object.values(state.bundle.pearls || {});
    let html =
      '<div class="page-header"><div><h2>Clinical Pearls &amp; Safety Rules</h2>' +
      '<p class="page-subtitle">High-yield ER &amp; outpatient rules, unit conversions, and hard bans</p></div></div>';

    if (!pearls.length) {
      html += state.bundleMissing ? renderMissingBundleNotice() : '<div class="card"><p class="muted">No pearls added yet.</p></div>';
      return html;
    }

    html += '<div class="grid-2">' + pearls.map((p) => {
      const cls = p.severity === "critical" ? "danger-card" : p.severity === "warning" ? "warn-card" : "";
      const bCls = p.severity === "critical" ? "danger" : p.severity === "warning" ? "warn" : "pearl";
      return (
        '<div class="card clickable ' + cls + '" data-open-record="pearl:' + esc(p.id) + '">' +
        '<div class="badge-row"><span class="badge ' + bCls + '">' + esc(p.severity.toUpperCase()) + "</span></div>" +
        '<h3 style="margin:8px 0 2px;font-size:1.02rem;">' + esc(p.title_en) + "</h3>" +
        '<div class="rtl-text muted" style="font-size:0.86rem;margin-bottom:6px;">' + esc(p.title_ar) + "</div>" +
        '<p dir="auto" style="margin:0;font-size:0.86rem;">' + esc(p.summary) + "</p>" +
        "</div>"
      );
    }).join("") + "</div>";

    return html;
  }

  function renderPearlDetail(pearlId, state) {
    const p = state.bundle.pearls[pearlId];
    if (!p) return '<div class="card"><p>Pearl not found.</p><button class="btn-outline" data-route="pearls">← Back</button></div>';

    const bCls = p.severity === "critical" ? "danger" : p.severity === "warning" ? "warn" : "pearl";
    let html =
      '<div class="page-header"><div>' +
      '<button type="button" class="btn-outline sm" data-route="pearls" style="margin-bottom:8px;">← All Pearls</button>' +
      "<h2>" + esc(p.title_en) + "</h2>" +
      '<div class="rtl-text muted" style="font-size:0.95rem;">' + esc(p.title_ar) + "</div>" +
      '</div><span class="badge ' + bCls + '">' + esc(p.severity.toUpperCase()) + "</span></div>";

    html += '<div class="alert-box ' + (p.severity === "critical" ? "danger" : p.severity === "warning" ? "warn" : "info") + '">' +
      '<p dir="auto" style="margin:0;font-weight:700;">' + esc(p.summary) + "</p></div>";

    if (p.body_md) {
      html += '<div class="card" style="margin-bottom:12px;">' + renderMarkdown(p.body_md, state.bundle) + "</div>";
    }

    const bl = p.backlinks || { drugs: [], diseases: [], cases: [] };
    if (bl.drugs.length || bl.diseases.length) {
      html += '<div class="section-title">🔗 Related Drugs &amp; Protocols</div><div class="badge-row">';
      bl.drugs.forEach((d) => {
        html += '<button type="button" class="drug-link-pill" data-open-drug="' + esc(d.id) + '">💊 ' + esc(d.title_en) + "</button>";
      });
      bl.diseases.forEach((dis) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="disease:' + esc(dis.id) + '">📋 ' + esc(dis.title_en) + "</button>";
      });
      html += "</div>";
    }
    return html;
  }

  /* ==================== POINT-OF-CARE TOOLS (CALCULATORS + RX CHECK) ==================== */
  function renderTools(state) {
    const drugs = Object.values(state.bundle.drugs || {});
    const pedsDrugs = drugs.filter((d) => d.dosing && d.dosing.pediatric && d.dosing.pediatric.allowed);
    const injectableDrugs = drugs.filter((d) =>
      (d.formulations || []).some((f) =>
        (f.allowed_routes || []).some((r) => r.toUpperCase().startsWith("IV") || r.toUpperCase() === "IM")
      )
    );

    const audit = ClinicOS.Safety.auditPrescription(state.rxScratchpad, state.bundle.drugs, state.safetyFlags);

    let html =
      '<div class="page-header"><div><h2>Point-of-Care Clinical Tools</h2>' +
      '<p class="page-subtitle">100% Offline Deterministic Calculators &amp; Prescription Safety Checker (0 AI Tokens)</p></div></div>';

    html +=
      '<div class="card" style="margin-bottom:14px;">' +
      '<h3 style="margin:0 0 10px;">👶 Pediatric Dose Calculator (mg/kg → ml)</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="pedsCalcDrug">Library Drug (Optional)</label>' +
      '<select id="pedsCalcDrug"><option value="">— Custom / Manual Entry —</option>' +
      pedsDrugs.map((d) => {
        const brand = d.egyptian_brands && d.egyptian_brands[0] ? " (" + d.egyptian_brands[0].name + ")" : "";
        return '<option value="' + esc(d.id) + '">' + esc(d.generic_name + brand) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="field"><label for="pedsCalcWeight">Weight (kg)</label>' +
      '<input type="number" id="pedsCalcWeight" step="0.5" min="1" max="120" value="' + esc(state.childWeightKg || "") + '" placeholder="e.g. 30"></div>' +
      '<div class="field"><label for="pedsCalcMgKg">Dose (mg/kg/dose)</label>' +
      '<input type="number" id="pedsCalcMgKg" step="0.5" min="0.1" placeholder="e.g. 15"></div>' +
      '<div class="field"><label for="pedsCalcStrength">Syrup Strength (mg)</label>' +
      '<input type="number" id="pedsCalcStrength" step="1" placeholder="e.g. 160 or 200"></div>' +
      '<div class="field"><label for="pedsCalcVol">Per Volume (ml)</label>' +
      '<input type="number" id="pedsCalcVol" step="0.5" value="5" placeholder="5"></div>' +
      "</div>" +
      '<div id="pedsCalcOutput" class="calc-result-box"><span class="muted">Select a drug or enter weight &amp; mg/kg to calculate instantly.</span></div>' +
      "</div>";

    html +=
      '<div class="card" style="margin-bottom:14px;">' +
      '<h3 style="margin:0 0 10px;">💉 Emergency Injection Calculator (mg ↔ ml)</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="injCalcDrug">Library Ampoule (Optional)</label>' +
      '<select id="injCalcDrug"><option value="">— Custom Ampoule —</option>' +
      injectableDrugs.map((d) => {
        const amp = (d.formulations || []).find((f) => ClinicOS.Calculators.getMgPerMl(f) !== null);
        const brand = d.egyptian_brands && d.egyptian_brands[0] ? d.egyptian_brands[0].name : d.generic_name;
        return '<option value="' + esc(d.id) + '">' + esc(brand + " — " + (amp ? amp.label : d.generic_name)) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="field"><label for="injCalcMode">Conversion Mode</label>' +
      '<select id="injCalcMode"><option value="mg_to_ml">Desired Dose (mg) → Draw (ml)</option><option value="ml_to_mg">Drawn Volume (ml) → Dose (mg)</option></select></div>' +
      '<div class="field"><label for="injCalcStrength">Ampoule Total (mg)</label>' +
      '<input type="number" id="injCalcStrength" step="1" placeholder="e.g. 75 or 1000"></div>' +
      '<div class="field"><label for="injCalcVol">Ampoule Volume (ml)</label>' +
      '<input type="number" id="injCalcVol" step="0.5" placeholder="e.g. 3 or 2"></div>' +
      '<div class="field"><label for="injCalcInput">Target Value (mg or ml)</label>' +
      '<input type="number" id="injCalcInput" step="0.5" placeholder="e.g. 50"></div>' +
      "</div>" +
      '<div id="injCalcOutput" class="calc-result-box"><span class="muted">Select an ampoule (e.g., Voltaren 75mg/3ml, Novalgin 1000mg/2ml) or enter values above.</span></div>' +
      "</div>";

    html += '<div class="card">';
    html += '<div class="rx-step-top" style="margin-bottom:10px;"><h3 style="margin:0;">🛡️ Rx Duplicate &amp; Safety Checker (' + state.rxScratchpad.length + ")</h3>";
    if (state.rxScratchpad.length) {
      html += '<button type="button" class="btn-outline sm" id="btnClearScratchpad">Clear Rx</button>';
    }
    html += "</div>";

    html +=
      '<div class="form-grid" style="margin-bottom:10px;">' +
      '<div class="field"><label for="rxAddSelect">Add Drug to Check</label>' +
      '<select id="rxAddSelect"><option value="">— Choose Drug from Library —</option>' +
      drugs.map((d) => {
        const brands = (d.egyptian_brands || []).map((b) => b.name).join("/");
        return '<option value="' + esc(d.id) + '">' + esc(d.generic_name + (brands ? " [" + brands + "]" : "")) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="field" style="display:flex;align-items:flex-end;">' +
      '<button type="button" class="btn-primary full" id="btnAddSelectedToRx">+ Add to Rx Check</button>' +
      "</div></div>";

    if (audit.duplicates.length) {
      html += '<div class="alert-box danger"><h4>🚨 DUPLICATE ACTIVE INGREDIENT DETECTED!</h4><ul>' +
        audit.duplicates.map((dup) =>
          "<li><strong>" + esc(dup.generic_name) + "</strong> appears " + dup.count + " times (" + esc(dup.brands.join(" + ")) + ") — high overdose risk!</li>"
        ).join("") + "</ul></div>";
    }

    if (audit.classStacking.length) {
      html += '<div class="alert-box danger"><h4>⚠️ DANGEROUS CLASS STACKING</h4><ul>' +
        audit.classStacking.map((cs) =>
          "<li><strong>" + esc(cs.className) + ":</strong> " + esc(cs.drugs.join(" + ")) + " — " + esc(cs.reason) + "</li>"
        ).join("") + "</ul></div>";
    }

    if (audit.safetyIssues.length) {
      html += '<div class="alert-box warn"><h4>🛡️ Active Patient Safety Alerts</h4><ul>' +
        audit.safetyIssues.map((si) =>
          "<li><strong>" + esc(si.drug.generic_name) + ":</strong> " +
          si.safety.alerts.map((a) => esc(a.icon + " " + a.short + " (" + a.status + ")")).join(", ") + "</li>"
        ).join("") + "</ul></div>";
    }

    if (!state.rxScratchpad.length) {
      html += '<p class="muted" style="margin:0;font-size:0.86rem;">Add drugs here (or press <strong>+ Rx</strong> on any drug card) to check for duplicate active ingredients (e.g., Fevadol + Panadol = Paracetamol) and patient contraindications.</p>';
    } else {
      html += state.rxScratchpad.map((entry) => {
        const drug = state.bundle.drugs[entry.drug_id];
        return (
          '<div class="rx-step-top" style="padding:8px 0;border-top:1px solid var(--border);">' +
          '<div class="badge-row">' +
          '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(entry.drug_id) + '">💊 ' +
          esc(drug ? drug.generic_name : entry.drug_id) + "</button>" +
          '<span class="muted" style="font-size:0.82rem;">' + esc(entry.brand) + "</span>" +
          "</div>" +
          '<button type="button" class="icon-btn" data-remove-rx="' + esc(entry.uid) + '" title="Remove">✕</button>' +
          "</div>"
        );
      }).join("");
    }
    html += "</div>";

    return html;
  }

  /* ==================== QUICK SHIFT NOTES ==================== */
  function renderNotes(state) {
    let html =
      '<div class="page-header"><div><h2>Quick Shift Notes (Offline)</h2>' +
      '<p class="page-subtitle">Jot down new cases, Egyptian brands, or pearls during shifts — stored locally &amp; exportable as Obsidian Markdown</p></div>' +
      '<div class="badge-row">' +
      '<button type="button" class="btn-outline sm" id="btnExportNotes">⬇️ Export JSON</button>' +
      '<label class="btn-outline sm" style="cursor:pointer;">⬆️ Import JSON<input type="file" id="inputImportNotes" accept="application/json" class="hidden"></label>' +
      "</div></div>";

    html +=
      '<div class="card" style="margin-bottom:16px;">' +
      '<h3 style="margin:0 0 10px;">➕ New Quick Note</h3>' +
      '<form id="quickNoteForm">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="noteTitle">Title (EN or AR)</label>' +
      '<input type="text" id="noteTitle" dir="auto" required placeholder="e.g. ER Case: Renal Colic 45yo"></div>' +
      '<div class="field"><label for="noteCategory">Type</label>' +
      '<select id="noteCategory">' +
      '<option value="clinical_case">🩺 Clinical Case Draft</option>' +
      '<option value="drug">💊 New Egyptian Drug</option>' +
      '<option value="pearl">⚡ Clinical Pearl</option>' +
      '<option value="shift_note">📝 General Shift Note</option>' +
      "</select></div>" +
      '<div class="field"><label for="noteTags">Tags (comma-separated)</label>' +
      '<input type="text" id="noteTags" placeholder="er, peds, renal"></div>' +
      "</div>" +
      '<div class="field" style="margin-bottom:10px;"><label for="noteBody">Clinical Details / Rx / Labs</label>' +
      '<textarea id="noteBody" dir="auto" rows="4" required placeholder="Write quick clinical summary, labs, or prescription..."></textarea></div>' +
      '<button type="submit" class="btn-primary">💾 Save Offline Note</button>' +
      "</form></div>";

    if (!state.notes.length) {
      html += '<div class="card"><p class="muted" style="margin:0;">No shift notes saved on this device yet.</p></div>';
    } else {
      html += '<div class="grid-2">' + state.notes.map((n) =>
        '<div class="card">' +
        '<div class="rx-step-top" style="margin-bottom:6px;">' +
        '<span class="badge case">' + esc(n.category) + "</span>" +
        '<span class="muted" style="font-size:0.74rem;">' + esc(new Date(n.created_at).toLocaleString()) + "</span>" +
        "</div>" +
        '<h3 dir="auto" style="margin:4px 0 6px;font-size:1rem;">' + esc(n.title) + "</h3>" +
        '<p dir="auto" style="white-space:pre-wrap;font-size:0.86rem;margin:0 0 10px;">' + esc(n.body) + "</p>" +
        (n.tags ? '<div class="badge-row" style="margin-bottom:10px;">' + n.tags.split(",").map((t) => '<span class="badge">' + esc(t.trim()) + "</span>").join("") + "</div>" : "") +
        '<div class="badge-row">' +
        '<button type="button" class="btn-outline sm" data-copy-note-md="' + esc(n.id) + '">📋 Copy Markdown</button>' +
        '<button type="button" class="btn-outline sm" data-delete-note="' + esc(n.id) + '" style="color:var(--danger);border-color:var(--danger);">🗑️ Delete</button>' +
        "</div></div>"
      ).join("") + "</div>";
    }

    return html;
  }

  ClinicOS.Renderers = {
    esc: esc,
    renderHome: renderHome,
    renderSearchResults: renderSearchResults,
    renderDiseasesList: renderDiseasesList,
    renderDiseaseDetail: renderDiseaseDetail,
    renderDrugsList: renderDrugsList,
    renderDrugDrawerContent: renderDrugDrawerContent,
    renderCasesList: renderCasesList,
    renderCaseDetail: renderCaseDetail,
    renderPearlsList: renderPearlsList,
    renderPearlDetail: renderPearlDetail,
    renderTools: renderTools,
    renderNotes: renderNotes
  };
})(window);
