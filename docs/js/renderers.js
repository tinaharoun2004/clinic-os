/* Clinic OS v2.0 UI Renderers (Diseases v2, Drugs v2, Market Drawer, Roadmap, Rx/Tools, Notes) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Safety = ClinicOS.Safety;
  const Calculators = ClinicOS.Calculators;
  const Search = ClinicOS.Search;
  const MarketDB = ClinicOS.MarketDB;
  const DrugImages = ClinicOS.DrugImages;
  const RxBuilder = ClinicOS.RxBuilder;

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInline(line, bundle) {
    let out = esc(line);
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/`([^`]+)`/g, '<code class="mono">$1</code>');
    out = out.replace(/\[\[(drug|disease|case|pearl):([a-z0-9_]+)(?:\|([^\]]+))?\]\]/g, (_, type, id, label) => {
      let display = label;
      if (!display && bundle) {
        if (type === "drug" && bundle.drugs[id]) display = bundle.drugs[id].generic_name;
        else if (type === "disease" && bundle.diseases[id]) display = bundle.diseases[id].title_en;
        else if (type === "case" && bundle.cases[id]) display = bundle.cases[id].title_en;
        else if (type === "pearl" && bundle.pearls[id]) display = bundle.pearls[id].title_en;
      }
      display = display || id;
      if (type === "drug") {
        return '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(id) + '">💊 ' + esc(display) + "</button>";
      }
      return '<button type="button" class="btn-outline sm" data-open-record="' + esc(type + ":" + id) + '">' + esc(display) + "</button>";
    });
    return out;
  }

  function renderMarkdown(mdText, bundle) {
    if (!mdText || !String(mdText).trim()) return "";
    const lines = String(mdText).split("\n");
    let html = '<div class="md-body">';
    let inList = false;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw) {
        if (inList) { html += "</ul>"; inList = false; }
        continue;
      }
      if (raw.startsWith("### ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<h4 dir="auto" style="margin:12px 0 6px;">' + formatInline(raw.slice(4), bundle) + "</h4>";
      } else if (raw.startsWith("## ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<h3 dir="auto" style="margin:14px 0 6px;">' + formatInline(raw.slice(3), bundle) + "</h3>";
      } else if (raw.startsWith("- ") || raw.startsWith("* ")) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += '<li dir="auto">' + formatInline(raw.slice(2), bundle) + "</li>";
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<p dir="auto">' + formatInline(raw, bundle) + "</p>";
      }
    }
    if (inList) html += "</ul>";
    html += "</div>";
    return html;
  }

  function renderSafetyBadge(safetyResult) {
    if (!safetyResult || safetyResult.worstStatus === "safe") {
      return '<span class="badge safe">✅ Safe for active filters</span>';
    }
    if (safetyResult.worstStatus === "contraindicated") {
      return '<span class="badge danger">⛔ CONTRAINDICATED</span>';
    }
    return '<span class="badge warn">⚠️ CAUTION</span>';
  }

  function renderAlternativeButtons(safetyResult) {
    if (!safetyResult || !Array.isArray(safetyResult.safeAlternatives) || !safetyResult.safeAlternatives.length) {
      return "";
    }
    return '<div class="badge-row" style="margin-top:8px;">' +
      '<span class="muted" style="font-size:0.78rem;font-weight:700;">✅ Safe Alternative:</span>' +
      safetyResult.safeAlternatives.map((alt) =>
        '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(alt.id) + '">💊 ' +
        esc(alt.name) + (alt.brand ? " (" + esc(alt.brand) + ")" : "") + "</button>"
      ).join("") +
      "</div>";
  }

  function renderSourcesBox(sources) {
    if (!Array.isArray(sources) || !sources.length) {
      return '<div class="sources-box"><h4>📚 Clinical Provenance</h4>' +
        "<div>Legacy v1 record — verify dosing against authoritative reference &amp; Egyptian Drug Authority (EDA) leaflet.</div></div>";
    }
    return '<div class="sources-box"><h4>📚 Clinical Sources &amp; Verification</h4><ul>' +
      sources.map((s) => {
        const parts = [s.reference];
        if (s.edition_or_year) parts.push("(" + s.edition_or_year + ")");
        if (s.section_or_page) parts.push("— " + s.section_or_page);
        if (s.verified_date) parts.push("[Verified: " + s.verified_date + "]");
        return "<li>" + esc(parts.filter(Boolean).join(" ")) + "</li>";
      }).join("") +
      "</ul></div>";
  }

  function renderMissingBundleNotice() {
    return '<div class="alert-box warn"><h4>📦 Offline Medical Library Not Compiled Yet</h4>' +
      '<p style="margin:0;font-size:0.88rem;">Run GitHub Actions or click <strong>Check Library Update</strong> while online to cache <code class="mono">clinic_bundle.json</code>.</p></div>';
  }

  function detectDrugFormBucket(drug) {
    const forms = (drug && drug.formulations) || [];
    const blob = forms.map((f) => String(f.form || "") + " " + String(f.label || "")).join(" ").toLowerCase();
    const buckets = new Set();
    if (/infusion|saline|ringer|dextrose|fluid|iv_infusion/.test(blob)) buckets.add("iv_fluid");
    if (/nebul|inhal|spray|respule|puff/.test(blob)) buckets.add("inhaler");
    if (/amp|vial|inj/.test(blob)) buckets.add("injection");
    if (/sachet|effervescent|فوار/.test(blob)) buckets.add("sachet");
    if (/syrup|susp|oral_sol|oral\s*drop/.test(blob)) buckets.add("syrup");
    if (/eye|ear|nasal|ophthalm|otic|drops/.test(blob)) buckets.add("drops");
    if (/tab|cap/.test(blob)) buckets.add("tablet");
    if (/supp|enema/.test(blob)) buckets.add("suppository");
    if (/cream|gel|oint|topical|lotion|emulgel/.test(blob)) buckets.add("topical");
    return buckets;
  }

  function detectDrugUseCases(drug) {
    const tags = new Set();
    const rawTags = (drug.tags || []).map((t) => String(t).toLowerCase());
    const blob = [drug.generic_name, drug.drug_class, drug.subclass, drug.potency, rawTags.join(" ")].join(" ").toLowerCase();
    if (drug.potency === "emergency" || rawTags.includes("er") || rawTags.includes("icu") || rawTags.includes("shock")) tags.add("emergency");
    if (drug.dosing && drug.dosing.pediatric && drug.dosing.pediatric.allowed) tags.add("pediatric");
    if (drug.safety_flags && drug.safety_flags.pregnancy && drug.safety_flags.pregnancy.status === "safe") tags.add("pregnancy");
    if (String(drug.generic_name || "").includes("+")) tags.add("combination");
    if ((drug.dosing && drug.dosing.adult && drug.dosing.adult.max_duration_days) || (Safety && Safety.hasFatalRouteWarning(drug).length > 0)) tags.add("caution_limit");
    if (drug.potency === "strong" || /strong|potent/.test(blob)) tags.add("strong");
    return tags;
  }

  function getDrugCategoryId(drug) {
    if (drug && drug.category) return drug.category;
    const cls = String((drug && drug.drug_class) || "").toLowerCase();
    if (/nsaid|analges|antipyret|antispasmod|gout/.test(cls)) return "analgesics";
    if (/antibiotic|cephalosporin|macrolide|penicillin|quinolone/.test(cls)) return "antibiotics";
    if (/respirat|asthma|bronchodil|saba|ics/.test(cls)) return "respiratory";
    if (/cardio|hypertens|vasopressor|ccb|statin|anticoag/.test(cls)) return "cardio";
    if (/urolog|alkalin|renal_stone/.test(cls)) return "urology";
    if (/gastro|ppi|gi\b|antiemetic/.test(cls)) return "gi";
    if (/diabet|endocrin|steroid|thyroid/.test(cls)) return "endocrine";
    return "other";
  }

  const USE_CASE_META = {
    emergency: { icon: "🚨", label: "Emergency" },
    pediatric: { icon: "👶", label: "Pediatric / Infants" },
    pregnancy: { icon: "🤰", label: "Pregnancy" },
    combination: { icon: "🔗", label: "Combinations" },
    caution_limit: { icon: "⚠️", label: "Cautions / Limits" },
    strong: { icon: "🔥", label: "Strong / Potent" },
    visual_sheet: { icon: "📋", label: "Visual Sheets" }
  };

  function renderAtlasCardHtml(item) {
    const imgUrl = DrugImages ? DrugImages.getAtlasImageUrl(item.file) : ("./img/atlas/" + item.file);
    const subBadge = (item.subgroups && item.subgroups[0]) ? '<span class="badge">' + esc(item.subgroups[0]) + "</span>" : "";
    const ucBadges = (item.use_cases || []).slice(0, 2).map((u) => {
      const m = USE_CASE_META[u];
      const cls = u === "emergency" || u === "caution_limit" ? "danger" : (u === "strong" ? "warn" : "disease");
      return m ? '<span class="badge ' + cls + '">' + m.icon + " " + esc(m.label) + "</span>" : "";
    }).join("");

    return (
      '<div class="atlas-card" data-open-atlas="' + esc(item.id) + '">' +
      '<div class="atlas-thumb-wrap">' +
      (item.step_order !== null && item.step_order !== undefined
        ? '<span class="atlas-step-pill">Step ' + esc(item.step_order) + "</span>"
        : "") +
      '<img class="atlas-thumb" src="' + esc(imgUrl) + '" alt="' + esc(item.title) + '" loading="lazy">' +
      "</div>" +
      '<div class="atlas-card-body">' +
      '<div class="atlas-title" dir="auto">' + esc(item.title) + "</div>" +
      '<div class="badge-row">' + subBadge + ucBadges + "</div>" +
      "</div>" +
      "</div>"
    );
  }

  // ==================== 1. DASHBOARD HOME ====================
  function renderHome(state) {
    const counts = (state.bundle && state.bundle.meta && state.bundle.meta.counts) || {};
    const rmStats = (state.bundle && state.bundle.roadmap && state.bundle.roadmap.stats) || {};
    const mkt = state.marketStatus || {};

    let html = '<div class="page-header"><div>' +
      "<h2>🩺 Clinic OS v2.0 — Point-of-Care Dashboard</h2>" +
      '<p class="page-subtitle">Instant offline ER &amp; Outpatient reference • 9-flag safety guard • 27,617 Egyptian market directory</p>' +
      "</div>" +
      '<div class="badge-row">' +
      '<button type="button" class="btn-primary sm" data-route="tools">🧾 Open Rx Builder</button>' +
      '<button type="button" class="btn-outline sm" data-route="roadmap">🗺️ Roadmap</button>' +
      "</div></div>";

    if (state.bundleMissing) {
      html += renderMissingBundleNotice();
    }

    const mktCount = mkt.count || counts.market_drugs || 0;
    const mktSub = mkt.ready ? "Offline IndexedDB Ready" : (mkt.loading ? "Syncing IndexedDB..." : "Egyptian Market");

    html += '<div class="grid-4" style="margin-bottom:16px;">' +
      '<div class="stat-card" data-route="diseases"><div class="stat-num">' + esc(counts.diseases || 0) + '</div><div class="stat-lbl">📋 Disease Protocols</div></div>' +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc(counts.drugs || 0) + '</div><div class="stat-lbl">💊 Verified Clinical Drugs</div></div>' +
      '<div class="stat-card" data-route="roadmap"><div class="stat-num">' + esc(rmStats.diseases_total || counts.roadmap_diseases_total || 0) + '</div><div class="stat-lbl">🗺️ Roadmap Conditions (' + esc(rmStats.diseases_ready || 0) + ' ready)</div></div>' +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc(mktCount ? mktCount.toLocaleString() : "0") + '</div><div class="stat-lbl">🇪🇬 ' + esc(mktSub) + '</div></div>' +
      "</div>";

    // Quick clinical presets
    html += '<div class="section-title">⚡ Quick Start &amp; Workflows</div>';
    html += '<div class="grid-3" style="margin-bottom:14px;">' +
      '<div class="card clickable" data-route="diseases"><strong>📋 Find Disease &amp; Rx</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">Open protocol with 1-tap Jump to Rx, Red Flags, Do Not Prescribe &amp; Apply to Rx.</p></div>' +
      '<div class="card clickable" data-route="tools"><strong>🧾 Rx Builder &amp; Calculators</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">Audit duplicates/DOSEDURH, print PDF Rx with Allergies on top, Bahmni dosing &amp; BMI.</p></div>' +
      '<div class="card clickable" data-route="drugs"><strong>💊 Guided Drug Selector &amp; Atlas</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">14 families • filter by strength, form &amp; situation + ' + esc((state.atlasStatus && state.atlasStatus.count) || counts.atlas_images || 0) + ' offline clinic box photos.</p></div>' +
      "</div>";

    // Recent items
    if (Array.isArray(state.recentItems) && state.recentItems.length) {
      html += '<div class="section-title">🕒 Recently Opened</div><div class="badge-row" style="margin-bottom:14px;">' +
        state.recentItems.map((it) => {
          if (it.type === "drug") {
            return '<button type="button" class="drug-link-pill" data-open-drug="' + esc(it.id) + '">💊 ' + esc(it.title) + "</button>";
          }
          return '<button type="button" class="btn-outline sm" data-open-record="' + esc(it.type + ":" + it.id) + '">' + esc(it.title) + "</button>";
        }).join("") +
        "</div>";
    }

    // Critical Pearls highlight
    const pearls = Object.values((state.bundle && state.bundle.pearls) || {});
    if (pearls.length) {
      html += '<div class="section-title">⚡ Critical Clinical Pearls</div><div class="grid-2">' +
        pearls.slice(0, 4).map((p) =>
          '<div class="card clickable ' + (p.severity === "critical" ? "danger-card" : "warn-card") + '" data-open-record="pearl:' + esc(p.id) + '">' +
          '<div class="badge-row" style="margin-bottom:6px;"><span class="badge ' + (p.severity === "critical" ? "danger" : "warn") + '">' + esc(String(p.severity || "info").toUpperCase()) + "</span></div>" +
          '<strong dir="auto">' + esc(p.title_en) + "</strong>" +
          '<div dir="rtl" class="muted" style="font-size:0.84rem;margin:2px 0 6px;">' + esc(p.title_ar) + "</div>" +
          '<p style="margin:0;font-size:0.84rem;">' + esc(p.summary) + "</p></div>"
        ).join("") +
        "</div>";
    }

    return html;
  }

  // ==================== 2. DUAL-LAYER GLOBAL SEARCH ====================
  function renderSearchResults(state) {
    const q = state.searchQuery.trim();
    const typeFilter = state.uiFilters.searchType || "all";
    const libResults = Search.searchIndex(q, (state.bundle && state.bundle.search_index) || [], typeFilter === "market" ? "all" : typeFilter);
    const showLib = typeFilter !== "market";

    // Roadmap planned diseases matching query
    const normQ = Search.normalizeText(q);
    const roadmapDiseases = ((state.bundle && state.bundle.roadmap && state.bundle.roadmap.diseases) || [])
      .filter((d) => d.status === "planned" && Search.normalizeText(d.name).includes(normQ))
      .slice(0, 10);

    // Offline 27,617 Egyptian Market search via IndexedDB memory cache
    const marketResults = (typeFilter === "all" || typeFilter === "market" || typeFilter === "drug") && MarketDB && MarketDB.isReady()
      ? MarketDB.search(q, { limit: typeFilter === "market" ? 40 : 15 })
      : [];

    let html = '<div class="page-header"><div>' +
      '<h2>🔍 Search: "' + esc(q) + '"</h2>' +
      '<p class="page-subtitle">' + esc(libResults.length) + " verified library match(es) • " + esc(marketResults.length) + " Egyptian market match(es)</p>" +
      "</div>" +
      '<button type="button" class="btn-outline sm" id="btnExitSearchView">✕ Close Search</button></div>';

    const tabs = [
      { k: "all", lbl: "All Results" },
      { k: "disease", lbl: "📋 Diseases" },
      { k: "drug", lbl: "💊 Verified Drugs" },
      { k: "market", lbl: "🇪🇬 Egyptian Market (27k)" },
      { k: "case", lbl: "🗂️ Cases" },
      { k: "pearl", lbl: "⚡ Pearls" }
    ];
    html += '<div class="filter-pills">' +
      tabs.map((t) =>
        '<button type="button" class="filter-pill' + (typeFilter === t.k ? " active" : "") + '" data-search-filter="' + t.k + '">' + t.lbl + "</button>"
      ).join("") +
      "</div>";

    // Section A: Verified Clinic OS Library
    if (showLib) {
      html += '<div class="section-title">✅ Verified Clinic OS Library (' + esc(libResults.length) + ")</div>";
      if (!libResults.length) {
        html += '<p class="muted" style="font-size:0.86rem;">No verified Clinic OS records matched "' + esc(q) + '".</p>';
      } else {
        html += '<div class="grid-2">' + libResults.map((item) => {
          let extraBadge = "";
          let cardCls = "card clickable";
          if (item.type === "drug" && state.bundle.drugs[item.id]) {
            const safety = Safety.evaluateDrugSafety(state.bundle.drugs[item.id], state.safetyFlags, state.bundle.drugs);
            if (state.safetyFlags.size > 0) {
              extraBadge = renderSafetyBadge(safety);
              if (safety.worstStatus === "contraindicated") cardCls += " danger-card";
              else if (safety.worstStatus === "caution") cardCls += " warn-card";
            }
          }
          const actionAttr = item.type === "drug"
            ? 'data-open-drug="' + esc(item.id) + '"'
            : 'data-open-record="' + esc(item.type + ":" + item.id) + '"';
          return '<div class="' + cardCls + '" ' + actionAttr + ">" +
            '<div class="badge-row" style="margin-bottom:6px;">' +
            '<span class="badge ' + esc(item.type) + '">✅ ' + esc(item.type.toUpperCase()) + "</span>" +
            extraBadge +
            "</div>" +
            "<strong>" + esc(item.title) + "</strong>" +
            (item.arabic ? '<div dir="rtl" class="muted" style="font-size:0.85rem;">' + esc(item.arabic) + "</div>" : "") +
            '<div class="muted" style="font-size:0.8rem;margin-top:4px;">' + esc(item.subtitle) + "</div>" +
            "</div>";
        }).join("") + "</div>";
      }
    }

    // Section B: Planned Roadmap Diseases (if searching all or disease)
    if ((typeFilter === "all" || typeFilter === "disease") && roadmapDiseases.length) {
      html += '<div class="section-title">🗺️ Roadmap Conditions (Not Authored Yet — ' + esc(roadmapDiseases.length) + ")</div>";
      html += '<div class="card"><div class="badge-row">' +
        roadmapDiseases.map((rd) =>
          '<span class="badge">⏳ ' + esc(rd.name) + "</span>"
        ).join("") +
        '</div><div class="muted" style="font-size:0.78rem;margin-top:8px;">These conditions are tracked in your 247-disease roadmap and ready to be authored with verified protocols.</div></div>';
    }

    // Section B2: Personal Visual Drug Atlas matches (327 offline clinic photos)
    const atlasMatches = (typeFilter === "all" || typeFilter === "drug" || typeFilter === "market") && DrugImages
      ? DrugImages.getAtlasItems({ query: q }).slice(0, 12)
      : [];
    if (atlasMatches.length) {
      html += '<div class="section-title">🖼️ Personal Visual Drug Atlas (' + esc(atlasMatches.length) + " shown)</div>";
      html += '<div class="atlas-grid">' + atlasMatches.map(renderAtlasCardHtml).join("") + "</div>";
    }

    // Section C: Offline Egyptian Market Directory (27,617 products)
    if (typeFilter === "all" || typeFilter === "market" || typeFilter === "drug") {
      html += '<div class="section-title">🇪🇬 Egyptian Drug Market Directory — Offline IndexedDB (' + esc(marketResults.length) + " shown)</div>";
      if (!MarketDB || !MarketDB.isReady()) {
        const msg = state.marketStatus && state.marketStatus.loading
          ? "Loading 27,617 Egyptian products into offline IndexedDB..."
          : "Egyptian market directory will populate automatically once catalog/eg_drugs_compact.json.gz is built by GitHub Actions.";
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">' + esc(msg) + "</span></div>";
      } else if (!marketResults.length) {
        html += '<p class="muted" style="font-size:0.85rem;">No Egyptian commercial brands matched "' + esc(q) + '".</p>';
      } else {
        html += '<div class="grid-2">' + marketResults.map((m) => {
          const hasClinical = Boolean(m.linkedDrugId && state.bundle.drugs[m.linkedDrugId]);
          return '<div class="card clickable market-card" data-open-market-drug="' + esc(m.id) + '">' +
            '<div class="badge-row" style="margin-bottom:6px;">' +
            '<span class="badge market">🇪🇬 MARKET (NO DOSES)</span>' +
            '<span class="badge">' + esc(m.form) + "</span>" +
            (m.price ? '<span class="badge safe">' + esc(m.price) + " EGP</span>" : "") +
            "</div>" +
            "<strong>" + esc(m.name) + "</strong>" +
            (m.arabic ? '<div dir="rtl" class="muted" style="font-size:0.84rem;">' + esc(m.arabic) + "</div>" : "") +
            '<div class="muted" style="font-size:0.8rem;margin-top:4px;">Active: <strong>' + esc(m.active || "N/A") + "</strong>" +
            (m.company ? " • " + esc(m.company) : "") + "</div>" +
            (hasClinical
              ? '<div style="margin-top:8px;"><button type="button" class="drug-link-pill sm" data-open-drug="' + esc(m.linkedDrugId) + '">✅ Open Verified Clinical Card</button></div>'
              : "") +
            "</div>";
        }).join("") + "</div>";
      }
    }

    return html;
  }

  // ==================== 3. DISEASES LIST & V2 DETAIL ====================
  function renderDiseasesList(state) {
    const all = Object.values((state.bundle && state.bundle.diseases) || {});
    const settingFilter = state.uiFilters.diseaseSetting || "all";
    const filtered = settingFilter === "all"
      ? all
      : all.filter((d) => (d.setting || []).includes(settingFilter));

    let html = '<div class="page-header"><div>' +
      "<h2>📋 Diseases &amp; Clinical Protocols</h2>" +
      '<p class="page-subtitle">Verified ER &amp; Outpatient protocols with 1-tap Jump to Rx, Red Flags &amp; live dosing</p></div>' +
      '<button type="button" class="btn-outline sm" data-route="roadmap">🗺️ View 247-Disease Roadmap</button></div>';

    html += '<div class="filter-pills">' +
      [
        { k: "all", lbl: "All (" + all.length + ")" },
        { k: "er", lbl: "🚑 ER" },
        { k: "outpatient", lbl: "🏠 Outpatient" },
        { k: "icu", lbl: "🏥 ICU" }
      ].map((f) =>
        '<button type="button" class="filter-pill' + (settingFilter === f.k ? " active" : "") + '" data-disease-setting="' + f.k + '">' + f.lbl + "</button>"
      ).join("") +
      "</div>";

    if (!filtered.length) {
      return html + '<div class="card"><p class="muted" style="margin:0;">No disease protocols in this filter yet.</p></div>';
    }

    html += '<div class="grid-2">' + filtered.map((d) =>
      '<div class="card clickable" data-open-record="disease:' + esc(d.id) + '">' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<span class="badge safe">✅ READY</span>' +
      (d.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
      (d.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
      "</div>" +
      '<h3 style="margin:4px 0 2px;font-size:1.05rem;">' + esc(d.title_en) + "</h3>" +
      '<div dir="rtl" class="muted" style="font-size:0.9rem;margin-bottom:6px;">' + esc(d.title_ar) + "</div>" +
      (d.definition ? '<p class="muted" style="margin:0 0 6px;font-size:0.82rem;">' + esc(d.definition) + "</p>" : "") +
      '<div class="muted" style="font-size:0.76rem;">🚨 ' + esc((d.red_flags || []).length) + " Red Flags • Click to open protocol &amp; Rx</div>" +
      "</div>"
    ).join("") + "</div>";

    return html;
  }

  function renderProtocolStepCard(step, idx, state) {
    const drugsMap = (state.bundle && state.bundle.drugs) || {};
    const drug = step.drug_id ? drugsMap[step.drug_id] : null;
    const safety = drug ? Safety.evaluateDrugSafety(drug, state.safetyFlags, drugsMap) : null;
    const cardCls = safety && safety.worstStatus === "contraindicated"
      ? "rx-step-card contraindicated"
      : safety && safety.worstStatus === "caution"
        ? "rx-step-card caution"
        : "rx-step-card";

    const di = step.dosage_instruction || null;
    const stepNum = step.step_order || (di && di.sequence) || (idx + 1);
    const lineBadges = [];
    if (step.line === "first_line") lineBadges.push('<span class="badge safe">1st-Line</span>');
    else if (step.line === "second_line") lineBadges.push('<span class="badge warn">2nd-Line</span>');
    else if (step.line === "alternative") lineBadges.push('<span class="badge">Alternative</span>');
    else if (step.line === "adjunct") lineBadges.push('<span class="badge">Adjunct</span>');

    if (step.priority && step.priority !== "routine") {
      lineBadges.push('<span class="badge stat">' + esc(String(step.priority).toUpperCase()) + "</span>");
    }

    let html = '<div class="' + cardCls + '">';
    html += '<div class="rx-step-top">';
    html += '<div class="badge-row"><span class="badge drug">Step ' + esc(stepNum) + "</span>" + lineBadges.join("");
    if (drug) {
      const primaryBrand = step.preferred_brand || (drug.egyptian_brands && drug.egyptian_brands[0] ? drug.egyptian_brands[0].name : "");
      html += '<button type="button" class="drug-link-pill' + (safety && safety.worstStatus === "contraindicated" ? " danger" : "") + '" data-open-drug="' + esc(drug.id) + '">💊 ' +
        esc(drug.generic_name) + (primaryBrand ? " (" + esc(primaryBrand) + ")" : "") + "</button>";
    } else if (step.action) {
      html += '<strong dir="auto">' + esc(step.action) + "</strong>";
    }
    html += "</div>";

    html += '<div class="badge-row">';
    if (drug && state.safetyFlags.size > 0) html += renderSafetyBadge(safety);
    if (drug) {
      html += '<button type="button" class="btn-outline sm" data-add-rx="' + esc(drug.id) + '" data-rx-brand="' + esc(step.preferred_brand || "") + '">+ Rx</button>';
    }
    html += "</div></div>";

    // Structured DosageInstruction summary if present
    if (di && RxBuilder) {
      html += '<div class="muted" style="font-size:0.84rem;margin-top:6px;"><strong>Regimen:</strong> ' + esc(RxBuilder.formatTimingSummary(di)) + "</div>";
      if (di.patient_instruction) {
        html += '<div class="rx-instruction-ar" dir="rtl">🗣️ تعليمات المريض: ' + esc(di.patient_instruction) + "</div>";
      }
    }

    if (step.clinical_note) {
      html += '<div dir="auto" style="font-size:0.86rem;margin-top:6px;">' + esc(step.clinical_note) + "</div>";
    }

    // Live Pediatric / Weight-based Calculation Box
    if (state.childWeightKg && step.calc_rule && drug) {
      const calc = Calculators.calcProtocolStepDose(step, drug, state.childWeightKg);
      if (calc) {
        const doseDisplay = calc.doseUnit === "ml"
          ? calc.singleDoseMl + " ml"
          : (calc.singleDoseValue + " " + calc.doseUnit + (calc.singleDoseMl !== null ? " = " + calc.singleDoseMl + " ml" : ""));
        html += '<div class="calc-inline-box">' +
          "<strong>⚖️ Live Dose (" + esc(state.childWeightKg) + " kg):</strong> " +
          '<span style="font-size:0.95rem;font-weight:800;">' + esc(doseDisplay) + "</span>" +
          (calc.frequency ? " — " + esc(calc.frequency) : "") +
          (calc.durationDays ? " × " + esc(calc.durationDays) + " days" : "") +
          (calc.formulationLabel ? '<div class="muted" style="font-size:0.76rem;margin-top:2px;">Using: ' + esc(calc.formulationLabel) + "</div>" : "") +
          (calc.warnings.length ? '<div style="color:var(--warn);font-size:0.78rem;margin-top:3px;">⚠️ ' + esc(calc.warnings.join(" ")) + "</div>" : "") +
          "</div>";
      }
    }

    // Safety Alerts & Safe Alternative Swap buttons
    if (safety && safety.alerts.length) {
      html += '<div style="margin-top:8px;font-size:0.82rem;color:' +
        (safety.worstStatus === "contraindicated" ? "var(--danger)" : "var(--warn)") + ';">' +
        safety.alerts.map((a) => "<div>" + esc(a.icon) + " <strong>" + esc(a.short) + ":</strong> " + esc(a.reason) + "</div>").join("") +
        "</div>";
      html += renderAlternativeButtons(safety);
    }

    html += "</div>";
    return html;
  }

  function renderDiseaseDetail(diseaseId, state) {
    const dis = state.bundle && state.bundle.diseases && state.bundle.diseases[diseaseId];
    if (!dis) {
      return '<div class="alert-box warn"><h4>Disease not found</h4><button type="button" class="btn-outline sm" data-route="diseases">Back to Diseases</button></div>';
    }

    const protocols = dis.protocols || {};
    const availableBuckets = [
      { k: "er", lbl: "🚑 ER Protocol" },
      { k: "outpatient", lbl: "🏠 Outpatient Rx" },
      { k: "intake", lbl: "📝 First Visit (Intake)" },
      { k: "progress", lbl: "🔁 Follow-Up (Progress)" }
    ].filter((b) => Array.isArray(protocols[b.k]) && protocols[b.k].length > 0);

    const savedTab = state.uiFilters.protocolTab[diseaseId];
    const activeTab = availableBuckets.some((b) => b.k === savedTab)
      ? savedTab
      : (availableBuckets[0] ? availableBuckets[0].k : "outpatient");

    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<button type="button" class="btn-outline sm" data-route="diseases">← Diseases</button>' +
      (dis.icd11 ? '<span class="badge mono">ICD-11: ' + esc(dis.icd11) + "</span>" : "") +
      (dis.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
      (dis.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
      "</div>" +
      "<h2>" + esc(dis.title_en) + "</h2>" +
      '<p class="page-subtitle" dir="rtl" style="text-align:right;font-size:1rem;">' + esc(dis.title_ar) + "</p>" +
      "</div></div>";

    // QUICK JUMP BAR (Clinic Speed Workflow: 1-tap Jump straight to Rx + Apply Protocol)
    html += '<div class="quick-jump-bar">' +
      '<button type="button" class="btn-primary sm" data-jump-to="diseaseRxSection">💊 اقفز للروشتة الجاهزة مباشرةً (Jump to Rx)</button>' +
      '<button type="button" class="btn-outline sm" data-apply-protocol="' + esc(diseaseId) + '" data-protocol-bucket="' + esc(activeTab) + '">📋 طبّق البروتوكول على الروشتة (Apply to Rx)</button>' +
      '<button type="button" class="btn-ghost sm" data-jump-to="diseaseRedFlags">🚨 Red Flags</button>' +
      (Array.isArray(dis.investigations) && dis.investigations.length
        ? '<button type="button" class="btn-ghost sm" data-jump-to="diseaseInvestigations">🧪 Labs</button>'
        : "") +
      "</div>";

    // Definition
    if (dis.definition) {
      html += '<div class="definition-box" dir="auto"><strong>📖 Definition:</strong> ' + esc(dis.definition) + "</div>";
    }

    // Red Flags
    html += '<div id="diseaseRedFlags" class="alert-box danger"><h4>🚨 Red Flags — Escalate / Admit / ER Immediately</h4><ul>' +
      (dis.red_flags || []).map((rf) => '<li dir="auto">' + esc(rf) + "</li>").join("") +
      "</ul></div>";

    // Clinical Features (v2 Grouped Cards OR v1 fallback list)
    html += '<div class="section-title">🩺 Clinical Presentation &amp; Severity</div>';
    if (Array.isArray(dis.clinical_features) && dis.clinical_features.length) {
      html += '<div class="grid-2">' + dis.clinical_features.map((grp) => {
        const isSev = /sever|score|curb|danger/i.test(grp.group || "");
        return '<div class="feature-group-card' + (isSev ? " severity" : "") + '">' +
          "<h4>" + (isSev ? "⚠️ " : "• ") + esc(grp.group) + "</h4><ul>" +
          (grp.features || []).map((f) => '<li dir="auto">' + esc(f) + "</li>").join("") +
          "</ul></div>";
      }).join("") + "</div>";
    } else if (Array.isArray(dis.clinical_picture) && dis.clinical_picture.length) {
      html += '<div class="card"><ul style="margin:0;padding-left:18px;">' +
        dis.clinical_picture.map((cp) => '<li dir="auto" style="margin-bottom:4px;">' + esc(cp) + "</li>").join("") +
        "</ul></div>";
    }

    // Diagnosis / DDx & Investigations
    if (Array.isArray(dis.differential_diagnosis) && dis.differential_diagnosis.length) {
      html += '<div class="section-title">🔀 Differential Diagnosis</div><div class="card"><div class="badge-row">' +
        dis.differential_diagnosis.map((dd) => '<span class="badge">' + esc(dd) + "</span>").join("") +
        "</div></div>";
    }

    if (Array.isArray(dis.investigations) && dis.investigations.length) {
      html += '<div id="diseaseInvestigations" class="section-title">🧪 Investigations &amp; Workup</div>' +
        '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Test</th><th>When / Purpose</th><th>Key Interpretation</th></tr></thead><tbody>' +
        dis.investigations.map((inv) =>
          "<tr><td><strong>" + esc(inv.test) + "</strong></td><td>" + esc(inv.when || inv.purpose || "—") + '</td><td dir="auto">' + esc(inv.interpretation || "—") + "</td></tr>"
        ).join("") +
        "</tbody></table></div>";
    }

    // Explicit Do Not Prescribe box (care pattern)
    if (Array.isArray(dis.do_not_prescribe) && dis.do_not_prescribe.length) {
      html += '<div class="dnp-box" style="margin-top:14px;"><h4>⛔ Do Not Prescribe / تجنّب في هذه الحالة</h4><ul>' +
        dis.do_not_prescribe.map((dnp) => {
          const drugObj = dnp.drug_id && state.bundle.drugs[dnp.drug_id];
          const label = drugObj
            ? '<button type="button" class="drug-link-pill danger sm" data-open-drug="' + esc(drugObj.id) + '">⛔ ' + esc(drugObj.generic_name) + "</button> "
            : "<strong>" + esc(dnp.item || dnp.drug_id) + ":</strong> ";
          return '<li dir="auto">' + label + esc(dnp.reason) + "</li>";
        }).join("") +
        "</ul></div>";
    }

    // 5-Part Treatment Plan (Goals, Non-Drug, Supportive, Cautions) + Surgical Treatment
    const tp = dis.treatment_plan || null;
    if (tp || dis.surgical_treatment) {
      html += '<div class="section-title">🎯 Treatment Plan (Non-Drug, Supportive &amp; Surgical)</div><div class="grid-2">';
      if (tp && Array.isArray(tp.goals) && tp.goals.length) {
        html += '<div class="card"><strong>🎯 Treatment Goals</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          tp.goals.map((g) => '<li dir="auto">' + esc(g) + "</li>").join("") + "</ul></div>";
      }
      if (tp && Array.isArray(tp.non_drug) && tp.non_drug.length) {
        html += '<div class="card"><strong>🌿 Non-Pharmacological Therapy</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          tp.non_drug.map((n) => '<li dir="auto">' + esc(n) + "</li>").join("") + "</ul></div>";
      }
      if (tp && Array.isArray(tp.supportive_measures) && tp.supportive_measures.length) {
        html += '<div class="card"><strong>💧 Supportive Measures</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          tp.supportive_measures.map((s) => '<li dir="auto">' + esc(s) + "</li>").join("") + "</ul></div>";
      }
      if (dis.surgical_treatment) {
        html += '<div class="card"><strong>🔪 Surgical Treatment &amp; Referral</strong>';
        if (Array.isArray(dis.surgical_treatment)) {
          html += '<ul style="margin:6px 0 0;padding-left:18px;">' +
            dis.surgical_treatment.map((x) => '<li dir="auto">' + esc(x) + "</li>").join("") + "</ul>";
        } else {
          if (Array.isArray(dis.surgical_treatment.indications) && dis.surgical_treatment.indications.length) {
            html += '<div style="margin-top:6px;font-size:0.84rem;"><strong>Indications:</strong> ' + esc(dis.surgical_treatment.indications.join(" • ")) + "</div>";
          }
          if (Array.isArray(dis.surgical_treatment.procedures) && dis.surgical_treatment.procedures.length) {
            html += '<div style="margin-top:4px;font-size:0.84rem;"><strong>Procedures:</strong> ' + esc(dis.surgical_treatment.procedures.join(" • ")) + "</div>";
          }
          if (Array.isArray(dis.surgical_treatment.referral_criteria) && dis.surgical_treatment.referral_criteria.length) {
            html += '<div style="margin-top:4px;font-size:0.84rem;"><strong>Referral:</strong> ' + esc(dis.surgical_treatment.referral_criteria.join(" • ")) + "</div>";
          }
        }
        html += "</div>";
      }
      if (tp && Array.isArray(tp.adverse_reactions_and_cautions) && tp.adverse_reactions_and_cautions.length) {
        html += '<div class="card warn-card"><strong>⚠️ Cautions &amp; Monitoring</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          tp.adverse_reactions_and_cautions.map((c) => '<li dir="auto">' + esc(c) + "</li>").join("") + "</ul></div>";
      }
      html += "</div>";
    }

    // LIVE PRESCRIPTION & PROTOCOL SECTION (Jump-to Target!)
    html += '<div id="diseaseRxSection" class="section-title">' +
      "<span>💊 Live Drug Protocol &amp; Prescription (الروشتة الحية)</span>" +
      '<button type="button" class="btn-primary sm" data-apply-protocol="' + esc(diseaseId) + '" data-protocol-bucket="' + esc(activeTab) + '">📋 Apply Protocol to Rx Builder</button>' +
      "</div>";

    if (availableBuckets.length > 1) {
      html += '<div class="tabs-bar">' +
        availableBuckets.map((b) =>
          '<button type="button" class="tab-btn' + (activeTab === b.k ? " active" : "") + '" data-protocol-tab="' + esc(diseaseId + ":" + b.k) + '">' + b.lbl + "</button>"
        ).join("") +
        "</div>";
    }

    const activeSteps = protocols[activeTab] || [];
    if (activeSteps.length) {
      html += activeSteps.map((st, i) => renderProtocolStepCard(st, i, state)).join("");
    } else {
      html += '<div class="card"><span class="muted">No medication steps in this tab.</span></div>';
    }

    // Complications & Prevention
    if ((Array.isArray(dis.complications) && dis.complications.length) || (Array.isArray(dis.prevention) && dis.prevention.length)) {
      html += '<div class="grid-2" style="margin-top:14px;">';
      if (Array.isArray(dis.complications) && dis.complications.length) {
        html += '<div class="card"><strong>⚡ Expected Complications</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          dis.complications.map((c) => '<li dir="auto">' + esc(c) + "</li>").join("") + "</ul></div>";
      }
      if (Array.isArray(dis.prevention) && dis.prevention.length) {
        html += '<div class="card safe-card"><strong>🛡️ Prevention &amp; Follow-Up</strong><ul style="margin:6px 0 0;padding-left:18px;">' +
          dis.prevention.map((p) => '<li dir="auto">' + esc(p) + "</li>").join("") + "</ul></div>";
      }
      html += "</div>";
    }

    // Body Markdown notes
    if (dis.body_md) {
      html += '<div class="section-title">📝 Clinical Notes</div><div class="card">' + renderMarkdown(dis.body_md, state.bundle) + "</div>";
    }

    // Related Cases & Pearls
    const bl = dis.backlinks || {};
    if ((bl.cases && bl.cases.length) || (bl.pearls && bl.pearls.length)) {
      html += '<div class="section-title">🔗 Linked Cases &amp; Pearls</div><div class="badge-row">';
      (bl.cases || []).forEach((c) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="case:' + esc(c.id) + '">🗂️ ' + esc(c.title_en) + "</button>";
      });
      (bl.pearls || []).forEach((p) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="pearl:' + esc(p.id) + '">⚡ ' + esc(p.title_en) + "</button>";
      });
      html += "</div>";
    }

    html += renderSourcesBox(dis.sources);
    return html;
  }

  // ==================== 4. GUIDED CLINICAL DRUG SELECTOR & VISUAL ATLAS ====================
  function renderDrugsResultsBody(state) {
    const f = state.uiFilters || {};
    const famId = f.selectedDrugFamily;
    const subFilter = f.drugSubgroup || "all";
    const potFilter = f.drugPotency || "all";
    const formFilter = f.drugForm || "all";
    const ucFilter = f.drugUseCase || "all";
    const layerTab = f.drugLayerTab || "all";
    const famQ = (f.drugFamilyQuery || "").trim();
    const normQ = Search.normalizeText(famQ);
    const marketLimit = f.marketBrowseLimit || 24;

    const allVerified = Object.values((state.bundle && state.bundle.drugs) || {});
    const isAtlasAll = famId === "atlas_all";

    // 1. Filter Verified Clinical Cards
    let verified = isAtlasAll ? [] : allVerified.filter((d) => {
      if (famId && famId !== "all" && getDrugCategoryId(d) !== famId) return false;
      if (subFilter !== "all" && String(d.subclass || "") !== subFilter) return false;
      if (potFilter !== "all" && String(d.potency || "") !== potFilter) return false;
      if (formFilter !== "all" && !detectDrugFormBucket(d).has(formFilter)) return false;
      if (ucFilter !== "all" && !detectDrugUseCases(d).has(ucFilter)) return false;
      if (normQ) {
        const blob = Search.normalizeText([
          d.generic_name, d.arabic_name, d.drug_class, d.subclass,
          (d.egyptian_brands || []).map((b) => b.name + " " + (b.arabic || "")).join(" "),
          (d.search_aliases || []).join(" ")
        ].join(" "));
        const toks = normQ.split(" ").filter(Boolean);
        for (let t = 0; t < toks.length; t++) {
          if (!blob.includes(toks[t])) return false;
        }
      }
      return true;
    });

    // When active safety filters are ON, sort Safe -> Caution -> Contraindicated!
    const rankMap = { safe: 0, caution: 1, contraindicated: 2 };
    if (state.safetyFlags.size > 0) {
      verified = verified.slice().sort((a, b) => {
        const sa = Safety.evaluateDrugSafety(a, state.safetyFlags, state.bundle.drugs).worstStatus;
        const sb = Safety.evaluateDrugSafety(b, state.safetyFlags, state.bundle.drugs).worstStatus;
        if (rankMap[sa] !== rankMap[sb]) return rankMap[sa] - rankMap[sb];
        return String(a.generic_name).localeCompare(String(b.generic_name));
      });
    }

    // 2. Filter Visual Atlas (327 offline WebP clinic photos)
    const atlasMatches = DrugImages
      ? DrugImages.getAtlasItems({
          family: famId === "all" || famId === "atlas_all" ? "all" : famId,
          subgroup: subFilter,
          potency: potFilter,
          form: formFilter,
          useCase: ucFilter,
          query: famQ
        })
      : [];

    // 3. Filter Classified 27,617 Egyptian Market Directory
    const marketData = !isAtlasAll && MarketDB && MarketDB.isReady()
      ? MarketDB.browseByFamily(famId === "all" ? "all" : famId, {
          form: formFilter,
          useCase: ucFilter,
          query: famQ,
          limit: marketLimit
        })
      : { total: 0, items: [] };

    let html = "";

    // Layer Tabs
    if (!isAtlasAll) {
      html += '<div class="tabs-bar">' +
        '<button type="button" class="tab-btn' + (layerTab === "all" ? " active" : "") + '" data-drug-layer="all">All Layers</button>' +
        '<button type="button" class="tab-btn' + (layerTab === "verified" ? " active" : "") + '" data-drug-layer="verified">✅ Verified (' + esc(verified.length) + ")</button>" +
        '<button type="button" class="tab-btn' + (layerTab === "atlas" ? " active" : "") + '" data-drug-layer="atlas">🖼️ Visual Atlas (' + esc(atlasMatches.length) + ")</button>" +
        '<button type="button" class="tab-btn' + (layerTab === "market" ? " active" : "") + '" data-drug-layer="market">🇪🇬 EG Market (' + esc(marketData.total.toLocaleString()) + ")</button>" +
        "</div>";
    }

    // LAYER A: Verified Clinical Drug Cards
    if (!isAtlasAll && (layerTab === "all" || layerTab === "verified")) {
      html += '<div class="section-title">✅ Verified Clinical Cards — Full Doses &amp; 9-Flag Safety (' + esc(verified.length) + ")</div>";
      if (!verified.length) {
        html += '<div class="card" style="margin-bottom:12px;"><span class="muted" style="font-size:0.84rem;">No verified clinical cards match these exact filters yet — check your Visual Atlas &amp; 27k Egyptian Market below.</span></div>';
      } else {
        html += '<div class="grid-3" style="margin-bottom:14px;">' + verified.map((d) => {
          const safety = Safety.evaluateDrugSafety(d, state.safetyFlags, state.bundle.drugs);
          const fatals = Safety.hasFatalRouteWarning(d);
          let cls = "card clickable";
          if (state.safetyFlags.size > 0) {
            if (safety.worstStatus === "contraindicated") cls += " danger-card";
            else if (safety.worstStatus === "caution") cls += " warn-card";
            else cls += " safe-card";
          }
          const brands = (d.egyptian_brands || []).slice(0, 3).map((b) => b.name).join(", ");
          const mktCount = d.market_alternatives && d.market_alternatives.total_count ? d.market_alternatives.total_count : 0;
          const potBadge = d.potency
            ? '<span class="badge ' + (d.potency === "strong" || d.potency === "emergency" ? "warn" : "disease") + '">' + esc(String(d.potency).toUpperCase()) + "</span>"
            : "";

          return '<div class="' + cls + '" data-open-drug="' + esc(d.id) + '">' +
            '<div class="badge-row" style="margin-bottom:6px;">' +
            '<span class="badge drug">' + esc(d.subclass || d.drug_class) + "</span>" +
            potBadge +
            (state.safetyFlags.size > 0 ? renderSafetyBadge(safety) : "") +
            (fatals.length ? '<span class="badge danger">☠️ Route Alert</span>' : "") +
            "</div>" +
            '<h3 style="margin:4px 0 2px;font-size:1.02rem;">' + esc(d.generic_name) + "</h3>" +
            '<div dir="rtl" class="muted" style="font-size:0.86rem;margin-bottom:4px;">' + esc(d.arabic_name) + "</div>" +
            '<div class="muted" style="font-size:0.8rem;">🇪🇬 ' + esc(brands) + (mktCount ? " (+" + esc(mktCount) + " EG)" : "") + "</div>" +
            "</div>";
        }).join("") + "</div>";
      }
    }

    // LAYER B: Personal Visual Drug Atlas (327 Offline WebP Clinic Photos)
    if (isAtlasAll || layerTab === "all" || layerTab === "atlas") {
      html += '<div class="section-title">' +
        "<span>🖼️ Personal Visual Drug Atlas — Offline Clinic Box Photos (" + esc(atlasMatches.length) + ")</span>" +
        (atlasMatches.length ? '<span class="muted" style="font-size:0.74rem;text-transform:none;">Tap any photo to zoom &amp; search 27k market</span>' : "") +
        "</div>";
      if (!atlasMatches.length) {
        html += '<div class="card" style="margin-bottom:12px;"><span class="muted" style="font-size:0.84rem;">No visual atlas photos match this filter combination.</span></div>';
      } else {
        html += '<div class="atlas-grid">' + atlasMatches.map(renderAtlasCardHtml).join("") + "</div>";
      }
    }

    // LAYER C: Classified 27,617 Egyptian Market Directory
    if (!isAtlasAll && (layerTab === "all" || layerTab === "market")) {
      html += '<div class="section-title">🇪🇬 Egyptian Market Directory — Offline IndexedDB (' + esc(marketData.total.toLocaleString()) + " products)</div>";
      if (!MarketDB || !MarketDB.isReady()) {
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">Syncing 27,617 Egyptian market products into IndexedDB...</span></div>';
      } else if (!marketData.items.length) {
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">No Egyptian market products match these filters.</span></div>';
      } else {
        html += '<div class="grid-3">' + marketData.items.map((m) => {
          const hasClinical = Boolean(m.linkedDrugId && state.bundle.drugs[m.linkedDrugId]);
          return '<div class="card clickable market-card" data-open-market-drug="' + esc(m.id) + '">' +
            '<div class="badge-row" style="margin-bottom:5px;">' +
            '<span class="badge market">' + esc(m.form) + "</span>" +
            (m.price ? '<span class="badge safe">' + esc(m.price) + " EGP</span>" : "") +
            (m.subclass ? '<span class="badge">' + esc(m.subclass) + "</span>" : "") +
            "</div>" +
            '<strong style="font-size:0.9rem;">' + esc(m.name) + "</strong>" +
            (m.arabic ? '<div dir="rtl" class="muted" style="font-size:0.82rem;">' + esc(m.arabic) + "</div>" : "") +
            '<div class="muted" style="font-size:0.78rem;margin-top:4px;">Active: <strong>' + esc(m.active || "N/A") + "</strong>" +
            (m.company ? " • " + esc(m.company) : "") + "</div>" +
            (hasClinical
              ? '<div style="margin-top:6px;"><button type="button" class="drug-link-pill sm" data-open-drug="' + esc(m.linkedDrugId) + '">✅ Open Verified Card</button></div>'
              : "") +
            "</div>";
        }).join("") + "</div>";

        if (marketData.total > marketData.items.length) {
          html += '<div style="text-align:center;margin-top:12px;">' +
            '<button type="button" class="btn-outline" data-load-more-market="30">⬇️ Show More (' +
            esc(marketData.items.length) + " of " + esc(marketData.total.toLocaleString()) + ")</button></div>";
        }
      }
    }

    return html;
  }

  function renderDrugsList(state) {
    const f = state.uiFilters || {};
    const famId = f.selectedDrugFamily;
    const allVerified = Object.values((state.bundle && state.bundle.drugs) || {});
    const families = (MarketDB && MarketDB.FAMILY_CATALOG) || [];
    const mktFamCounts = (MarketDB && MarketDB.getFamilyCounts()) || {};
    const atlasCountTotal = (state.atlasStatus && state.atlasStatus.count) || 0;

    // ==================== MODE A: 14-FAMILY GUIDED SELECTOR HUB ====================
    if (!famId) {
      let html = '<div class="page-header"><div>' +
        "<h2>💊 Guided Clinical Drug Selector</h2>" +
        '<p class="page-subtitle">اختر العائلة الدوائية بدون الحاجة لحفظ الأسماء — تصفية حسب القوة، الشكل، الموقف، وفلاتر الأمان الـ 9</p>' +
        "</div>" +
        '<div class="badge-row">' +
        '<button type="button" class="btn-primary sm" data-select-family="all">✅ All Verified (' + esc(allVerified.length) + ")</button>" +
        (atlasCountTotal ? '<button type="button" class="btn-outline sm" data-select-family="atlas_all">🖼️ All Atlas (' + esc(atlasCountTotal) + ")</button>" : "") +
        (atlasCountTotal ? '<button type="button" class="btn-ghost sm" id="btnPrecacheAtlas">⬇️ Cache Atlas Offline</button>' : "") +
        "</div></div>";

      // Count verified drugs per family
      const verByFam = {};
      allVerified.forEach((d) => {
        const cid = getDrugCategoryId(d);
        verByFam[cid] = (verByFam[cid] || 0) + 1;
      });

      const renderFamCard = (fam) => {
        const vCnt = verByFam[fam.id] || 0;
        const aCnt = DrugImages ? DrugImages.getAtlasCountByFamily(fam.id) : 0;
        const mCnt = mktFamCounts[fam.id] || 0;
        return '<button type="button" class="family-card" data-select-family="' + esc(fam.id) + '">' +
          '<div class="family-card-top">' +
          '<div class="family-ico">' + fam.icon + "</div>" +
          "<div><h3>" + esc(fam.en) + '</h3><div class="family-ar" dir="rtl">' + esc(fam.ar) + "</div></div>" +
          "</div>" +
          '<div class="family-desc">' + esc(fam.desc) + "</div>" +
          '<div class="family-counts">' +
          (vCnt ? '<span class="badge safe">✅ ' + esc(vCnt) + " Verified</span>" : "") +
          (aCnt ? '<span class="badge drug">🖼️ ' + esc(aCnt) + " Atlas</span>" : "") +
          (mCnt ? '<span class="badge market">🇪🇬 ' + esc(mCnt.toLocaleString()) + "</span>" : "") +
          "</div>" +
          "</button>";
      };

      const clinicalFams = families.filter((x) => x.clinical);
      const nonClinicalFams = families.filter((x) => !x.clinical);

      html += '<div class="section-title" style="margin-top:4px;">🩺 Clinical Drug Families (12 Specialties)</div>';
      html += '<div class="family-grid">' + clinicalFams.map(renderFamCard).join("") + "</div>";

      if (nonClinicalFams.length) {
        html += '<div class="section-title">🌿 Supplements &amp; Personal Care (Isolated from Clinical Families)</div>';
        html += '<div class="family-grid">' + nonClinicalFams.map(renderFamCard).join("") + "</div>";
      }

      return html;
    }

    // ==================== MODE B: INSIDE SELECTED FAMILY (GUIDED MULTI-FACET FILTER) ====================
    const famMeta = MarketDB ? MarketDB.getFamilyMeta(famId) : null;
    const headerTitle = famId === "all"
      ? "💊 All Verified Clinical Drugs & Market"
      : famId === "atlas_all"
        ? "🖼️ Complete Personal Visual Drug Atlas (" + atlasCountTotal + " Offline Photos)"
        : (famMeta ? famMeta.icon + " " + famMeta.en : famId);
    const headerSub = famMeta ? famMeta.ar + " — " + famMeta.desc : "Filter by subgroup, potency, dosage form & clinical situation";

    const subFilter = f.drugSubgroup || "all";
    const potFilter = f.drugPotency || "all";
    const formFilter = f.drugForm || "all";
    const ucFilter = f.drugUseCase || "all";
    const famQ = f.drugFamilyQuery || "";

    // Gather subgroups from verified drugs + visual atlas for this family
    const subSet = new Set();
    allVerified.forEach((d) => {
      if (famId === "all" || getDrugCategoryId(d) === famId) {
        if (d.subclass) subSet.add(d.subclass);
      }
    });
    if (DrugImages) {
      DrugImages.getAtlasSubgroups(famId === "all" || famId === "atlas_all" ? "all" : famId).forEach((s) => subSet.add(s));
    }
    const subgroups = Array.from(subSet).sort();

    const hasSubFilter = subFilter !== "all" || potFilter !== "all" || formFilter !== "all" || ucFilter !== "all" || Boolean(famQ.trim());

    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<button type="button" class="btn-outline sm" data-select-family="__hub__">← All 14 Families</button>' +
      (hasSubFilter ? '<button type="button" class="btn-ghost sm" data-reset-drug-filters="1">✕ Reset Filters</button>' : "") +
      "</div>" +
      "<h2>" + esc(headerTitle) + "</h2>" +
      '<p class="page-subtitle" dir="auto">' + esc(headerSub) + "</p>" +
      "</div>" +
      '<input type="search" id="drugFamilySearchInput" class="search-input" dir="auto" style="max-width:300px;padding:8px 12px;" placeholder="Filter inside this family... / تصفية سريعة" value="' + esc(famQ) + '">' +
      "</div>";

    // Guided Multi-Facet Filter Panel
    html += '<div class="guided-filter-panel">';

    // Row 1: Sub-groups
    if (subgroups.length > 0) {
      html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Sub-Group:</span>' +
        '<button type="button" class="filter-pill' + (subFilter === "all" ? " active" : "") + '" data-drug-subgroup="all">All</button>' +
        subgroups.map((s) =>
          '<button type="button" class="filter-pill' + (subFilter === s ? " active" : "") + '" data-drug-subgroup="' + esc(s) + '">' + esc(s) + "</button>"
        ).join("") +
        "</div>";
    }

    // Row 2: Strength / Potency
    const potPills = [
      { k: "all", lbl: "All" },
      { k: "weak", lbl: "Weak / Mild" },
      { k: "moderate", lbl: "Moderate" },
      { k: "strong", lbl: "🔥 Strong" },
      { k: "maintenance", lbl: "Maintenance" },
      { k: "emergency", lbl: "🚨 Emergency" }
    ];
    html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Strength:</span>' +
      potPills.map((p) =>
        '<button type="button" class="filter-pill' + (potFilter === p.k ? " active" : "") + '" data-drug-potency="' + p.k + '">' + p.lbl + "</button>"
      ).join("") +
      "</div>";

    // Row 3: Dosage Form / Route
    const formPills = [
      { k: "all", lbl: "All Forms" },
      { k: "tablet", lbl: "💊 Tablets/Caps" },
      { k: "syrup", lbl: "🥄 Syrup/Oral" },
      { k: "sachet", lbl: "💧 فوار Sachet" },
      { k: "injection", lbl: "💉 IV / IM" },
      { k: "inhaler", lbl: "🌬️ Inhaler/Neb" },
      { k: "topical", lbl: "🧴 Topical" },
      { k: "suppository", lbl: "🩹 لبوس Supp" },
      { k: "drops", lbl: "👁️ Drops" },
      { k: "iv_fluid", lbl: "💧 IV Fluid" }
    ];
    html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Form / Route:</span>' +
      formPills.map((fp) =>
        '<button type="button" class="filter-pill' + (formFilter === fp.k ? " active" : "") + '" data-drug-form="' + fp.k + '">' + fp.lbl + "</button>"
      ).join("") +
      "</div>";

    // Row 4: Clinical Situation / Use-Case
    const ucPills = [
      { k: "all", lbl: "All Situations" },
      { k: "emergency", lbl: "🚨 Emergency" },
      { k: "pediatric", lbl: "👶 Pediatric / Infants" },
      { k: "pregnancy", lbl: "🤰 Pregnancy" },
      { k: "combination", lbl: "🔗 Combinations" },
      { k: "caution_limit", lbl: "⚠️ Cautions / Limits" },
      { k: "visual_sheet", lbl: "📋 Visual Sheets" }
    ];
    html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Situation:</span>' +
      ucPills.map((u) =>
        '<button type="button" class="filter-pill' + (ucFilter === u.k ? " active" : "") + '" data-drug-usecase="' + u.k + '">' + u.lbl + "</button>"
      ).join("") +
      "</div>";

    html += "</div>";

    html += '<div id="drugsResultsContainer">' + renderDrugsResultsBody(state) + "</div>";
    return html;
  }

  function renderDrugDrawerContent(drugId, state) {
    const d = state.bundle && state.bundle.drugs && state.bundle.drugs[drugId];
    if (!d) return '<p class="muted">Drug record not found.</p>';

    const safety = Safety.evaluateDrugSafety(d, state.safetyFlags, state.bundle.drugs);
    const fatals = Safety.hasFatalRouteWarning(d);
    let html = "";

    // Header tags
    html += '<div class="badge-row" style="margin-bottom:10px;">' +
      '<span class="badge safe">✅ CLINICAL CARD</span>' +
      '<span class="badge drug">' + esc(d.subclass || d.drug_class) + "</span>" +
      (d.potency ? '<span class="badge warn">' + esc(String(d.potency).toUpperCase()) + "</span>" : "") +
      '<span class="badge" dir="rtl">' + esc(d.arabic_name) + "</span>" +
      "</div>";

    // Triple Drug Imaging Widget (Personal IndexedDB Camera -> Official WebP -> Google Images)
    if (DrugImages) {
      const primaryBrandName = (d.egyptian_brands && d.egyptian_brands[0] ? d.egyptian_brands[0].name : "") || d.generic_name;
      html += DrugImages.renderPhotoWidgetShell("drug:" + d.id, d.image || "", primaryBrandName + " " + d.generic_name);
    }

    // Active Safety Alerts
    if (state.safetyFlags.size > 0 && safety.alerts.length) {
      html += '<div class="alert-box ' + (safety.worstStatus === "contraindicated" ? "danger" : "warn") + '">' +
        "<h4>" + (safety.worstStatus === "contraindicated" ? "⛔ CONTRAINDICATED FOR ACTIVE PATIENT FILTERS" : "⚠️ USE WITH CAUTION") + "</h4><ul>" +
        safety.alerts.map((a) => "<li>" + esc(a.icon) + " <strong>" + esc(a.label) + ":</strong> " + esc(a.reason) + "</li>").join("") +
        "</ul>" + renderAlternativeButtons(safety) + "</div>";
    }

    // Fatal route warnings
    if (fatals.length) {
      html += '<div class="alert-box danger"><h4>☠️ FORBIDDEN / FATAL ROUTES</h4><ul>' +
        fatals.map((f) => "<li><strong>NO " + esc(f.route) + " (" + esc(f.formLabel) + "):</strong> " + esc(f.reason) + "</li>").join("") +
        "</ul></div>";
    }

    // Mechanism of Action & Indications (v2)
    if (d.mechanism_of_action || (Array.isArray(d.indications) && d.indications.length)) {
      html += '<div class="card" style="margin-bottom:12px;">';
      if (d.mechanism_of_action) {
        html += '<div style="font-size:0.86rem;margin-bottom:6px;"><strong>⚙️ Mechanism of Action:</strong> ' + esc(d.mechanism_of_action) + "</div>";
      }
      if (Array.isArray(d.indications) && d.indications.length) {
        html += '<div style="font-size:0.84rem;"><strong>🎯 Key Indications:</strong></div>' +
          '<div class="badge-row" style="margin-top:4px;">' +
          d.indications.map((ind) => '<span class="badge">' + esc(ind) + "</span>").join("") +
          "</div>";
      }
      html += "</div>";
    }

    // Egyptian Brands + Market Alternatives (eg-drugs)
    html += '<div class="section-title" style="margin-top:8px;">🇪🇬 Egyptian Trade Names</div>';
    html += '<div class="badge-row" style="margin-bottom:10px;">' +
      (d.egyptian_brands || []).map((b) =>
        '<span class="badge' + (b.is_primary ? " drug" : "") + '">' + esc(b.name) + (b.arabic ? " — " + esc(b.arabic) : "") + "</span>"
      ).join("") +
      "</div>";

    const mktAlt = d.market_alternatives;
    if (mktAlt && mktAlt.total_count > 0 && Array.isArray(mktAlt.items) && mktAlt.items.length) {
      html += '<details class="card" style="margin-bottom:12px;padding:10px 12px;">' +
        '<summary style="cursor:pointer;font-weight:800;font-size:0.84rem;color:var(--blue);">🇪🇬 Egyptian Market Alternatives (' + esc(mktAlt.total_count) + " products — indicative EGP prices)</summary>" +
        '<div class="table-wrap" style="margin-top:8px;"><table class="clinical-table"><thead><tr><th>Brand</th><th>Form</th><th>Company</th><th>EGP</th></tr></thead><tbody>' +
        mktAlt.items.map((it) =>
          "<tr><td><strong>" + esc(it.name) + "</strong>" + (it.arabic ? '<div dir="rtl" class="muted" style="font-size:0.74rem;">' + esc(it.arabic) + "</div>" : "") +
          "</td><td>" + esc(it.form) + "</td><td>" + esc(it.company || "—") + "</td><td><strong>" + esc(it.price_egp || "—") + "</strong></td></tr>"
        ).join("") +
        '</tbody></table></div><div class="muted" style="font-size:0.72rem;margin-top:6px;">' +
        esc(mktAlt.attribution || "eg-drugs (CC BY 4.0)") + (mktAlt.snapshot_date ? " • Snapshot: " + esc(mktAlt.snapshot_date) : "") +
        "</div></details>";
    }

    // Formulations & Concentrations
    html += '<div class="section-title">💉 Formulations, Concentrations &amp; Routes</div>' +
      '<div class="table-wrap" style="margin-bottom:12px;"><table class="clinical-table"><thead><tr><th>Form / Label</th><th>mg/ml</th><th>Allowed Routes</th></tr></thead><tbody>' +
      (d.formulations || []).map((f) => {
        const conc = Calculators.getMgPerMl(f);
        return "<tr><td><strong>" + esc(f.label) + '</strong> <span class="muted">(' + esc(f.form) + ")</span></td>" +
          '<td class="mono">' + (conc ? esc(Calculators.roundSmart(conc, 2)) : "—") + "</td>" +
          "<td>" + (f.allowed_routes || []).map((r) => '<span class="badge safe">' + esc(r) + "</span>").join(" ") + "</td></tr>";
      }).join("") +
      "</tbody></table></div>";

    // IV Compatibility & Storage Guidelines
    if (d.iv_compatibility && d.iv_compatibility.notes) {
      html += '<div class="alert-box info"><h4>💧 IV Compatibility &amp; Dilution</h4>' +
        '<div class="badge-row" style="margin-bottom:6px;">' +
        (d.iv_compatibility.ns_09 !== undefined ? '<span class="badge ' + (d.iv_compatibility.ns_09 ? "safe" : "danger") + '">NS 0.9%: ' + (d.iv_compatibility.ns_09 ? "Compatible" : "Incompatible") + "</span>" : "") +
        (d.iv_compatibility.ringer !== undefined ? '<span class="badge ' + (d.iv_compatibility.ringer ? "safe" : "danger") + '">Ringer: ' + (d.iv_compatibility.ringer ? "Compatible" : "Incompatible") + "</span>" : "") +
        "</div>" +
        '<div dir="auto" style="font-size:0.85rem;">' + esc(d.iv_compatibility.notes) + "</div></div>";
    }

    if (d.storage_guidelines) {
      const sgList = Array.isArray(d.storage_guidelines)
        ? d.storage_guidelines.map((x) => (typeof x === "string" ? x : x.note)).filter(Boolean)
        : [String(d.storage_guidelines)];
      if (sgList.length) {
        html += '<div class="card" style="margin-bottom:12px;"><strong>❄️ Storage &amp; Stability</strong><ul style="margin:6px 0 0;padding-left:18px;font-size:0.84rem;">' +
          sgList.map((s) => '<li dir="auto">' + esc(s) + "</li>").join("") + "</ul></div>";
      }
    }

    // Dosing (Adult & Pediatric + Live Weight Calc)
    const dosing = d.dosing || {};
    html += '<div class="section-title">⚖️ Dosing</div><div class="card" style="margin-bottom:12px;">';
    if (dosing.adult) {
      html += '<div style="margin-bottom:8px;"><strong>🧑 Adult:</strong> <span dir="auto">' + esc(dosing.adult.standard) + "</span>";
      if (dosing.adult.max_daily_mg) html += ' <span class="badge warn">Max/day: ' + esc(dosing.adult.max_daily_mg) + " mg</span>";
      if (dosing.adult.max_duration_days) html += ' <span class="badge danger">Max duration: ' + esc(dosing.adult.max_duration_days) + " d</span>";
      if (dosing.adult.renal_adjustment) html += '<div class="muted" style="font-size:0.82rem;margin-top:3px;">🫘 Renal: ' + esc(dosing.adult.renal_adjustment) + "</div>";
      html += "</div>";
    }
    if (dosing.pediatric) {
      const peds = dosing.pediatric;
      html += '<div><strong>👶 Pediatric:</strong> ' +
        (peds.allowed ? '<span class="badge safe">Allowed</span> ' : '<span class="badge danger">Contraindicated / Avoid</span> ') +
        '<span dir="auto">' + esc(peds.notes || (peds.mg_per_kg_dose ? peds.mg_per_kg_dose + " mg/kg/dose" : "")) + "</span>";

      if (peds.allowed && state.childWeightKg && (peds.mg_per_kg_dose || peds.weight_age_bands)) {
        const liqForm = (d.formulations || []).find((f) => Calculators.getMgPerMl(f) !== null);
        const calc = Calculators.calcProtocolStepDose(
          { calc_rule: { mg_per_kg_dose: peds.mg_per_kg_dose, weight_bands: peds.weight_age_bands, max_single_mg: peds.max_single_mg, max_daily_mg: peds.max_daily_mg } },
          d,
          state.childWeightKg
        );
        if (calc) {
          html += '<div class="calc-inline-box"><strong>⚖️ Auto-Dose for ' + esc(state.childWeightKg) + " kg:</strong> " +
            esc(calc.singleDoseValue + " " + calc.doseUnit) +
            (calc.singleDoseMl !== null ? " = <strong>" + esc(calc.singleDoseMl) + " ml</strong>" : "") +
            (liqForm ? " (" + esc(liqForm.label) + ")" : "") +
            (calc.warnings.length ? '<div style="color:var(--warn);font-size:0.78rem;">⚠️ ' + esc(calc.warnings.join(" ")) + "</div>" : "") +
            "</div>";
        }
      }
      html += "</div>";
    }
    html += "</div>";

    // Side effects
    if (Array.isArray(d.common_side_effects) && d.common_side_effects.length) {
      html += '<div class="section-title">🩺 Side Effects &amp; Management</div><div class="card" style="margin-bottom:12px;"><ul style="margin:0;padding-left:18px;font-size:0.84rem;">' +
        d.common_side_effects.map((se) =>
          '<li dir="auto"><strong>' + esc(se.effect) + "</strong>" + (se.management ? " — " + esc(se.management) : "") + "</li>"
        ).join("") +
        "</ul></div>";
    }

    // Full 9-Flag Patient Safety Matrix
    html += '<div class="section-title">🛡️ 9-Flag Patient Safety Matrix</div>' +
      '<div class="table-wrap" style="margin-bottom:12px;"><table class="clinical-table"><thead><tr><th>Condition</th><th>Status</th><th>Clinical Note</th></tr></thead><tbody>' +
      Object.keys(Safety.FLAG_META).map((fk) => {
        const meta = Safety.FLAG_META[fk];
        const res = Safety.evaluateDrugSafety(d, new Set([fk]), state.bundle.drugs);
        const st = res.worstStatus;
        const badgeCls = st === "contraindicated" ? "danger" : st === "caution" ? "warn" : "safe";
        const note = res.alerts[0] ? res.alerts[0].reason : ((d.safety_flags && d.safety_flags[fk] && d.safety_flags[fk].reason) || "Standard precautions");
        return "<tr><td>" + esc(meta.icon + " " + meta.short) + '</td><td><span class="badge ' + badgeCls + '">' + esc(st.toUpperCase()) + '</span></td><td dir="auto" style="font-size:0.8rem;">' + esc(note) + "</td></tr>";
      }).join("") +
      "</tbody></table></div>";

    // Backlinks
    const bl = d.backlinks || {};
    const hasBl = (bl.diseases && bl.diseases.length) || (bl.avoid_in_diseases && bl.avoid_in_diseases.length) || (bl.cases && bl.cases.length) || (bl.pearls && bl.pearls.length);
    if (hasBl) {
      html += '<div class="section-title">🔗 Linked Protocols, Cases &amp; Pearls</div><div class="badge-row" style="margin-bottom:12px;">';
      (bl.diseases || []).forEach((x) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="disease:' + esc(x.id) + '">📋 ' + esc(x.title_en) + " (" + esc(x.context) + ")</button>";
      });
      (bl.avoid_in_diseases || []).forEach((x) => {
        html += '<button type="button" class="btn-outline sm" style="border-color:var(--danger);color:var(--danger);" data-open-record="disease:' + esc(x.id) + '">⛔ Avoid in: ' + esc(x.title_en) + "</button>";
      });
      (bl.cases || []).forEach((x) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="case:' + esc(x.id) + '">🗂️ ' + esc(x.title_en) + "</button>";
      });
      (bl.pearls || []).forEach((x) => {
        html += '<button type="button" class="btn-outline sm" data-open-record="pearl:' + esc(x.id) + '">⚡ ' + esc(x.title_en) + "</button>";
      });
      html += "</div>";
    }

    if (d.body_md) {
      html += '<div class="section-title">📝 Clinical Pearl Notes</div><div class="card" style="margin-bottom:12px;">' + renderMarkdown(d.body_md, state.bundle) + "</div>";
    }

    html += renderSourcesBox(d.sources);
    return html;
  }

  function renderMarketDrugDrawerContent(item, state) {
    if (!item) return '<p class="muted">Market product not found.</p>';
    const hasClinical = Boolean(item.linkedDrugId && state.bundle && state.bundle.drugs && state.bundle.drugs[item.linkedDrugId]);
    const meta = (MarketDB && MarketDB.getMeta()) || {};
    const alts = MarketDB ? MarketDB.findAlternatives(item.active, item.id, 30) : [];

    let html = "";
    if (DrugImages) {
      html += DrugImages.renderPhotoWidgetShell("market:" + item.id, "", item.name);
    }
    html += '<div class="alert-box info">' +
      "<h4>🇪🇬 Egyptian Market Directory (Indicative — No Clinical Doses)</h4>" +
      '<div style="font-size:0.82rem;">Commercial market entry for fast brand/active/alternative identification. Always verify clinical dosing against a verified Clinical Card or EDA leaflet.</div></div>';

    if (hasClinical) {
      const cDrug = state.bundle.drugs[item.linkedDrugId];
      html += '<div style="margin-bottom:12px;">' +
        '<button type="button" class="btn-primary full" data-open-drug="' + esc(cDrug.id) + '">✅ Open Verified Clinical Card: ' + esc(cDrug.generic_name) + " (Doses &amp; Safety)</button>" +
        "</div>";
    }

    html += '<div class="card" style="margin-bottom:12px;">' +
      '<div class="badge-row" style="margin-bottom:8px;">' +
      '<span class="badge market">' + esc(item.form) + "</span>" +
      (item.price ? '<span class="badge safe">' + esc(item.price) + " EGP (Indicative)</span>" : "") +
      "</div>" +
      (item.arabic ? '<div dir="rtl" style="font-size:1rem;font-weight:700;margin-bottom:6px;">' + esc(item.arabic) + "</div>" : "") +
      '<div style="font-size:0.88rem;margin-bottom:4px;"><strong>Active Ingredient:</strong> ' + esc(item.active || "Unspecified") + "</div>" +
      '<div style="font-size:0.84rem;margin-bottom:4px;"><strong>Company:</strong> ' + esc(item.company || "—") + "</div>" +
      (item.category ? '<div class="muted" style="font-size:0.82rem;"><strong>Category:</strong> ' + esc(item.category) + "</div>" : "") +
      "</div>";

    html += '<div class="section-title">🔄 Same Active Ingredient Alternatives in Egypt (' + esc(alts.length) + ")</div>";
    if (!alts.length) {
      html += '<div class="card"><span class="muted" style="font-size:0.84rem;">No other identical active-ingredient matches found in local market snapshot.</span></div>';
    } else {
      html += '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Brand</th><th>Form</th><th>Company</th><th>EGP</th></tr></thead><tbody>' +
        alts.map((a) =>
          '<tr style="cursor:pointer;" data-open-market-drug="' + esc(a.id) + '"><td><strong>' + esc(a.name) + "</strong>" +
          (a.arabic ? '<div dir="rtl" class="muted" style="font-size:0.74rem;">' + esc(a.arabic) + "</div>" : "") +
          "</td><td>" + esc(a.form) + "</td><td>" + esc(a.company || "—") + "</td><td><strong>" + esc(a.price || "—") + "</strong></td></tr>"
        ).join("") +
        "</tbody></table></div>";
    }

    html += '<div class="sources-box"><h4>📚 Attribution</h4>' +
      "<div>" + esc(meta.attribution || "Egyptian Drug Database (eg-drugs) — CC BY 4.0") +
      (meta.snapshot_date ? " • Snapshot: " + esc(meta.snapshot_date) : "") + "</div></div>";

    return html;
  }

  function renderAtlasDrawerContent(item) {
    if (!item) return '<p class="muted">Atlas image not found.</p>';
    const imgUrl = DrugImages ? DrugImages.getAtlasImageUrl(item.file) : ("./img/atlas/" + item.file);
    const gUrl = DrugImages ? DrugImages.buildGoogleImagesUrl(item.search_hint || item.title) : "https://www.google.com/imghp";

    let html = '<div class="atlas-full-preview">' +
      '<img src="' + esc(imgUrl) + '" alt="' + esc(item.title) + '">' +
      '<div class="lookalike-warn" dir="rtl">⚠️ تنبيه بصري (Look-Alike): راجع دائماً التركيز والمادة الفعالة المكتوبة على العلبة والجرعة المعتمدة قبل الوصف.</div>' +
      "</div>";

    html += '<div class="card" style="margin-bottom:12px;">' +
      '<div class="badge-row" style="margin-bottom:8px;">' +
      (item.step_order !== null && item.step_order !== undefined ? '<span class="badge drug">Step ' + esc(item.step_order) + "</span>" : "") +
      (item.subgroups || []).map((s) => '<span class="badge disease">' + esc(s) + "</span>").join("") +
      (item.forms || []).map((fm) => '<span class="badge">' + esc(fm) + "</span>").join("") +
      (item.use_cases || []).map((u) => {
        const m = USE_CASE_META[u];
        return m ? '<span class="badge warn">' + m.icon + " " + esc(m.label) + "</span>" : "";
      }).join("") +
      "</div>" +
      '<h3 dir="auto" style="margin:4px 0 6px;">' + esc(item.title) + "</h3>" +
      (item.alt_titles && item.alt_titles.length
        ? '<div class="muted" dir="auto" style="font-size:0.82rem;margin-bottom:6px;"><strong>Also filed under:</strong> ' + esc(item.alt_titles.join(" • ")) + "</div>"
        : "") +
      '<div class="muted" style="font-size:0.78rem;">Offline compressed WebP (' + esc(item.kb || 0) + " KB) • Families: " + esc((item.families || []).join(", ")) + "</div>" +
      "</div>";

    html += '<div class="badge-row">' +
      '<a class="btn-outline sm" href="' + esc(gUrl) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">🖼️ Similar Boxes on Google</a>' +
      (item.search_hint && !item.unnamed
        ? '<button type="button" class="btn-primary sm" data-atlas-search-market="' + esc(item.search_hint) + '">🔍 Search in 27k Egyptian Market</button>'
        : "") +
      "</div>";

    return html;
  }

  // ==================== 5. COVERAGE ROADMAP VIEW ====================
  function renderRoadmap(state) {
    const rm = (state.bundle && state.bundle.roadmap) || { diseases: [], top_actives: [], stats: {} };
    const stats = rm.stats || {};
    const tab = state.uiFilters.roadmapTab || "diseases";
    const filterQ = (state.uiFilters.roadmapQuery || "").trim();
    const normQ = Search.normalizeText(filterQ);

    const disPct = stats.diseases_total ? Math.round((stats.diseases_ready / stats.diseases_total) * 100) : 0;
    const actPct = stats.actives_total ? Math.round((stats.actives_ready / stats.actives_total) * 100) : 0;

    let html = '<div class="page-header"><div>' +
      "<h2>🗺️ Clinic OS Coverage Roadmap</h2>" +
      '<p class="page-subtitle">Track verified protocols vs planned items across 247 clinical conditions &amp; Top 100 Egyptian active ingredients</p>' +
      "</div></div>";

    html += '<div class="grid-2" style="margin-bottom:14px;">' +
      '<div class="card"><strong>📋 Conditions Coverage: ' + esc(stats.diseases_ready || 0) + " / " + esc(stats.diseases_total || 0) + " (" + disPct + '%)</strong>' +
      '<div class="roadmap-progress"><div class="roadmap-progress-fill" style="width:' + disPct + '%;"></div></div>' +
      '<div class="muted" style="font-size:0.78rem;">Deduplicated master condition list — protocols authored progressively from verified references.</div></div>' +
      '<div class="card"><strong>💊 Top 100 Egyptian Actives: ' + esc(stats.actives_ready || 0) + " / " + esc(stats.actives_total || 0) + " (" + actPct + '%)</strong>' +
      '<div class="roadmap-progress"><div class="roadmap-progress-fill" style="width:' + actPct + '%;"></div></div>' +
      '<div class="muted" style="font-size:0.78rem;">Most prevalent clinical active ingredients in Egypt (eg-drugs CC BY 4.0).</div></div>' +
      "</div>";

    html += '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">' +
      '<div class="tabs-bar" style="margin:0;">' +
      '<button type="button" class="tab-btn' + (tab === "diseases" ? " active" : "") + '" data-roadmap-tab="diseases">📋 Conditions (' + esc(rm.diseases.length) + ")</button>" +
      '<button type="button" class="tab-btn' + (tab === "actives" ? " active" : "") + '" data-roadmap-tab="actives">💊 Top 100 Actives (' + esc(rm.top_actives.length) + ")</button>" +
      "</div>" +
      '<input type="search" id="roadmapFilterInput" class="search-input" style="max-width:300px;padding:8px 12px;" placeholder="Filter roadmap..." value="' + esc(filterQ) + '">' +
      "</div>";

    html += '<div class="card" id="roadmapListContainer" style="padding:0;">' + renderRoadmapListBody(state) + "</div>";
    return html;
  }

  function renderRoadmapListBody(state) {
    const rm = (state.bundle && state.bundle.roadmap) || { diseases: [], top_actives: [] };
    const tab = state.uiFilters.roadmapTab || "diseases";
    const normQ = Search.normalizeText(state.uiFilters.roadmapQuery || "");

    if (tab === "actives") {
      const list = (rm.top_actives || []).filter((a) => !normQ || Search.normalizeText(a.active_ingredient).includes(normQ));
      if (!list.length) return '<div style="padding:14px;" class="muted">No matching active ingredients.</div>';
      return list.map((a) => {
        const isReady = a.status === "ready" && a.linked_drug_id;
        return '<div class="roadmap-row">' +
          "<div><strong>" + esc(a.active_ingredient) + "</strong>" +
          '<div class="muted" style="font-size:0.76rem;">' + esc(a.egyptian_products_count) + " EG products • " + esc((a.available_forms || []).slice(0, 3).join(", ")) + "</div></div>" +
          (isReady
            ? '<button type="button" class="drug-link-pill sm" data-open-drug="' + esc(a.linked_drug_id) + '">✅ Open Card</button>'
            : '<span class="badge">⏳ Planned</span>') +
          "</div>";
      }).join("");
    }

    const list = (rm.diseases || []).filter((d) => !normQ || Search.normalizeText(d.name).includes(normQ));
    if (!list.length) return '<div style="padding:14px;" class="muted">No matching conditions.</div>';
    return list.map((d) => {
      const isReady = d.status === "ready" && d.linked_disease_id;
      return '<div class="roadmap-row">' +
        "<div><strong>" + esc(d.name) + "</strong></div>" +
        (isReady
          ? '<button type="button" class="btn-primary sm" data-open-record="disease:' + esc(d.linked_disease_id) + '">✅ Open Protocol</button>'
          : '<span class="badge">⏳ Planned</span>') +
        "</div>";
    }).join("");
  }

  // ==================== 6. CASES & PEARLS ====================
  function renderCasesList(state) {
    const all = Object.values((state.bundle && state.bundle.cases) || {});
    const sub = state.uiFilters.caseSubtype || "all";
    const filtered = sub === "all" ? all : all.filter((c) => c.subtype === sub);

    let html = '<div class="page-header"><div><h2>🗂️ Clinical Cases &amp; Analyzed Prescriptions</h2>' +
      '<p class="page-subtitle">Real encounter analyses with 1-click patient safety profile loading</p></div></div>';

    html += '<div class="filter-pills">' +
      [
        { k: "all", lbl: "All (" + all.length + ")" },
        { k: "clinical_case", lbl: "🩺 Clinical Cases" },
        { k: "analyzed_rx", lbl: "🧾 Analyzed Rx" }
      ].map((f) =>
        '<button type="button" class="filter-pill' + (sub === f.k ? " active" : "") + '" data-case-subtype="' + f.k + '">' + f.lbl + "</button>"
      ).join("") +
      "</div>";

    html += '<div class="grid-2">' + filtered.map((c) =>
      '<div class="card clickable" data-open-record="case:' + esc(c.id) + '">' +
      '<div class="badge-row" style="margin-bottom:6px;"><span class="badge case">' + esc(c.subtype.replace("_", " ").toUpperCase()) + "</span></div>" +
      '<h3 style="margin:4px 0 2px;font-size:1.02rem;">' + esc(c.title_en) + "</h3>" +
      '<div dir="rtl" class="muted" style="font-size:0.86rem;margin-bottom:6px;">' + esc(c.title_ar) + "</div>" +
      '<div style="font-size:0.84rem;">' + esc(c.assessment) + "</div>" +
      "</div>"
    ).join("") + "</div>";

    return html;
  }

  function renderCaseDetail(caseId, state) {
    const c = state.bundle && state.bundle.cases && state.bundle.cases[caseId];
    if (!c) return '<div class="alert-box warn"><h4>Case not found</h4></div>';

    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<button type="button" class="btn-outline sm" data-route="cases">← Cases</button>' +
      '<span class="badge case">' + esc(c.subtype.replace("_", " ").toUpperCase()) + "</span>" +
      "</div>" +
      "<h2>" + esc(c.title_en) + "</h2>" +
      '<p class="page-subtitle" dir="rtl" style="text-align:right;">' + esc(c.title_ar) + "</p>" +
      "</div>" +
      (c.patient ? '<button type="button" class="btn-primary sm" data-apply-case-profile="' + esc(c.id) + '">🛡️ Load Patient Safety Profile</button>' : "") +
      "</div>";

    html += '<div class="card" style="margin-bottom:12px;">' +
      '<div><strong>Presentation:</strong> <span dir="auto">' + esc(Array.isArray(c.presentation) ? c.presentation.join(" • ") : c.presentation) + "</span></div>" +
      '<div style="margin-top:6px;"><strong>Assessment:</strong> <span dir="auto">' + esc(c.assessment) + "</span></div>" +
      "</div>";

    if (Array.isArray(c.prescription) && c.prescription.length) {
      html += '<div class="section-title">💊 Prescription Analysis</div>';
      c.prescription.forEach((item) => {
        const drug = state.bundle.drugs[item.drug_id];
        html += '<div class="rx-step-card">' +
          '<div class="rx-step-top">' +
          (drug ? '<button type="button" class="drug-link-pill" data-open-drug="' + esc(drug.id) + '">💊 ' + esc(drug.generic_name) + "</button>" : "<strong>" + esc(item.drug_id) + "</strong>") +
          (drug ? '<button type="button" class="btn-outline sm" data-add-rx="' + esc(drug.id) + '">+ Rx</button>' : "") +
          "</div>" +
          (item.dose_note ? '<div dir="auto" style="font-size:0.86rem;margin-top:6px;">' + esc(item.dose_note) + "</div>" : "") +
          "</div>";
      });
    }

    if (c.body_md) {
      html += '<div class="section-title">📝 Clinical Discussion</div><div class="card">' + renderMarkdown(c.body_md, state.bundle) + "</div>";
    }
    if (c.sources) html += renderSourcesBox(c.sources);
    return html;
  }

  function renderPearlsList(state) {
    const all = Object.values((state.bundle && state.bundle.pearls) || {});
    let html = '<div class="page-header"><div><h2>⚡ Clinical Pearls &amp; Safety Rules</h2>' +
      '<p class="page-subtitle">High-yield ER &amp; clinic safety reminders</p></div></div>';
    html += '<div class="grid-2">' + all.map((p) =>
      '<div class="card clickable ' + (p.severity === "critical" ? "danger-card" : "warn-card") + '" data-open-record="pearl:' + esc(p.id) + '">' +
      '<div class="badge-row" style="margin-bottom:6px;"><span class="badge ' + (p.severity === "critical" ? "danger" : "warn") + '">' + esc(p.severity.toUpperCase()) + "</span></div>" +
      "<h3>" + esc(p.title_en) + "</h3>" +
      '<div dir="rtl" class="muted" style="margin-bottom:6px;">' + esc(p.title_ar) + "</div>" +
      '<p style="margin:0;font-size:0.86rem;">' + esc(p.summary) + "</p></div>"
    ).join("") + "</div>";
    return html;
  }

  function renderPearlDetail(pearlId, state) {
    const p = state.bundle && state.bundle.pearls && state.bundle.pearls[pearlId];
    if (!p) return '<div class="alert-box warn"><h4>Pearl not found</h4></div>';
    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;"><button type="button" class="btn-outline sm" data-route="pearls">← Pearls</button>' +
      '<span class="badge ' + (p.severity === "critical" ? "danger" : "warn") + '">' + esc(p.severity.toUpperCase()) + "</span></div>" +
      "<h2>" + esc(p.title_en) + "</h2>" +
      '<p class="page-subtitle" dir="rtl" style="text-align:right;">' + esc(p.title_ar) + "</p></div></div>";
    html += '<div class="alert-box ' + (p.severity === "critical" ? "danger" : "warn") + '">' + esc(p.summary) + "</div>";
    if (p.body_md) html += '<div class="card">' + renderMarkdown(p.body_md, state.bundle) + "</div>";
    if (p.sources) html += renderSourcesBox(p.sources);
    return html;
  }

  // ==================== 7. RX BUILDER & CALCULATORS TOOLS ====================
  function renderTools(state) {
    const drugsList = Object.values((state.bundle && state.bundle.drugs) || {});
    const pedsDrugs = drugsList.filter((d) => d.dosing && d.dosing.pediatric && d.dosing.pediatric.allowed);
    const injDrugs = drugsList.filter((d) => (d.formulations || []).some((f) => Calculators.getMgPerMl(f) !== null));

    let html = '<div class="page-header"><div>' +
      "<h2>🧾 Rx Builder &amp; Clinical Calculators</h2>" +
      '<p class="page-subtitle">Encounter Rx Print/PDF • Bahmni Pediatric Rules (mg/kg, mcg/kg, ml/kg, Fixed) • ER mg⇄ml • Safe BMI</p>' +
      "</div></div>";

    // 1. Full Encounter Rx Builder & Safety Auditor
    if (RxBuilder) {
      html += RxBuilder.renderRxBuilderPanel(state);
    }

    // 2. Bahmni Pediatric Dosing Calculator + ER Injection Calculator
    html += '<div class="grid-2">';

    html += '<div class="card">' +
      '<h3 style="margin:0 0 10px;">👶 Pediatric Dosing Calculator (Bahmni Rules)</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Quick-Fill Verified Drug</label><select id="pedsCalcDrug"><option value="">-- Custom / Select Drug --</option>' +
      pedsDrugs.map((d) => '<option value="' + esc(d.id) + '">' + esc(d.generic_name) + "</option>").join("") +
      "</select></div>" +
      '<div class="field"><label>Rule Type</label><select id="pedsCalcRule">' +
      '<option value="mg/kg">mg / kg</option><option value="mcg/kg">mcg / kg</option><option value="ml/kg">ml / kg</option><option value="fixed">Fixed / Block Dose</option>' +
      "</select></div>" +
      '<div class="field"><label>Weight (kg)</label><input type="number" step="0.5" min="1" max="150" id="pedsCalcWeight" value="' + esc(state.childWeightKg || "") + '" placeholder="e.g., 30"></div>' +
      '<div class="field"><label>Dose Rate</label><input type="number" step="0.1" id="pedsCalcMgKg" placeholder="e.g., 15"></div>' +
      '<div class="field"><label>Strength (mg)</label><input type="number" step="0.1" id="pedsCalcStrength" placeholder="e.g., 160"></div>' +
      '<div class="field"><label>Per Volume (ml)</label><input type="number" step="0.1" id="pedsCalcVol" placeholder="e.g., 5"></div>' +
      "</div>" +
      '<div class="calc-result-box" id="pedsCalcOutput"><span class="muted">Enter weight and dose rate (or select a drug) to calculate.</span></div>' +
      "</div>";

    html += '<div class="card">' +
      '<h3 style="margin:0 0 10px;">💉 Emergency Injection Calculator (mg ⇄ ml)</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Quick-Fill Injectable</label><select id="injCalcDrug"><option value="">-- Custom / Select Ampoule --</option>' +
      injDrugs.map((d) => '<option value="' + esc(d.id) + '">' + esc(d.generic_name) + "</option>").join("") +
      "</select></div>" +
      '<div class="field"><label>Mode</label><select id="injCalcMode"><option value="mg_to_ml">mg → Draw ml</option><option value="ml_to_mg">ml → Dose mg</option></select></div>' +
      '<div class="field"><label>Ampoule Strength (mg)</label><input type="number" step="0.1" id="injCalcStrength" placeholder="e.g., 75"></div>' +
      '<div class="field"><label>Ampoule Volume (ml)</label><input type="number" step="0.1" id="injCalcVol" placeholder="e.g., 3"></div>' +
      '<div class="field"><label>Target Value</label><input type="number" step="0.1" id="injCalcInput" placeholder="e.g., 50"></div>' +
      "</div>" +
      '<div class="calc-result-box" id="injCalcOutput"><span class="muted">Enter ampoule strength, volume, and target dose.</span></div>' +
      "</div>";

    html += "</div>";

    // 3. Safe BMI Calculator
    html += '<div class="card" style="margin-top:12px;">' +
      '<h3 style="margin:0 0 10px;">📏 Safe BMI Calculator (with Physiological Guardrails)</h3>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Weight (kg) [2–350]</label><input type="number" step="0.1" id="bmiCalcWeight" placeholder="e.g., 78"></div>' +
      '<div class="field"><label>Height (cm) [40–250]</label><input type="number" step="0.5" id="bmiCalcHeight" placeholder="e.g., 172"></div>' +
      "</div>" +
      '<div class="calc-result-box" id="bmiCalcOutput"><span class="muted">Enter weight (kg) and height (cm) to compute BMI.</span></div>' +
      "</div>";

    return html;
  }

  // ==================== 8. QUICK SHIFT NOTES ====================
  function renderNotes(state) {
    let html = '<div class="page-header"><div><h2>📝 Quick Shift Notes (Offline)</h2>' +
      '<p class="page-subtitle">Capture ER/clinic cases &amp; drugs offline, then export Markdown to commit into Clinic OS</p></div>' +
      '<div class="badge-row">' +
      '<button type="button" class="btn-outline sm" id="btnExportNotes">⬇️ Export JSON</button>' +
      '<label class="btn-outline sm" style="cursor:pointer;">⬆️ Import JSON<input type="file" id="inputImportNotes" accept=".json" style="display:none;"></label>' +
      "</div></div>";

    html += '<form class="card" id="quickNoteForm" style="margin-bottom:16px;">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Title</label><input type="text" id="noteTitle" dir="auto" required placeholder="e.g., Knee OA case in HTN/DM patient"></div>' +
      '<div class="field"><label>Category</label><select id="noteCategory"><option value="clinical_case">Clinical Case</option><option value="drug_update">New Drug / Dose</option><option value="protocol_idea">Protocol Idea</option><option value="pearl">Clinical Pearl</option></select></div>' +
      '<div class="field"><label>Tags (comma-separated)</label><input type="text" id="noteTags" placeholder="er, orthopedics, nsaid"></div>' +
      "</div>" +
      '<div class="field" style="margin-bottom:10px;"><label>Details</label><textarea id="noteBody" rows="3" dir="auto" required placeholder="Write clinical details, doses, or follow-up notes..."></textarea></div>' +
      '<button type="submit" class="btn-primary sm">💾 Save Shift Note Offline</button></form>';

    if (!state.notes.length) {
      html += '<div class="card"><span class="muted">No shift notes saved yet.</span></div>';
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
    renderDrugsResultsBody: renderDrugsResultsBody,
    renderDrugDrawerContent: renderDrugDrawerContent,
    renderMarketDrugDrawerContent: renderMarketDrugDrawerContent,
    renderAtlasDrawerContent: renderAtlasDrawerContent,
    renderRoadmap: renderRoadmap,
    renderRoadmapListBody: renderRoadmapListBody,
    renderCasesList: renderCasesList,
    renderCaseDetail: renderCaseDetail,
    renderPearlsList: renderPearlsList,
    renderPearlDetail: renderPearlDetail,
    renderTools: renderTools,
    renderNotes: renderNotes
  };
})(window);
