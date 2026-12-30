/* Clinic OS v2.3 Instant Bilingual Arabic/English Search & Live Autocomplete Engine (0 AI Tokens) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;
  const NON_SEARCH_CHARS_RE = /[^\w\s\u0600-\u06FF]+/g;
  const MULTI_SPACE_RE = /\s+/g;

  const ARABIC_CHAR_MAP = {
    "\u0623": "\u0627",
    "\u0625": "\u0627",
    "\u0622": "\u0627",
    "\u0671": "\u0627",
    "\u0629": "\u0647",
    "\u0649": "\u064A",
    "\u0624": "\u0648",
    "\u0626": "\u064A"
  };

  const ARABIC_NORM_RE = /[\u0623\u0625\u0622\u0671\u0629\u0649\u0624\u0626]/g;

  function normalizeText(value) {
    if (!value) return "";
    let text = String(value).trim().toLowerCase();
    text = text.replace(ARABIC_DIACRITICS_RE, "");
    text = text.replace(ARABIC_NORM_RE, (ch) => ARABIC_CHAR_MAP[ch] || ch);
    text = text.replace(NON_SEARCH_CHARS_RE, " ");
    text = text.replace(MULTI_SPACE_RE, " ").trim();
    return text;
  }

  function searchIndex(query, indexList, typeFilter) {
    const normQuery = normalizeText(query);
    if (!normQuery || !Array.isArray(indexList)) return [];

    const tokens = normQuery.split(" ").filter(Boolean);
    if (!tokens.length) return [];

    const scored = [];

    for (let i = 0; i < indexList.length; i++) {
      const item = indexList[i];
      // Cases are intentionally excluded from global search (relocated inside Notes tab)
      if (item.type === "case") {
        continue;
      }
      if (typeFilter && typeFilter !== "all" && item.type !== typeFilter) {
        continue;
      }

      const blob = item.search_blob || "";
      let allMatch = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!blob.includes(tokens[t])) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;

      let score = 10;
      const normTitle = normalizeText(item.title);
      const normArabic = normalizeText(item.arabic);
      const normSubtitle = normalizeText(item.subtitle);

      if (normTitle === normQuery || normArabic === normQuery || item.id === normQuery) {
        score += 100;
      } else if (normTitle.startsWith(normQuery) || normArabic.startsWith(normQuery)) {
        score += 65;
      } else if (normSubtitle.includes(normQuery)) {
        score += 45;
      } else if (normTitle.includes(normQuery) || normArabic.includes(normQuery)) {
        score += 40;
      }

      if (item.type === "drug") score += 6;
      if (item.type === "disease") score += 5;

      scored.push({ item: item, score: score });
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.item.title).localeCompare(String(b.item.title));
    });

    return scored.map((entry) => entry.item);
  }

  // EGX-Radar-style live autocomplete candidate generator (Verified -> SA STG -> 27k EG Market, zero Cases)
  function getAutocompleteSuggestions(query, bundle, options) {
    const opts = options || {};
    const rawQ = String(query || "").trim();
    const normQ = normalizeText(rawQ);
    if (!normQ) {
      return { query: rawQ, items: [], counts: { verified: 0, stg: 0, market: 0, total: 0 } };
    }

    const maxVerified = opts.maxVerified || 5;
    const maxStg = opts.maxStg || 5;
    const maxMarket = opts.maxMarket || 7;

    const items = [];

    // 1. Verified Clinic OS Library (Diseases, Drugs, Pearls — never Cases)
    const verifiedMatches = searchIndex(rawQ, (bundle && bundle.search_index) || [], "all");
    const topVerified = verifiedMatches.slice(0, maxVerified);
    for (let i = 0; i < topVerified.length; i++) {
      const v = topVerified[i];
      items.push({
        kind: v.type,
        group: "verified",
        id: v.id,
        title: v.title,
        arabic: v.arabic || "",
        subtitle: v.subtitle || "",
        meta: v.type === "drug" ? "Verified Card" : (v.type === "disease" ? "EG Protocol" : "Pearl"),
        badge: v.type === "drug" ? "💊 DRUG" : (v.type === "disease" ? "📋 PROTOCOL" : "⚡ PEARL"),
        badgeClass: v.type === "drug" ? "drug" : (v.type === "disease" ? "disease" : "warn")
      });
    }

    // 2. SA STG Clinical Disease Compendium (1,277 offline diseases)
    const STGDb = ClinicOS.STGDb;
    let stgCount = 0;
    if (STGDb && STGDb.isReady() && normQ.length >= 2) {
      const stgMatches = STGDb.search(rawQ, { limit: maxStg });
      stgCount = stgMatches.length;
      for (let i = 0; i < stgMatches.length; i++) {
        const s = stgMatches[i];
        const lvl = s.pub === "phc" ? "PHC" : (s.pub === "adult" ? "Adult Hosp" : "Paed Hosp");
        items.push({
          kind: "stg",
          group: "stg",
          id: s.id,
          title: s.title,
          arabic: "",
          subtitle: s.chapter_name + (s.icd10 ? " • " + s.icd10 : ""),
          meta: lvl,
          badge: "🌍 " + lvl,
          badgeClass: "stg"
        });
      }
    }

    // 3. Offline 27,617 Egyptian Market Products
    const MarketDB = ClinicOS.MarketDB;
    let marketCount = 0;
    if (MarketDB && MarketDB.isReady() && normQ.length >= 2) {
      const mktMatches = MarketDB.search(rawQ, { limit: maxMarket });
      marketCount = mktMatches.length;
      for (let i = 0; i < mktMatches.length; i++) {
        const m = mktMatches[i];
        items.push({
          kind: "market",
          group: "market",
          id: String(m.id),
          title: m.name,
          arabic: m.arabic || "",
          subtitle: (m.active ? m.active : "Egyptian Market") + (m.form ? " • " + m.form : ""),
          meta: m.price ? m.price + " EGP" : "",
          badge: m.linkedDrugId ? "🇪🇬 + ✅" : "🇪🇬 EG",
          badgeClass: "market"
        });
      }
    }

    return {
      query: rawQ,
      items: items,
      counts: {
        verified: topVerified.length,
        stg: stgCount,
        market: marketCount,
        total: items.length
      }
    };
  }

  ClinicOS.Search = {
    normalizeText: normalizeText,
    searchIndex: searchIndex,
    getAutocompleteSuggestions: getAutocompleteSuggestions
  };
})(window);
