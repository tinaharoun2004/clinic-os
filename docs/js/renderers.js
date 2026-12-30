/* Clinic OS v2.3.1 UI Renderers (Unified Rx Sheet, SA STG 1,277 Compendium, Clickable Actives, Autocomplete, Sub-Group EG Market, Notes+Cases) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Safety = ClinicOS.Safety;
  const Calculators = ClinicOS.Calculators;
  const Search = ClinicOS.Search;
  const MarketDB = ClinicOS.MarketDB;
  const STGDb = ClinicOS.STGDb;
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

  // -------------------- CLICKABLE ACTIVE INGREDIENT HELPER --------------------
  function renderClickableActiveHtml(activeStr, state, opts) {
    const o = opts || {};
    const compact = Boolean(o.compact);
    const raw = String(activeStr || "").trim();
    if (!raw) return '<span class="muted">Unspecified</span>';

    const drugsMap = (state && state.bundle && state.bundle.drugs) || {};
    const resolved = MarketDB && typeof MarketDB.resolveActiveIngredient === "function"
      ? MarketDB.resolveActiveIngredient(raw)
      : { raw: raw, linkedDrugId: MarketDB ? MarketDB.findLinkedClinicalDrugId(raw) : null, marketCount: 0, parts: [{ name: raw, linkedDrugId: null, marketCount: 0 }] };

    const parts = resolved.parts && resolved.parts.length ? resolved.parts : [{ name: raw, linkedDrugId: resolved.linkedDrugId, marketCount: resolved.marketCount }];
    const sizeCls = compact ? " sm" : "";

    const pieces = [];
    if (parts.length > 1 && resolved.linkedDrugId && drugsMap[resolved.linkedDrugId] && !compact) {
      pieces.push(
        '<button type="button" class="active-link-pill verified' + sizeCls + '" data-open-drug="' + esc(resolved.linkedDrugId) + '" title="Open Verified Combination Clinical Card">✅ ' +
        esc(drugsMap[resolved.linkedDrugId].generic_name) + " ↗</button>"
      );
    }

    const partBtns = parts.map((p) => {
      const hasCard = Boolean(p.linkedDrugId && drugsMap[p.linkedDrugId]);
      if (hasCard) {
        return '<button type="button" class="active-link-pill verified' + sizeCls + '" data-open-drug="' + esc(p.linkedDrugId) + '" title="Open Verified Clinical Card (Doses & Safety)">✅ ' +
          esc(p.name) + " ↗</button>";
      }
      const cntLbl = !compact && p.marketCount > 0 ? " (" + esc(p.marketCount) + " EG)" : "";
      return '<button type="button" class="active-link-pill market' + sizeCls + '" data-open-active="' + esc(p.name) + '" title="View all Egyptian brands containing ' + esc(p.name) + '">🔬 ' +
        esc(p.name) + cntLbl + " ↗</button>";
    });

    if (pieces.length) {
      return '<span class="active-link-group">' + pieces.join(" ") + '<span class="active-link-sep">•</span>' + partBtns.join('<span class="active-link-sep">+</span>') + "</span>";
    }
    return '<span class="active-link-group">' + partBtns.join('<span class="active-link-sep">+</span>') + "</span>";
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
    if (/gastro|ppi|\bgi\b|antiemetic/.test(cls)) return "gi";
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
      '<img class="atlas-thumb" src="' + esc(imgUrl) + '" alt="' + esc(item.title) + '" loading="eager" decoding="async">' +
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
    const mkt = state.marketStatus || {};
    const stgSt = state.stgStatus || {};

    let html = '<div class="page-header"><div>' +
      "<h2>🩺 Clinic OS v2.3 — Point-of-Care Dashboard</h2>" +
      '<p class="page-subtitle">Instant offline ER &amp; Outpatient reference • 1,277 disease protocols • 9-flag safety guard • 27,617 Egyptian drugs</p>' +
      "</div>" +
      '<div class="badge-row">' +
      '<button type="button" class="btn-primary sm" data-route="tools">🧾 Open Rx Builder</button>' +
      '<button type="button" class="btn-outline sm" data-route="diseases">🌍 1,277 Diseases</button>' +
      "</div></div>";

    if (state.bundleMissing) {
      html += renderMissingBundleNotice();
    }

    const mktCount = mkt.count || counts.market_drugs || 0;
    const mktSub = mkt.ready ? "Offline IndexedDB Ready" : (mkt.loading ? "Syncing IndexedDB..." : "Egyptian Market");
    const stgGen = stgSt.generalCount || counts.stg_general_diseases || 0;
    const stgTotal = stgSt.count || counts.stg_diseases || 0;
    const stgSub = stgSt.ready
      ? "🌍 SA STG Compendium (+" + (counts.diseases || 0) + " EG)"
      : (stgSt.loading ? "Syncing STG Offline..." : "🌍 Disease Directory");

    html += '<div class="grid-4" style="margin-bottom:16px;">' +
      '<div class="stat-card" data-route="diseases"><div class="stat-num">' + esc((stgGen || stgTotal || counts.diseases || 0).toLocaleString()) + '</div><div class="stat-lbl">' + esc(stgSub) + "</div></div>" +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc(counts.drugs || 0) + '</div><div class="stat-lbl">💊 Verified Clinical Drugs</div></div>' +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc((state.atlasStatus && state.atlasStatus.count) || counts.atlas_images || 0) + '</div><div class="stat-lbl">🖼️ Offline Visual Box Atlas</div></div>' +
      '<div class="stat-card" data-route="drugs"><div class="stat-num">' + esc(mktCount ? mktCount.toLocaleString() : "0") + '</div><div class="stat-lbl">🇪🇬 ' + esc(mktSub) + "</div></div>" +
      "</div>";

    html += '<div class="section-title">⚡ Quick Start &amp; Workflows</div>';
    html += '<div class="grid-3" style="margin-bottom:14px;">' +
      '<div class="card clickable" data-route="diseases"><strong>📋 Diseases &amp; Unified Rx Sheet</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">Verified Egyptian protocols (1-sheet Rx) + 1,190 offline SA STG conditions linked to 27k EG drugs.</p></div>' +
      '<div class="card clickable" data-route="tools"><strong>🧾 Rx Builder &amp; Calculators</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">Live drug search, duplicate/DOSEDURH audit, clean PDF Rx, Bahmni pediatric dosing &amp; BMI.</p></div>' +
      '<div class="card clickable" data-route="drugs"><strong>💊 Guided Drug Selector &amp; Atlas</strong><p class="muted" style="margin:4px 0 0;font-size:0.82rem;">14 families • Sub-Group EG Market filter, clickable active ingredients &amp; ' + esc((state.atlasStatus && state.atlasStatus.count) || counts.atlas_images || 0) + ' offline photos.</p></div>' +
      "</div>";

    if (Array.isArray(state.recentItems) && state.recentItems.length) {
      html += '<div class="section-title">🕒 Recently Opened</div><div class="badge-row" style="margin-bottom:14px;">' +
        state.recentItems.map((it) => {
          if (it.type === "drug") {
            return '<button type="button" class="drug-link-pill" data-open-drug="' + esc(it.id) + '">💊 ' + esc(it.title) + "</button>";
          }
          if (it.type === "stg") {
            return '<button type="button" class="btn-outline sm" data-open-stg-disease="' + esc(it.id) + '">🌍 ' + esc(it.title) + "</button>";
          }
          return '<button type="button" class="btn-outline sm" data-open-record="' + esc(it.type + ":" + it.id) + '">' + esc(it.title) + "</button>";
        }).join("") +
        "</div>";
    }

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

  // ==================== 2. LIVE AUTOCOMPLETE DROPDOWN & GLOBAL SEARCH (NO CASES) ====================
  function renderAutocompleteDropdown(suggestions, activeIndex) {
    if (!suggestions || !suggestions.query) return "";
    const items = suggestions.items || [];
    const q = suggestions.query;

    if (!items.length) {
      return (
        '<div class="suggest-empty">No instant matches for "' + esc(q) + '" — press <strong>Enter</strong> to run full search.</div>' +
        '<button type="button" class="suggest-footer-btn" data-commit-search="1">🔍 Search all records for "' + esc(q) + '"</button>'
      );
    }

    let html = "";
    let lastGroup = "";
    const groupLabels = {
      verified: "✅ VERIFIED LIBRARY",
      stg: "🌍 SA STG DISEASE COMPENDIUM",
      market: "🇪🇬 EGYPTIAN MARKET (27k)"
    };

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.group !== lastGroup) {
        html += '<div class="suggest-group-hdr">' + esc(groupLabels[it.group] || it.group) + "</div>";
        lastGroup = it.group;
      }
      const isHi = i === activeIndex;
      html +=
        '<button type="button" class="suggest-item' + (isHi ? " highlighted" : "") + '" role="option" aria-selected="' + (isHi ? "true" : "false") + '" ' +
        'data-suggest-kind="' + esc(it.kind) + '" data-suggest-id="' + esc(it.id) + '" data-suggest-idx="' + i + '">' +
        '<div class="suggest-main">' +
        '<div class="suggest-title-line">' +
        '<span class="badge ' + esc(it.badgeClass) + ' sm">' + esc(it.badge) + "</span>" +
        '<strong class="suggest-title" dir="auto">' + esc(it.title) + "</strong>" +
        "</div>" +
        (it.arabic ? '<div class="suggest-ar" dir="rtl">' + esc(it.arabic) + "</div>" : "") +
        (it.subtitle ? '<div class="suggest-sub" dir="auto">' + esc(it.subtitle) + "</div>" : "") +
        "</div>" +
        (it.meta ? '<div class="suggest-meta">' + esc(it.meta) + "</div>" : "") +
        "</button>";
    }

    html += '<button type="button" class="suggest-footer-btn" data-commit-search="1">🔍 View all results for "' + esc(q) + '" (Enter)</button>';
    return html;
  }

  function renderSearchResults(state) {
    const q = state.searchQuery.trim();
    let typeFilter = state.uiFilters.searchType || "all";
    if (typeFilter === "case") typeFilter = "all";

    const libResults = Search.searchIndex(q, (state.bundle && state.bundle.search_index) || [], typeFilter === "market" ? "all" : typeFilter);
    const showLib = typeFilter !== "market";

    const stgResults = (typeFilter === "all" || typeFilter === "disease") && STGDb && STGDb.isReady()
      ? STGDb.search(q, { limit: typeFilter === "disease" ? 30 : 12 })
      : [];

    const marketResults = (typeFilter === "all" || typeFilter === "market" || typeFilter === "drug") && MarketDB && MarketDB.isReady()
      ? MarketDB.search(q, { limit: typeFilter === "market" ? 40 : 15 })
      : [];

    let html = '<div class="page-header"><div>' +
      '<h2>🔍 Search: "' + esc(q) + '"</h2>' +
      '<p class="page-subtitle">' +
      esc(libResults.length) + " verified • " +
      esc(stgResults.length) + " SA STG disease(s) • " +
      esc(marketResults.length) + " Egyptian market match(es)</p>" +
      "</div>" +
      '<button type="button" class="btn-outline sm" id="btnExitSearchView">✕ Close Search</button></div>';

    const tabs = [
      { k: "all", lbl: "All Results" },
      { k: "disease", lbl: "📋 Diseases (" + (libResults.filter((x) => x.type === "disease").length + stgResults.length) + ")" },
      { k: "drug", lbl: "💊 Verified Drugs" },
      { k: "market", lbl: "🇪🇬 Egyptian Market (27k)" },
      { k: "pearl", lbl: "⚡ Pearls" }
    ];
    html += '<div class="filter-pills">' +
      tabs.map((t) =>
        '<button type="button" class="filter-pill' + (typeFilter === t.k ? " active" : "") + '" data-search-filter="' + t.k + '">' + t.lbl + "</button>"
      ).join("") +
      "</div>";

    if (showLib) {
      html += '<div class="section-title">✅ Verified Clinic OS Library (' + esc(libResults.length) + ")</div>";
      if (!libResults.length) {
        html += '<p class="muted" style="font-size:0.86rem;">No verified Egyptian Clinic OS cards matched "' + esc(q) + '" — check the SA STG Disease Compendium &amp; 27k Egyptian Market below.</p>';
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

    if (typeFilter === "all" || typeFilter === "disease") {
      html += '<div class="section-title">🌍 Clinical Reference Directory — SA STG (' + esc(stgResults.length) + " shown)</div>";
      if (!STGDb || !STGDb.isReady()) {
        const msg = state.stgStatus && state.stgStatus.loading
          ? "Loading 1,277 offline SA STG clinical guidelines into IndexedDB..."
          : "SA STG clinical directory is loading — refresh or tap Check Library Update while online.";
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">' + esc(msg) + "</span></div>";
      } else if (!stgResults.length) {
        html += '<p class="muted" style="font-size:0.85rem;">No SA STG reference guidelines matched "' + esc(q) + '".</p>';
      } else {
        html += '<div class="grid-2">' + stgResults.map(renderStgDiseaseCardHtml).join("") + "</div>";
      }
    }

    const atlasMatches = (typeFilter === "all" || typeFilter === "drug" || typeFilter === "market") && DrugImages
      ? DrugImages.getAtlasItems({ query: q }).slice(0, 12)
      : [];
    if (atlasMatches.length) {
      if (DrugImages && typeof DrugImages.warmAtlasImages === "function") {
        DrugImages.warmAtlasImages(atlasMatches, 12);
      }
      html += '<div class="section-title">🖼️ Personal Visual Drug Atlas (' + esc(atlasMatches.length) + " shown)</div>";
      html += '<div class="atlas-grid">' + atlasMatches.map(renderAtlasCardHtml).join("") + "</div>";
    }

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
            '<div class="muted active-inline-row" style="font-size:0.8rem;margin-top:6px;">Active: ' + renderClickableActiveHtml(m.active, state, { compact: true }) +
            (m.company ? ' <span class="muted">• ' + esc(m.company) + "</span>" : "") + "</div>" +
            (hasClinical
              ? '<div style="margin-top:8px;"><button type="button" class="drug-link-pill sm" data-open-drug="' + esc(m.linkedDrugId) + '">✅ Open Verified Clinical Card</button></div>'
              : "") +
            "</div>";
        }).join("") + "</div>";
      }
    }

    return html;
  }

  // ==================== 3. DUAL-LAYER DISEASES (VERIFIED EG + SA STG 1,277) & UNIFIED RX SHEET ====================
  function renderStgDiseaseCardHtml(rec) {
    const lvlBadge = rec.pub === "phc"
      ? '<span class="badge stg-phc">🏥 PHC</span>'
      : (rec.pub === "adult"
        ? '<span class="badge stg-adult">🚑 Adult Hosp</span>'
        : '<span class="badge stg-paed">👶 Paed Hosp</span>');
    const specMeta = STGDb ? STGDb.getSpecialtyMeta(rec.specialty) : { icon: "📋", en: rec.specialty };
    const medsCnt = Array.isArray(rec.meds) ? rec.meds.length : 0;
    const secs = rec.sections || {};
    const snippetRaw = secs.description || rec.parent_overview || secs.diagnosis || secs.general_measures || "";
    const snippet = snippetRaw ? snippetRaw.replace(/\s+/g, " ").slice(0, 145) + (snippetRaw.length > 145 ? "…" : "") : "";

    return (
      '<div class="card clickable stg-card" data-open-stg-disease="' + esc(rec.id) + '">' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      lvlBadge +
      '<span class="badge">' + esc(specMeta.icon + " " + specMeta.en) + "</span>" +
      (rec.icd10 ? '<span class="badge mono">' + esc(String(rec.icd10).split("/")[0]) + "</span>" : "") +
      (medsCnt ? '<span class="badge drug">💊 ' + esc(medsCnt) + "</span>" : "") +
      "</div>" +
      '<h3 style="margin:4px 0 3px;font-size:1rem;" dir="auto">' + esc(rec.title) + "</h3>" +
      '<div class="muted" style="font-size:0.76rem;margin-bottom:4px;">§' + esc(rec.code) + " • " + esc(rec.chapter_name) + "</div>" +
      (snippet ? '<p class="muted" style="margin:0;font-size:0.8rem;line-height:1.45;">' + esc(snippet) + "</p>" : "") +
      "</div>"
    );
  }

  function renderStgListBody(state) {
    if (!STGDb || !STGDb.isReady()) {
      const msg = state.stgStatus && state.stgStatus.loading
        ? "Loading 1,277 offline SA STG clinical guidelines into IndexedDB..."
        : "SA STG clinical directory is loading — connect briefly or tap Check Library Update once deployed.";
      return '<div class="card"><span class="muted" style="font-size:0.85rem;">' + esc(msg) + "</span></div>";
    }

    const f = state.uiFilters || {};
    const level = f.stgLevel || "all";
    const spec = f.stgSpecialty || "all";
    const includeHivTb = Boolean(f.stgIncludeHivTb || spec === "hiv_tb");
    const q = f.stgQuery || "";
    const limit = f.stgLimit || 36;

    const data = STGDb.browse({
      level: level,
      specialty: spec,
      includeHivTb: includeHivTb,
      query: q,
      limit: limit
    });

    if (!data.items.length) {
      return '<div class="card"><span class="muted" style="font-size:0.85rem;">No SA STG conditions match these filters. Try clearing a filter or searching in English/Arabic.</span></div>';
    }

    let html = '<div class="muted" style="font-size:0.78rem;margin-bottom:8px;">Showing <strong>' +
      esc(data.items.length) + "</strong> of <strong>" + esc(data.total.toLocaleString()) + "</strong> SA STG reference guidelines</div>";
    html += '<div class="grid-2">' + data.items.map(renderStgDiseaseCardHtml).join("") + "</div>";

    if (data.total > data.items.length) {
      html += '<div style="text-align:center;margin-top:14px;">' +
        '<button type="button" class="btn-outline" data-load-more-stg="40">⬇️ Show More (' +
        esc(data.items.length) + " of " + esc(data.total.toLocaleString()) + ")</button></div>";
    }
    return html;
  }

  function renderDiseasesList(state) {
    const all = Object.values((state.bundle && state.bundle.diseases) || {});
    const f = state.uiFilters || {};
    const settingFilter = f.diseaseSetting || "all";
    const filtered = settingFilter === "all"
      ? all
      : all.filter((d) => (d.setting || []).includes(settingFilter));

    const stgCounts = STGDb && STGDb.isReady() ? STGDb.getCounts() : { total: 0, general: 0, hivTb: 0, byLevel: { phc: 0, adult: 0, paed: 0 } };
    const stgLevel = f.stgLevel || "all";
    const stgSpec = f.stgSpecialty || "all";
    const stgIncludeHivTb = Boolean(f.stgIncludeHivTb || stgSpec === "hiv_tb");
    const stgQ = f.stgQuery || "";

    let html = '<div class="page-header"><div>' +
      "<h2>📋 Diseases &amp; Clinical Protocols</h2>" +
      '<p class="page-subtitle">Layer 1: Verified Egyptian Protocols (with Unified Rx Sheet) • Layer 2: ' +
      esc((stgCounts.general || 1190).toLocaleString()) + "+ SA STG Offline Compendium</p></div>" +
      '<div class="badge-row">' +
      '<button type="button" class="btn-outline sm" data-jump-to="stgDirectorySection">🌍 Jump to 1,277 STG</button>' +
      '<button type="button" class="btn-ghost sm" data-route="roadmap">🗺️ Roadmap</button>' +
      "</div></div>";

    html += '<div class="section-title">✅ Layer 1 — Verified Egyptian Clinical Protocols (' + esc(filtered.length) + ")</div>";
    html += '<div class="filter-pills">' +
      [
        { k: "all", lbl: "All (" + all.length + ")" },
        { k: "er", lbl: "🚑 ER" },
        { k: "outpatient", lbl: "🏠 Outpatient" },
        { k: "icu", lbl: "🏥 ICU" }
      ].map((fp) =>
        '<button type="button" class="filter-pill' + (settingFilter === fp.k ? " active" : "") + '" data-disease-setting="' + fp.k + '">' + fp.lbl + "</button>"
      ).join("") +
      "</div>";

    if (!filtered.length) {
      html += '<div class="card" style="margin-bottom:18px;"><p class="muted" style="margin:0;">No verified Egyptian protocols in this filter yet — browse the SA STG Compendium below.</p></div>';
    } else {
      html += '<div class="grid-2" style="margin-bottom:20px;">' + filtered.map((d) =>
        '<div class="card clickable" data-open-record="disease:' + esc(d.id) + '">' +
        '<div class="badge-row" style="margin-bottom:6px;">' +
        '<span class="badge safe">✅ VERIFIED EG</span>' +
        '<span class="badge drug">📝 Rx Sheet</span>' +
        (d.setting || []).map((s) => '<span class="badge disease">' + esc(s.toUpperCase()) + "</span>").join("") +
        (d.specialty || []).map((sp) => '<span class="badge">' + esc(sp) + "</span>").join("") +
        "</div>" +
        '<h3 style="margin:4px 0 2px;font-size:1.05rem;">' + esc(d.title_en) + "</h3>" +
        '<div dir="rtl" class="muted" style="font-size:0.9rem;margin-bottom:6px;">' + esc(d.title_ar) + "</div>" +
        (d.definition ? '<p class="muted" style="margin:0 0 6px;font-size:0.82rem;">' + esc(d.definition) + "</p>" : "") +
        '<div class="muted" style="font-size:0.76rem;">🚨 ' + esc((d.red_flags || []).length) + " Red Flags • Open Unified Rx Sheet &amp; Protocol</div>" +
        "</div>"
      ).join("") + "</div>";
    }

    html += '<div id="stgDirectorySection" class="section-title">' +
      "<span>🌍 Layer 2 — SA STG Clinical Reference Compendium (" + esc(stgCounts.general ? stgCounts.general.toLocaleString() : "1,190") + " General Conditions)</span>" +
      '<button type="button" class="filter-pill' + (stgIncludeHivTb ? " active" : "") + '" data-toggle-stg-hiv="1" style="text-transform:none;">🔬 ' +
      (stgIncludeHivTb ? "Showing HIV/TB (" + esc(stgCounts.hivTb) + ")" : "Include HIV/TB (" + esc(stgCounts.hivTb || 87) + ")") + "</button>" +
      "</div>";

    html += '<div class="guided-filter-panel">';
    html += '<div class="stg-search-row">' +
      '<input type="search" id="stgDiseaseFilterInput" class="search-input" dir="auto" style="padding:8px 12px;" placeholder="Filter 1,277 diseases (English / Arabic / ICD-10: Asthma, DVT, ربو, لوز, J45)..." value="' + esc(stgQ) + '">' +
      ((stgLevel !== "all" || stgSpec !== "all" || stgQ.trim())
        ? '<button type="button" class="btn-ghost sm" data-reset-stg-filters="1">✕ Reset</button>'
        : "") +
      "</div>";

    const levels = (STGDb && STGDb.LEVEL_CATALOG) || [
      { id: "all", icon: "🌍", en: "All Levels" },
      { id: "phc", icon: "🏥", en: "Primary Care (PHC)" },
      { id: "adult", icon: "🚑", en: "Adult Hospital / ER" },
      { id: "paed", icon: "👶", en: "Paediatric Hospital" }
    ];
    html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Care Level:</span>' +
      levels.map((lv) => {
        const cnt = lv.id === "all" ? stgCounts.general : (stgCounts.byLevel && stgCounts.byLevel[lv.id]) || 0;
        return '<button type="button" class="filter-pill' + (stgLevel === lv.id ? " active" : "") + '" data-stg-level="' + esc(lv.id) + '">' +
          lv.icon + " " + esc(lv.en) + (cnt ? " (" + esc(cnt) + ")" : "") + "</button>";
      }).join("") +
      "</div>";

    const specs = (STGDb && STGDb.SPECIALTY_CATALOG) || [];
    const visibleSpecs = specs.filter((sp) => sp.id !== "hiv_tb" || stgIncludeHivTb);
    html += '<div class="guided-filter-row"><span class="guided-filter-lbl">Specialty:</span>' +
      '<button type="button" class="filter-pill' + (stgSpec === "all" ? " active" : "") + '" data-stg-specialty="all">All Specialties</button>' +
      visibleSpecs.map((sp) =>
        '<button type="button" class="filter-pill' + (stgSpec === sp.id ? " active" : "") + '" data-stg-specialty="' + esc(sp.id) + '">' +
        sp.icon + " " + esc(sp.en) + "</button>"
      ).join("") +
      "</div>";
    html += "</div>";

    html += '<div id="stgListContainer">' + renderStgListBody(state) + "</div>";
    return html;
  }

  function renderStgFormattedText(text) {
    if (!text) return "";
    const lines = String(text).split("\n");
    let html = '<div class="stg-prose">';
    let inList = false;

    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) {
        if (inList) { html += "</ul>"; inList = false; }
        continue;
      }
      const isBullet = /^[»•\-–>▪o]\s+/.test(s);
      if (isBullet) {
        if (!inList) { html += "<ul>"; inList = true; }
        const body = s.replace(/^[»•\-–>▪o]\s+/, "");
        html += "<li>" + esc(body) + "</li>";
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        const isSubHead = (s.endsWith(":") && s.length < 90) || (/^(STEP\s+\d+|Children|Adults|Infants|CAUTION|Note:)/i.test(s) && s.length < 95);
        if (isSubHead) {
          html += '<div class="stg-subhead">' + esc(s) + "</div>";
        } else {
          html += "<p>" + esc(s) + "</p>";
        }
      }
    }
    if (inList) html += "</ul>";
    html += "</div>";
    return html;
  }

  function renderStgDiseaseDetail(stgId, state) {
    const rec = STGDb && STGDb.isReady() ? STGDb.getById(stgId) : null;
    if (!rec) {
      return '<div class="alert-box warn"><h4>Reference condition not found</h4><button type="button" class="btn-outline sm" data-route="diseases">← Back to Diseases</button></div>';
    }

    const lvlMeta = STGDb.getLevelMeta(rec.pub);
    const specMeta = STGDb.getSpecialtyMeta(rec.specialty);
    const relatedLevels = STGDb.getRelatedLevels(rec);
    const secs = rec.sections || {};
    const meds = Array.isArray(rec.meds) ? rec.meds : [];

    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<button type="button" class="btn-outline sm" data-route="diseases">← Diseases</button>' +
      '<span class="badge stg-' + esc(rec.pub) + '">' + esc(lvlMeta.icon + " " + lvlMeta.en) + "</span>" +
      '<span class="badge">' + esc(specMeta.icon + " " + specMeta.en) + "</span>" +
      '<span class="badge mono">§' + esc(rec.code) + "</span>" +
      (rec.icd10 ? '<span class="badge mono">ICD-10: ' + esc(rec.icd10) + "</span>" : "") +
      "</div>" +
      '<h2 dir="auto">' + esc(rec.title) + "</h2>" +
      '<p class="page-subtitle">' + esc(rec.chapter_name) + " — South Africa NDoH Standard Treatment Guideline (2025–2029 Cycle)</p>" +
      "</div></div>";

    html += '<div class="alert-box info" style="margin-bottom:12px;">' +
      "<h4>🌍 Clinical Reference Guideline (Layer 2 — SA STG / EML)</h4>" +
      '<div dir="rtl" style="font-size:0.84rem;">مرجع سريري عالمي موثّق للاستخدام الأوفلاين. اضغط على أي دواء في جدول العلاج أدناه لفتح كارتك المصري الموثّق أو استعراض البدائل المتوفرة في الصيدليات المصرية بالأسعار.</div></div>';

    html += '<div class="quick-jump-bar">';
    if (meds.length) {
      html += '<button type="button" class="btn-primary sm" data-jump-to="stgMedsTable">💊 جدول الأدوية والربط بالسوق المصري (' + esc(meds.length) + ")</button>";
    }
    if (secs.medicine_treatment) {
      html += '<button type="button" class="btn-outline sm" data-jump-to="stgMedProtocol">📋 بروتوكول العلاج التفصيلي</button>';
    }
    if (secs.referral) {
      html += '<button type="button" class="btn-ghost sm" data-jump-to="stgReferralSec">🚑 التحويل والخطورة</button>';
    }
    relatedLevels.forEach((rel) => {
      const rl = STGDb.getLevelMeta(rel.pub);
      html += '<button type="button" class="btn-outline sm" data-open-stg-disease="' + esc(rel.id) + '">🔀 ' + esc(rl.icon + " " + rl.en) + "</button>";
    });
    html += "</div>";

    const descText = secs.description || secs.intro || "";
    if (rec.parent_overview && !secs.description) {
      html += '<div class="definition-box"><strong>📖 Overview (Parent Section):</strong>' + renderStgFormattedText(rec.parent_overview) + "</div>";
    }
    if (descText) {
      html += '<div class="section-title">📖 Description &amp; Clinical Presentation</div>' +
        '<div class="card stg-sec-card">' + renderStgFormattedText(descText) + "</div>";
    }

    const diagParts = [];
    if (secs.diagnosis) diagParts.push({ lbl: "🔬 Diagnostic Criteria & Diagnosis", txt: secs.diagnosis });
    if (secs.investigations) diagParts.push({ lbl: "🧪 Investigations", txt: secs.investigations });
    if (secs.monitoring) diagParts.push({ lbl: "📈 Monitoring", txt: secs.monitoring });
    if (diagParts.length) {
      html += '<div class="section-title">🧪 Diagnosis, Investigations &amp; Monitoring</div>';
      diagParts.forEach((dp) => {
        html += '<div class="card stg-sec-card" style="margin-bottom:10px;"><h4 style="margin:0 0 8px;">' + dp.lbl + "</h4>" + renderStgFormattedText(dp.txt) + "</div>";
      });
    }

    if (secs.caution) {
      html += '<div class="alert-box warn"><h4>⚠️ Clinical Caution</h4>' + renderStgFormattedText(secs.caution) + "</div>";
    }

    if (secs.general_measures) {
      html += '<div class="section-title">🌿 General &amp; Non-Pharmacological Measures</div>' +
        '<div class="card stg-sec-card">' + renderStgFormattedText(secs.general_measures) + "</div>";
    }

    if (meds.length) {
      html += '<div id="stgMedsTable" class="section-title">💊 Essential Medicines Table — Linked to 27k Egyptian Market (' + esc(meds.length) + ")</div>";
      html += '<div class="table-wrap"><table class="clinical-table"><thead><tr>' +
        "<th>Medicine (INN) &amp; Egypt Link</th><th>Dose &amp; Schedule</th><th>Route / Form</th><th>Population &amp; Note</th>" +
        "</tr></thead><tbody>";

      meds.forEach((m) => {
        const links = STGDb.resolveMedicineLinks(m.drug);
        let drugCell = "";
        if (links.clinicalDrugId && state.bundle && state.bundle.drugs && state.bundle.drugs[links.clinicalDrugId]) {
          drugCell =
            '<button type="button" class="active-link-pill verified sm" data-open-drug="' + esc(links.clinicalDrugId) + '">✅ ' + esc(m.drug) + " ↗</button>" +
            '<div class="stg-eg-status ok">✅ Verified Card' + (links.marketCount ? " • " + esc(links.marketCount) + " EG brands" : "") + "</div>";
        } else if (links.availableInEgypt === true) {
          drugCell =
            '<button type="button" class="active-link-pill market sm" data-open-active="' + esc(m.drug) + '">🔬 ' + esc(m.drug) + " ↗</button>" +
            '<div class="stg-eg-status eg">🇪🇬 ' + esc(links.marketCount) + " EG brand(s)" +
            (links.cheapestPrice ? " (from " + esc(links.cheapestPrice) + " EGP)" : "") + "</div>";
        } else if (links.availableInEgypt === false) {
          drugCell =
            '<button type="button" class="active-link-pill warn sm" data-open-active="' + esc(m.drug) + '">' + esc(m.drug) + "</button>" +
            '<div class="stg-eg-status missing" dir="rtl">⚠️ غير متوفر بالسوق المصري — راجع البديل المحلي</div>';
        } else {
          drugCell = "<strong>" + esc(m.drug) + "</strong>";
        }

        const schedParts = [m.dose, m.interval, m.duration].filter(Boolean).join(" • ");
        const awareBadge = m.aware
          ? ' <span class="badge ' + (m.aware === "Access" ? "safe" : (m.aware === "Watch" ? "warn" : "danger")) + '">' + esc(m.aware) + "</span>"
          : "";

        html += "<tr>" +
          "<td>" + drugCell + awareBadge + "</td>" +
          "<td><strong>" + esc(schedParts || "See STG text below") + "</strong></td>" +
          "<td>" + esc([m.route, m.form].filter(Boolean).join(" / ") || "—") + "</td>" +
          '<td style="font-size:0.78rem;">' +
          (m.pop ? '<span class="badge">' + esc(m.pop) + "</span> " : "") +
          esc(m.note || "") +
          "</td></tr>";
      });

      html += "</tbody></table></div>";
    }

    if (secs.medicine_treatment) {
      html += '<div id="stgMedProtocol" class="section-title">📋 Detailed Medicine Treatment Protocol (STG)</div>' +
        '<div class="card stg-sec-card">' + renderStgFormattedText(secs.medicine_treatment) + "</div>";
    }

    if (secs.surgical_treatment) {
      html += '<div class="section-title">🔪 Surgical Treatment</div>' +
        '<div class="card stg-sec-card">' + renderStgFormattedText(secs.surgical_treatment) + "</div>";
    }

    if (secs.referral) {
      html += '<div id="stgReferralSec" class="alert-box danger" style="margin-top:14px;"><h4>🚑 Referral &amp; Escalation Criteria</h4>' +
        renderStgFormattedText(secs.referral) + "</div>";
    }

    const stgMeta = (STGDb && STGDb.getMeta()) || {};
    html += '<div class="sources-box"><h4>📚 Source &amp; License</h4>' +
      "<div>" + esc(stgMeta.source || "South Africa National Department of Health — STGs & EML (2025–2029 Cycle)") + "</div>" +
      '<div style="margin-top:3px;">' + esc(stgMeta.license || "Free non-commercial reproduction & local adaptation permitted (NDoH South Africa).") + "</div></div>";

    return html;
  }

  // -------------------- UNIFIED PAPER RX SHEET (1st DEFAULT TAB IN EVERY VERIFIED DISEASE) --------------------
  function getPrimaryProtocolBucket(dis) {
    const protocols = (dis && dis.protocols) || {};
    if (Array.isArray(protocols.outpatient) && protocols.outpatient.length) return "outpatient";
    if (Array.isArray(protocols.er) && protocols.er.length) return "er";
    if (Array.isArray(protocols.intake) && protocols.intake.length) return "intake";
    if (Array.isArray(protocols.progress) && protocols.progress.length) return "progress";
    return "outpatient";
  }

  function buildRxSheetData(dis, state) {
    const drugsMap = (state.bundle && state.bundle.drugs) || {};
    const primaryBucket = getPrimaryProtocolBucket(dis);
    const steps = (dis.protocols && dis.protocols[primaryBucket]) || [];
    const primarySteps = [];
    const altSteps = [];

    steps.forEach((step, idx) => {
      const drug = step.drug_id ? drugsMap[step.drug_id] : null;
      const safety = drug ? Safety.evaluateDrugSafety(drug, state.safetyFlags, drugsMap) : null;
      const di = step.dosage_instruction || null;
      const primaryBrand = step.preferred_brand || (drug && drug.egyptian_brands && drug.egyptian_brands[0] ? drug.egyptian_brands[0].name : "");
      const route = (di && di.route) || (drug && drug.formulations && drug.formulations[0] && drug.formulations[0].allowed_routes && drug.formulations[0].allowed_routes[0]) || "PO";

      let liveDoseText = "";
      let calcWarnings = [];
      if (state.childWeightKg && step.calc_rule && drug && Calculators) {
        const calc = Calculators.calcProtocolStepDose(step, drug, state.childWeightKg);
        if (calc) {
          liveDoseText = calc.doseUnit === "ml"
            ? calc.singleDoseMl + " ml"
            : (calc.singleDoseValue + " " + calc.doseUnit + (calc.singleDoseMl !== null ? " (" + calc.singleDoseMl + " ml)" : ""));
          if (calc.frequency) liveDoseText += " — " + calc.frequency;
          if (calc.durationDays) liveDoseText += " × " + calc.durationDays + " days";
          calcWarnings = calc.warnings || [];
        }
      }

      const timingStr = di && RxBuilder ? RxBuilder.formatTimingSummary(di) : "";
      const instructionAr = (di && di.patient_instruction) || step.clinical_note || "";
      const entry = {
        num: step.step_order || (idx + 1),
        drugId: drug ? drug.id : null,
        title: drug
          ? (primaryBrand ? primaryBrand + " (" + drug.generic_name + ")" : drug.generic_name)
          : (step.action || "Supportive step"),
        route: route,
        timing: timingStr,
        liveDoseText: liveDoseText,
        calcWarnings: calcWarnings,
        instructionAr: instructionAr,
        note: step.clinical_note || "",
        line: step.line || "first_line",
        safety: safety
      };

      if (step.line === "second_line" || step.line === "alternative") {
        altSteps.push(entry);
      } else {
        primarySteps.push(entry);
      }
    });

    const tp = dis.treatment_plan || {};
    const nonDrugList = []
      .concat(Array.isArray(tp.non_drug) ? tp.non_drug : [])
      .concat(Array.isArray(tp.supportive_measures) ? tp.supportive_measures : [])
      .concat(Array.isArray(dis.prevention) ? dis.prevention : []);

    const surgicalItems = [];
    if (dis.surgical_treatment) {
      if (Array.isArray(dis.surgical_treatment)) {
        dis.surgical_treatment.forEach((x) => surgicalItems.push(String(x)));
      } else {
        if (Array.isArray(dis.surgical_treatment.indications) && dis.surgical_treatment.indications.length) {
          surgicalItems.push("دواعي التدخل الجراحي: " + dis.surgical_treatment.indications.join(" • "));
        }
        if (Array.isArray(dis.surgical_treatment.procedures) && dis.surgical_treatment.procedures.length) {
          surgicalItems.push("الإجراء: " + dis.surgical_treatment.procedures.join(" • "));
        }
        if (Array.isArray(dis.surgical_treatment.referral_criteria) && dis.surgical_treatment.referral_criteria.length) {
          surgicalItems.push("معايير التحويل: " + dis.surgical_treatment.referral_criteria.join(" • "));
        }
      }
    }

    return {
      primaryBucket: primaryBucket,
      primarySteps: primarySteps,
      altSteps: altSteps,
      nonDrugList: nonDrugList,
      surgicalItems: surgicalItems,
      redFlags: Array.isArray(dis.red_flags) ? dis.red_flags : [],
      doNotPrescribe: Array.isArray(dis.do_not_prescribe) ? dis.do_not_prescribe : []
    };
  }

  function renderUnifiedRxSheet(dis, state) {
    const data = buildRxSheetData(dis, state);
    const profile = state.clinicProfile || {};
    const rxHdr = state.rxHeader || {};
    const doctorTitle = profile.clinicName || "Clinic OS — Personal Practice";
    const doctorSub = profile.specialtyLine || profile.doctorSubtitle || "Outpatient Clinic & Emergency Reference";
    const todayStr = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const activeFlagsList = Array.from(state.safetyFlags || []);

    let html = '<div class="rx-paper-sheet" id="unifiedRxSheetCard">';

    html += '<div class="rx-paper-head">' +
      '<div class="rx-paper-meta">' +
      '<div><span>اسم المريض:</span> <strong>' + esc(rxHdr.patientName || "........................................") + "</strong></div>" +
      '<div><span>التاريخ:</span> <strong>' + esc(todayStr) + "</strong>" +
      (state.childWeightKg ? ' &nbsp;|&nbsp; <span>الوزن:</span> <strong>' + esc(state.childWeightKg) + " kg</strong>" : "") +
      "</div>" +
      '<div><span>التشخيص:</span> <strong>' + esc(dis.title_en) + (dis.title_ar ? " — " + esc(dis.title_ar) : "") + "</strong></div>" +
      "</div>" +
      '<div class="rx-paper-doctor" dir="auto">' +
      "<h3>" + esc(doctorTitle) + "</h3>" +
      "<div>" + esc(doctorSub) + "</div>" +
      (profile.phone ? '<div class="rx-paper-phone">' + esc(profile.phone) + "</div>" : "") +
      "</div>" +
      "</div>";

    if (activeFlagsList.length || state.childWeightKg) {
      html += '<div class="rx-paper-live-strip">' +
        "<span>🛡️ Live Safety Active:</span> " +
        (state.childWeightKg ? '<span class="badge disease">⚖️ ' + esc(state.childWeightKg) + " kg</span> " : "") +
        activeFlagsList.map((fk) => '<span class="badge warn">' + esc(fk.replace("_", " ")) + "</span>").join(" ") +
        "</div>";
    }

    html += '<div class="rx-paper-body">';
    html += '<div class="rx-paper-symbol" aria-hidden="true">R/</div>';
    html += '<div class="rx-paper-content">';

    html += '<div class="rx-paper-sec-title" dir="rtl">🔹 1. العلاج الدوائي الأساسي (Medical Treatment)</div>';
    if (data.primarySteps.length) {
      html += '<ol class="rx-paper-med-list">';
      data.primarySteps.forEach((st) => {
        const isDanger = st.safety && st.safety.worstStatus === "contraindicated";
        const isWarn = st.safety && st.safety.worstStatus === "caution";
        html += '<li class="rx-paper-med-item' + (isDanger ? " danger" : (isWarn ? " warn" : "")) + '">';
        html += '<div class="rx-paper-med-name">';
        if (st.drugId) {
          html += '<button type="button" class="rx-paper-drug-link" data-open-drug="' + esc(st.drugId) + '">' + esc(st.title) + "</button>";
        } else {
          html += "<strong>" + esc(st.title) + "</strong>";
        }
        html += ' <span class="rx-paper-route">(' + esc(st.route) + ")</span>";
        if (isDanger) html += ' <span class="badge danger">⛔ ممنوع مع فلاتر المريض!</span>';
        else if (isWarn) html += ' <span class="badge warn">⚠️ حذر</span>';
        html += "</div>";
        if (st.liveDoseText) {
          html += '<div class="rx-paper-live-dose">⚖️ جرعة الوزن (' + esc(state.childWeightKg) + " kg): <strong>" + esc(st.liveDoseText) + "</strong></div>";
        } else if (st.timing) {
          html += '<div class="rx-paper-timing">• ' + esc(st.timing) + "</div>";
        }
        if (st.instructionAr) {
          html += '<div class="rx-paper-inst" dir="rtl">– ' + esc(st.instructionAr) + "</div>";
        }
        if (st.safety && st.safety.alerts && st.safety.alerts.length) {
          html += '<div class="rx-paper-alert" dir="auto">' +
            st.safety.alerts.map((a) => esc(a.icon + " " + a.short + ": " + a.reason)).join(" | ") +
            "</div>";
        }
        html += "</li>";
      });
      html += "</ol>";
    }

    if (data.altSteps.length) {
      html += '<div class="rx-paper-alt-block" dir="auto">' +
        '<div class="rx-paper-alt-hdr" dir="rtl">* ملاحظات وبدائل الخط الثاني / الطوارئ:</div>';
      data.altSteps.forEach((st) => {
        const isDanger = st.safety && st.safety.worstStatus === "contraindicated";
        html += '<div class="rx-paper-alt-row' + (isDanger ? " danger" : "") + '">';
        html += "• " + (st.drugId
          ? '<button type="button" class="rx-paper-drug-link" data-open-drug="' + esc(st.drugId) + '">' + esc(st.title) + "</button>"
          : "<strong>" + esc(st.title) + "</strong>") +
          " (" + esc(st.route) + ")";
        if (isDanger) html += ' <span class="badge danger">⛔ ممنوع</span>';
        if (st.liveDoseText) html += " — <strong>" + esc(st.liveDoseText) + "</strong>";
        else if (st.timing) html += " — " + esc(st.timing);
        if (st.instructionAr) html += '<div class="rx-paper-inst" dir="rtl">– ' + esc(st.instructionAr) + "</div>";
        html += "</div>";
      });
      html += "</div>";
    }

    if (data.doNotPrescribe.length) {
      html += '<div class="rx-paper-dnp" dir="rtl"><strong>⛔ يُمنع وصفه في هذه الحالة:</strong> ' +
        data.doNotPrescribe.map((dnp) => esc((dnp.item || dnp.drug_id || "") + " (" + dnp.reason + ")")).join(" • ") +
        "</div>";
    }

    if (data.nonDrugList.length) {
      html += '<hr class="rx-paper-divider">';
      html += '<div class="rx-paper-sec-title" dir="rtl">🔹 2. التعليمات والنصائح (Non-Pharmacological &amp; Advice)</div>';
      html += '<ul class="rx-paper-bullets">' +
        data.nonDrugList.map((n) => '<li dir="auto">' + esc(n) + "</li>").join("") +
        "</ul>";
    }

    if (data.surgicalItems.length || data.redFlags.length) {
      html += '<hr class="rx-paper-divider">';
      html += '<div class="rx-paper-sec-title" dir="rtl">🔹 3. التدخلات الجراحية وعلامات التحويل العاجل (Surgical &amp; Red Flags)</div>';
      html += '<ul class="rx-paper-bullets">';
      data.surgicalItems.forEach((s) => {
        html += '<li dir="auto">' + esc(s) + "</li>";
      });
      data.redFlags.forEach((rf) => {
        html += '<li dir="auto"><strong>🚨 تحويل فوري:</strong> ' + esc(rf) + "</li>";
      });
      html += "</ul>";
    }

    html += "</div></div>";

    html += '<div class="rx-paper-actions">' +
      '<button type="button" class="btn-primary sm" data-print-rx-sheet="' + esc(dis.id) + '">🖨️ طباعة الورقة مباشرةً (Print / PDF)</button>' +
      '<button type="button" class="btn-outline sm" data-copy-rx-sheet="' + esc(dis.id) + '">📋 نسخ نص الروشتة (Copy)</button>' +
      '<button type="button" class="btn-outline sm" data-apply-protocol="' + esc(dis.id) + '" data-protocol-bucket="' + esc(data.primaryBucket) + '">🧾 تعديل في منشئ الروشتات</button>' +
      "</div>";

    html += "</div>";
    return html;
  }

  function buildUnifiedRxSheetPlainText(dis, state) {
    if (!dis) return "";
    const data = buildRxSheetData(dis, state);
    const lines = [];
    lines.push("R/ " + dis.title_en + (dis.title_ar ? " — " + dis.title_ar : ""));
    if (state.childWeightKg) lines.push("Weight: " + state.childWeightKg + " kg");
    lines.push("");
    lines.push("1. Medical Treatment (العلاج الدوائي):");
    data.primarySteps.forEach((st, i) => {
      lines.push((i + 1) + ". " + st.title + " [" + st.route + "]");
      if (st.liveDoseText) lines.push("   - Weight Dose: " + st.liveDoseText);
      else if (st.timing) lines.push("   - Regimen: " + st.timing);
      if (st.instructionAr) lines.push("   - " + st.instructionAr);
    });
    if (data.altSteps.length) {
      lines.push("\n* Alternatives / 2nd-Line:");
      data.altSteps.forEach((st) => {
        lines.push("- " + st.title + " [" + st.route + "]" + (st.liveDoseText ? " — " + st.liveDoseText : (st.timing ? " — " + st.timing : "")));
        if (st.instructionAr) lines.push("  " + st.instructionAr);
      });
    }
    if (data.nonDrugList.length) {
      lines.push("\n2. Non-Pharmacological & Advice (التعليمات والنصائح):");
      data.nonDrugList.forEach((n) => lines.push("- " + n));
    }
    if (data.surgicalItems.length || data.redFlags.length) {
      lines.push("\n3. Surgical / Urgent Red Flags:");
      data.surgicalItems.forEach((s) => lines.push("- " + s));
      data.redFlags.forEach((rf) => lines.push("- [Red Flag] " + rf));
    }
    return lines.join("\n");
  }

  function renderUnifiedRxSheetPrintHtml(dis, state) {
    if (!dis) return "";
    return renderUnifiedRxSheet(dis, state).replace(/<div class="rx-paper-actions">[\s\S]*?<\/div>/, "");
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

    if (di && RxBuilder) {
      html += '<div class="muted" style="font-size:0.84rem;margin-top:6px;"><strong>Regimen:</strong> ' + esc(RxBuilder.formatTimingSummary(di)) + "</div>";
      if (di.patient_instruction) {
        html += '<div class="rx-instruction-ar" dir="rtl">🗣️ تعليمات المريض: ' + esc(di.patient_instruction) + "</div>";
      }
    }

    if (step.clinical_note) {
      html += '<div dir="auto" style="font-size:0.86rem;margin-top:6px;">' + esc(step.clinical_note) + "</div>";
    }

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
    const stepBuckets = [
      { k: "er", lbl: "🚑 ER Protocol" },
      { k: "outpatient", lbl: "🏠 Outpatient Rx" },
      { k: "intake", lbl: "📝 First Visit (Intake)" },
      { k: "progress", lbl: "🔁 Follow-Up (Progress)" }
    ].filter((b) => Array.isArray(protocols[b.k]) && protocols[b.k].length > 0);

    const availableBuckets = [{ k: "rx_sheet", lbl: "📝 الروشتة الجاهزة (Rx Sheet)" }].concat(stepBuckets);

    const savedTab = state.uiFilters.protocolTab[diseaseId];
    const activeTab = availableBuckets.some((b) => b.k === savedTab)
      ? savedTab
      : "rx_sheet";
    const applyBucket = activeTab === "rx_sheet" ? getPrimaryProtocolBucket(dis) : activeTab;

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

    html += '<div class="quick-jump-bar">' +
      '<button type="button" class="btn-primary sm" data-jump-to="diseaseRxSection">📝 اقفز للروشتة الجاهزة مباشرةً (Jump to Rx)</button>' +
      '<button type="button" class="btn-outline sm" data-apply-protocol="' + esc(diseaseId) + '" data-protocol-bucket="' + esc(applyBucket) + '">📋 طبّق البروتوكول على منشئ الروشتات</button>' +
      '<button type="button" class="btn-ghost sm" data-jump-to="diseaseRedFlags">🚨 Red Flags</button>' +
      (Array.isArray(dis.investigations) && dis.investigations.length
        ? '<button type="button" class="btn-ghost sm" data-jump-to="diseaseInvestigations">🧪 Labs</button>'
        : "") +
      "</div>";

    if (dis.definition) {
      html += '<div class="definition-box" dir="auto"><strong>📖 Definition:</strong> ' + esc(dis.definition) + "</div>";
    }

    html += '<div id="diseaseRedFlags" class="alert-box danger"><h4>🚨 Red Flags — Escalate / Admit / ER Immediately</h4><ul>' +
      (dis.red_flags || []).map((rf) => '<li dir="auto">' + esc(rf) + "</li>").join("") +
      "</ul></div>";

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

    html += '<div id="diseaseRxSection" class="section-title">' +
      "<span>💊 Live Drug Protocol &amp; Prescription (الروشتة الحية)</span>" +
      '<button type="button" class="btn-primary sm" data-apply-protocol="' + esc(diseaseId) + '" data-protocol-bucket="' + esc(applyBucket) + '">📋 Apply Protocol to Rx Builder</button>' +
      "</div>";

    html += '<div class="tabs-bar">' +
      availableBuckets.map((b) =>
        '<button type="button" class="tab-btn' + (activeTab === b.k ? " active" : "") + '" data-protocol-tab="' + esc(diseaseId + ":" + b.k) + '">' + b.lbl + "</button>"
      ).join("") +
      "</div>";

    if (activeTab === "rx_sheet") {
      html += renderUnifiedRxSheet(dis, state);
    } else {
      const activeSteps = protocols[activeTab] || [];
      if (activeSteps.length) {
        html += activeSteps.map((st, i) => renderProtocolStepCard(st, i, state)).join("");
      } else {
        html += '<div class="card"><span class="muted">No medication steps in this tab.</span></div>';
      }
    }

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

    if (dis.body_md) {
      html += '<div class="section-title">📝 Clinical Notes</div><div class="card">' + renderMarkdown(dis.body_md, state.bundle) + "</div>";
    }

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
    const famQ = (f.drugFamilyQuery || "").trim();
    const normFamQ = Search.normalizeText(famQ);
    const layerTab = f.drugLayerTab || "all";
    const marketLimit = f.marketBrowseLimit || 24;
    const isAtlasAll = famId === "atlas_all";

    const allVerified = Object.values((state.bundle && state.bundle.drugs) || {});
    let verified = isAtlasAll ? [] : allVerified.filter((d) => {
      if (famId && famId !== "all" && getDrugCategoryId(d) !== famId) return false;
      if (subFilter !== "all") {
        const subText = Search.normalizeText((d.subclass || "") + " " + (d.drug_class || ""));
        const targetSub = Search.normalizeText(subFilter);
        if (!subText.includes(targetSub) && !targetSub.includes(subText)) return false;
      }
      if (potFilter !== "all" && String(d.potency || "").toLowerCase() !== potFilter) return false;
      if (formFilter !== "all" && !detectDrugFormBucket(d).has(formFilter)) return false;
      if (ucFilter !== "all" && !detectDrugUseCases(d).has(ucFilter)) return false;
      if (normFamQ) {
        const blob = Search.normalizeText(
          [d.generic_name, d.arabic_name, d.drug_class, d.subclass, (d.egyptian_brands || []).map((b) => b.name + " " + (b.arabic || "")).join(" ")].join(" ")
        );
        if (!blob.includes(normFamQ)) return false;
      }
      return true;
    });

    if (state.safetyFlags.size > 0 && verified.length > 1) {
      const rankMap = { safe: 0, caution: 1, contraindicated: 2 };
      verified.sort((a, b) => {
        const sa = Safety.evaluateDrugSafety(a, state.safetyFlags, state.bundle.drugs).worstStatus;
        const sb = Safety.evaluateDrugSafety(b, state.safetyFlags, state.bundle.drugs).worstStatus;
        if (rankMap[sa] !== rankMap[sb]) return rankMap[sa] - rankMap[sb];
        return String(a.generic_name).localeCompare(String(b.generic_name));
      });
    }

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

    if (DrugImages && typeof DrugImages.warmAtlasImages === "function" && atlasMatches.length && (isAtlasAll || layerTab === "all" || layerTab === "atlas")) {
      DrugImages.warmAtlasImages(atlasMatches, 24);
    }

    const marketData = !isAtlasAll && MarketDB && MarketDB.isReady()
      ? MarketDB.browseByFamily(famId === "all" ? "all" : famId, {
          subgroup: subFilter,
          form: formFilter,
          useCase: ucFilter,
          query: famQ,
          limit: marketLimit
        })
      : { total: 0, items: [] };

    let html = "";

    if (!isAtlasAll) {
      html += '<div class="tabs-bar">' +
        '<button type="button" class="tab-btn' + (layerTab === "all" ? " active" : "") + '" data-drug-layer="all">All Layers</button>' +
        '<button type="button" class="tab-btn' + (layerTab === "verified" ? " active" : "") + '" data-drug-layer="verified">✅ Verified (' + esc(verified.length) + ")</button>" +
        '<button type="button" class="tab-btn' + (layerTab === "atlas" ? " active" : "") + '" data-drug-layer="atlas">🖼️ Visual Atlas (' + esc(atlasMatches.length) + ")</button>" +
        '<button type="button" class="tab-btn' + (layerTab === "market" ? " active" : "") + '" data-drug-layer="market">🇪🇬 EG Market (' + esc(marketData.total.toLocaleString()) + ")</button>" +
        "</div>";
    }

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

    if (!isAtlasAll && (layerTab === "all" || layerTab === "market")) {
      const subSuffix = subFilter !== "all" ? " • Filtered: " + subFilter : "";
      html += '<div class="section-title">🇪🇬 Egyptian Market Directory — Offline IndexedDB (' + esc(marketData.total.toLocaleString()) + " products" + esc(subSuffix) + ")</div>";
      if (!MarketDB || !MarketDB.isReady()) {
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">Syncing 27,617 Egyptian market products into IndexedDB...</span></div>';
      } else if (!marketData.items.length) {
        html += '<div class="card"><span class="muted" style="font-size:0.85rem;">No Egyptian market products match these exact filters.</span></div>';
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
            '<div class="muted active-inline-row" style="font-size:0.78rem;margin-top:5px;">Active: ' + renderClickableActiveHtml(m.active, state, { compact: true }) +
            (m.company ? ' <span class="muted">• ' + esc(m.company) + "</span>" : "") + "</div>" +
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
      (item.arabic ? '<div dir="rtl" style="font-size:1rem;font-weight:700;margin-bottom:8px;">' + esc(item.arabic) + "</div>" : "") +
      '<div class="active-drawer-row" style="font-size:0.88rem;margin-bottom:6px;"><strong>Active Ingredient:</strong> ' +
      renderClickableActiveHtml(item.active, state) +
      "</div>" +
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

  function renderActiveIngredientDrawerContent(activeName, state) {
    const clean = String(activeName || "").trim();
    if (!clean) return '<p class="muted">Active ingredient not specified.</p>';
    const linkedId = MarketDB ? MarketDB.findLinkedClinicalDrugId(clean) : null;
    const hasCard = Boolean(linkedId && state.bundle && state.bundle.drugs && state.bundle.drugs[linkedId]);
    const res = MarketDB && typeof MarketDB.findByActiveIngredient === "function"
      ? MarketDB.findByActiveIngredient(clean, { limit: 60 })
      : { total: 0, items: [], cheapestPrice: null };

    let html = "";
    if (hasCard) {
      const cDrug = state.bundle.drugs[linkedId];
      html += '<div style="margin-bottom:12px;">' +
        '<button type="button" class="btn-primary full" data-open-drug="' + esc(cDrug.id) + '">✅ Open Verified Clinical Card: ' + esc(cDrug.generic_name) + " (Full Doses &amp; Safety)</button>" +
        "</div>";
    } else {
      html += '<div class="alert-box info">' +
        "<h4>🔬 Active Ingredient Directory — Egyptian Market</h4>" +
        '<div dir="rtl" style="font-size:0.84rem;">لم يُضاف كارت جرعات موثّق لهذه المادة الفعالة بعد؛ تعرض القائمة أدناه جميع الأصناف والبدائل المصرية المحتوية على <strong>' + esc(clean) + "</strong> مرتّبة من الأرخص للأغلى.</div></div>";
    }

    html += '<div class="card" style="margin-bottom:12px;">' +
      '<div class="badge-row">' +
      '<span class="badge market">🇪🇬 ' + esc(res.total) + " Egyptian Product(s)</span>" +
      (res.cheapestPrice ? '<span class="badge safe">From ' + esc(res.cheapestPrice) + " EGP</span>" : "") +
      "</div>" +
      '<div style="margin-top:8px;font-size:0.82rem;" class="muted">Tap any product row below to inspect its box, company, and exact alternatives, or add to Rx Builder.</div>' +
      "</div>";

    if (!res.items.length) {
      html += '<div class="alert-box warn"><h4>⚠️ No Egyptian Market Products Found</h4>' +
        '<div dir="rtl" style="font-size:0.84rem;">لم يُعثر على أصناف تجارية مطابقة لـ <strong>' + esc(clean) + "</strong> في قاعدة الـ 27,617 صنفاً — قد تكون المادة غير مسجّلة بمصر أو تُكتب باسم علمي بديل.</div></div>";
    } else {
      html += '<div class="table-wrap"><table class="clinical-table"><thead><tr><th>Brand</th><th>Form</th><th>Company</th><th>EGP</th></tr></thead><tbody>' +
        res.items.map((a) =>
          '<tr style="cursor:pointer;" data-open-market-drug="' + esc(a.id) + '"><td><strong>' + esc(a.name) + "</strong>" +
          (a.arabic ? '<div dir="rtl" class="muted" style="font-size:0.74rem;">' + esc(a.arabic) + "</div>" : "") +
          "</td><td>" + esc(a.form) + "</td><td>" + esc(a.company || "—") + "</td><td><strong>" + esc(a.price || "—") + "</strong></td></tr>"
        ).join("") +
        "</tbody></table></div>";
    }

    return html;
  }

  function renderAtlasDrawerContent(item) {
    if (!item) return '<p class="muted">Atlas image not found.</p>';
    const imgUrl = DrugImages ? DrugImages.getAtlasImageUrl(item.file) : ("./img/atlas/" + item.file);
    const gUrl = DrugImages ? DrugImages.buildGoogleImagesUrl(item.search_hint || item.title) : "https://www.google.com/imghp";

    let html = '<div class="atlas-full-preview">' +
      '<img src="' + esc(imgUrl) + '" alt="' + esc(item.title) + '" loading="eager" decoding="async">' +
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


  // ==================== 6. CASES & PEARLS (CASES RELOCATED UNDER NOTES TAB) ====================
  function renderCasesCardsBody(state) {
    const all = Object.values((state.bundle && state.bundle.cases) || {});
    const sub = state.uiFilters.caseSubtype || "all";
    const filtered = sub === "all" ? all : all.filter((c) => c.subtype === sub);

    let html = '<div class="filter-pills">' +
      [
        { k: "all", lbl: "All (" + all.length + ")" },
        { k: "clinical_case", lbl: "🩺 Clinical Cases" },
        { k: "analyzed_rx", lbl: "🧾 Analyzed Rx" }
      ].map((f) =>
        '<button type="button" class="filter-pill' + (sub === f.k ? " active" : "") + '" data-case-subtype="' + f.k + '">' + f.lbl + "</button>"
      ).join("") +
      "</div>";

    if (!filtered.length) {
      return html + '<div class="card"><span class="muted">No cases in this filter yet.</span></div>';
    }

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

  function renderCasesList(state) {
    let html = '<div class="page-header"><div><h2>🗂️ Clinical Cases &amp; Analyzed Prescriptions</h2>' +
      '<p class="page-subtitle">Real encounter analyses with 1-click patient safety profile loading</p></div>' +
      '<button type="button" class="btn-outline sm" data-route="notes">📝 Shift Notes</button></div>';
    html += renderCasesCardsBody(state);
    return html;
  }

  function renderCaseDetail(caseId, state) {
    const c = state.bundle && state.bundle.cases && state.bundle.cases[caseId];
    if (!c) return '<div class="alert-box warn"><h4>Case not found</h4></div>';

    let html = '<div class="page-header"><div>' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<button type="button" class="btn-outline sm" data-route="notes" data-notes-tab="cases">← Notes &amp; Cases</button>' +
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


  // ==================== 8. QUICK SHIFT NOTES + RELOCATED CASES & ANALYZED RX ====================
  function renderNotes(state) {
    const notesTab = (state.uiFilters && state.uiFilters.notesTab) || "notes";
    const casesCount = Object.keys((state.bundle && state.bundle.cases) || {}).length;

    let html = '<div class="page-header"><div><h2>📝 Shift Notes &amp; Clinical Cases</h2>' +
      '<p class="page-subtitle">Personal offline shift notes + Clinical Cases &amp; Analyzed Egyptian Prescriptions</p></div>' +
      (notesTab === "notes"
        ? '<div class="badge-row">' +
          '<button type="button" class="btn-outline sm" id="btnExportNotes">⬇️ Export JSON</button>' +
          '<label class="btn-outline sm" style="cursor:pointer;">⬆️ Import JSON<input type="file" id="inputImportNotes" accept=".json" style="display:none;"></label>' +
          "</div>"
        : "") +
      "</div>";

    html += '<div class="tabs-bar notes-subtabs">' +
      '<button type="button" class="tab-btn' + (notesTab === "notes" ? " active" : "") + '" data-notes-tab="notes">📝 Shift Notes (' + esc((state.notes || []).length) + ")</button>" +
      '<button type="button" class="tab-btn' + (notesTab === "cases" ? " active" : "") + '" data-notes-tab="cases">🗂️ Cases &amp; Analyzed Rx (' + esc(casesCount) + ")</button>" +
      "</div>";

    if (notesTab === "cases") {
      html += renderCasesCardsBody(state);
      return html;
    }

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
    renderAutocompleteDropdown: renderAutocompleteDropdown,
    renderSearchResults: renderSearchResults,
    renderDiseasesList: renderDiseasesList,
    renderStgListBody: renderStgListBody,
    renderStgDiseaseDetail: renderStgDiseaseDetail,
    renderDiseaseDetail: renderDiseaseDetail,
    renderUnifiedRxSheet: renderUnifiedRxSheet,
    buildUnifiedRxSheetPlainText: buildUnifiedRxSheetPlainText,
    renderUnifiedRxSheetPrintHtml: renderUnifiedRxSheetPrintHtml,
    renderDrugsList: renderDrugsList,
    renderDrugsResultsBody: renderDrugsResultsBody,
    renderDrugDrawerContent: renderDrugDrawerContent,
    renderMarketDrugDrawerContent: renderMarketDrugDrawerContent,
    renderActiveIngredientDrawerContent: renderActiveIngredientDrawerContent,
    renderAtlasDrawerContent: renderAtlasDrawerContent,
    renderClickableActiveHtml: renderClickableActiveHtml,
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
