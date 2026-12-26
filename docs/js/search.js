/* Clinic OS Instant Bilingual Arabic/English Search Engine (0 AI Tokens) */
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

  ClinicOS.Search = {
    normalizeText: normalizeText,
    searchIndex: searchIndex
  };
})(window);
