/* Clinic OS v2.2 Offline IndexedDB Egyptian Drug Market Engine (27,617 Classified Products, 14 Families) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Search = ClinicOS.Search;

  const DB_NAME = "clinic_os_market_v2";
  const DB_VERSION = 1;
  const STORE_NAME = "kv";
  const PAYLOAD_KEY = "eg_market_payload";

  const FAMILY_CATALOG = [
    { id: "analgesics", icon: "💊", en: "Analgesics & Anti-Inflammatory", ar: "المسكنات ومضادات الالتهاب والحرارة", desc: "Paracetamol, NSAIDs, COX-2, Antispasmodics, Muscle Relaxants, Anti-Gout", clinical: true },
    { id: "antibiotics", icon: "🦠", en: "Antibiotics & Anti-Infectives", ar: "المضادات الحيوية ومضادات العدوى", desc: "Broad-Spectrum, Strong ER, Antifungals, Antiparasitics, Topical", clinical: true },
    { id: "cardio", icon: "❤️", en: "Heart, BP & Heme", ar: "القلب والضغط والسيولة والدهون", desc: "Hypertension, Combinations, Angina, Heart Failure, Arrhythmia, Anticoagulants", clinical: true },
    { id: "gi", icon: "🍽️", en: "GIT & Hepatic", ar: "الجهاز الهضمي والكبد", desc: "PPIs, Antacids, Peptic Ulcer, Antiemetics, Prokinetics, Diarrhea, Constipation, IBD", clinical: true },
    { id: "respiratory", icon: "🫁", en: "Respiratory, Cold & Allergy", ar: "الصدر والحساسية والبرد", desc: "Asthma Inhalers, Nebulizers, Bronchodilators, Cough, Antihistamines", clinical: true },
    { id: "cns", icon: "🧠", en: "CNS, Neuro & Psychiatry", ar: "المخ والأعصاب والدوخة والنفسية", desc: "Vertigo, Antiepileptics, Migraine, Sleep, Antidepressants, Psych", clinical: true },
    { id: "urology", icon: "🫘", en: "Urology, Prostate & OB/GYN", ar: "المسالك والحصوات والبروستاتا والنساء", desc: "UTI, Stones, Urine Alkalinizers, Prostate/ED, OB/GYN", clinical: true },
    { id: "endocrine", icon: "🩸", en: "Endocrine, Diabetes & Steroids", ar: "السكر والغدد والكورتيزون", desc: "Metformin, SGLT2i, DPP4i, Insulin, Thyroid, Systemic Steroids, Obesity", clinical: true },
    { id: "ophthalmology_ent", icon: "👁️", en: "Eye & ENT", ar: "العيون والأنف والأذن والحنجرة", desc: "Glaucoma, Eye Drops, Conjunctivitis, Rhinitis, Nasal Sprays, Throat", clinical: true },
    { id: "dermatology", icon: "🧴", en: "Dermatology & Creams", ar: "الجلدية والكريمات والمراهم", desc: "Acne, Burns, Eczema, Diaper Rash, Topical Steroids & Antifungals", clinical: true },
    { id: "iv_fluids", icon: "💧", en: "IV Fluids & Electrolytes", ar: "المحاليل الوريدية والأملاح", desc: "Normal Saline, Ringer, Dextrose, Albumin, Electrolytes", clinical: true },
    { id: "oncology", icon: "🧬", en: "Oncology & Immunology", ar: "الأورام والمناعة واللقاحات", desc: "Chemotherapy, Immunosuppressants, Biologics, Vaccines", clinical: true },
    { id: "vitamins", icon: "🌿", en: "Vitamins & Supplements", ar: "الفيتامينات والمكملات الغذائية", desc: "Multivitamins, Iron, Calcium, Vitamin D3, B12, Zinc, Tonics", clinical: false },
    { id: "cosmetics", icon: "✨", en: "Cosmetics & Personal Care", ar: "التجميل والعناية الشخصية", desc: "Sunblock, Hair/Skin Care, Shampoos, Baby Milk Formulas", clinical: false }
  ];

  const FORM_MATCHERS = {
    tablet: /tablet|capsule/i,
    syrup: /syrup|oral\s*solution/i,
    sachet: /sachet|effervescent|فوار|اكياس|أكياس/i,
    injection: /^injection$/i,
    iv_fluid: /iv\s*solution|infusion/i,
    inhaler: /nebulizer|inhaler|spray/i,
    topical: /topical/i,
    suppository: /suppository|enema/i,
    drops: /drops/i
  };

  let memoryRecords = [];
  let memoryIndex = [];
  let activeToDrugId = {};
  let familyCounts = {};
  let marketMeta = null;
  let initPromise = null;

  function norm(text) {
    if (Search && typeof Search.normalizeText === "function") {
      return Search.normalizeText(text);
    }
    return String(text || "").trim().toLowerCase();
  }

  function canonicalActive(text) {
    let s = norm(text);
    if (!s) return "";
    s = s.replace(/sulph/g, "sulf").replace(/oestr/g, "estr").replace(/haem/g, "hem").replace(/paed/g, "ped");
    return s.replace(/\s+/g, " ").trim();
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
    });
  }

  function idbGet(key) {
    return openDb().then((db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      })
    );
  }

  function idbPut(key, val) {
    return openDb().then((db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      })
    );
  }

  function findLinkedClinicalDrugId(activeStr) {
    if (!activeStr) return null;
    const raw = String(activeStr);
    const canon = canonicalActive(raw);
    if (activeToDrugId[canon]) return activeToDrugId[canon];

    if (raw.includes("+")) {
      const parts = raw.split("+").map((p) => canonicalActive(p)).filter(Boolean).sort();
      const comboKey = parts.join(" + ");
      return activeToDrugId[comboKey] || null;
    }

    const parenMatch = raw.match(/\(([^)]+)\)/);
    if (parenMatch) {
      const inside = canonicalActive(parenMatch[1]);
      if (activeToDrugId[inside]) return activeToDrugId[inside];
    }
    const outside = canonicalActive(raw.replace(/\([^)]*\)/g, " "));
    if (activeToDrugId[outside]) return activeToDrugId[outside];

    const firstToken = outside.split(" ")[0];
    if (firstToken && activeToDrugId[firstToken]) {
      return activeToDrugId[firstToken];
    }
    return null;
  }

  function rowToRecord(row) {
    if (!Array.isArray(row)) return null;
    const active = String(row[3] || "").trim();
    return {
      id: row[0],
      name: String(row[1] || "").trim(),
      arabic: String(row[2] || "").trim(),
      active: active,
      form: String(row[4] || "Other").trim(),
      company: String(row[5] || "").trim(),
      price: String(row[6] || "").trim(),
      category: String(row[7] || "").trim(),
      family: String(row[8] || "other").trim() || "other",
      subclass: String(row[9] || "").trim(),
      linkedDrugId: findLinkedClinicalDrugId(active)
    };
  }

  function hydrateMemory(payload) {
    if (!payload || !Array.isArray(payload.records)) return false;
    marketMeta = payload.meta || {};
    activeToDrugId = payload.active_to_drug_id || {};
    memoryRecords = payload.records;

    const counts = {};
    const idxList = new Array(memoryRecords.length);
    for (let i = 0; i < memoryRecords.length; i++) {
      const r = memoryRecords[i];
      const nName = norm(r[1]);
      const nAr = norm(r[2]);
      const nAct = canonicalActive(r[3]);
      const nComp = norm(r[5]);
      const nForm = norm(r[4]);
      const fam = String(r[8] || "other").trim() || "other";
      const nSub = norm(r[9] || r[7] || "");
      counts[fam] = (counts[fam] || 0) + 1;

      idxList[i] = {
        pos: i,
        id: String(r[0]),
        nName: nName,
        nAr: nAr,
        nAct: nAct,
        nForm: nForm,
        rawForm: String(r[4] || ""),
        rawName: String(r[1] || "") + " " + String(r[2] || ""),
        family: fam,
        nSub: nSub,
        blob: nName + " " + nAr + " " + nAct + " " + nComp + " " + nForm + " " + nSub
      };
    }
    memoryIndex = idxList;
    familyCounts = counts;

    if (Store && typeof Store.setMarketStatus === "function") {
      Store.setMarketStatus({
        ready: true,
        loading: false,
        count: memoryRecords.length,
        snapshotDate: marketMeta.snapshot_date || null,
        error: null
      });
    }
    return true;
  }

  async function fetchAndStoreMarket(expectedHash) {
    const res = await fetch("./data/eg_market.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Market catalog HTTP " + res.status);
    }
    const payload = await res.json();
    if (!payload || !Array.isArray(payload.records)) {
      throw new Error("Invalid eg_market.json structure");
    }
    payload._stored_hash = expectedHash || (payload.meta && payload.meta.snapshot_date) || String(payload.records.length);
    hydrateMemory(payload);
    try {
      await idbPut(PAYLOAD_KEY, payload);
    } catch (_) {
      /* Memory search still works even if IndexedDB is restricted */
    }
    return true;
  }

  async function init(expectedHash, forceRefresh) {
    if (initPromise && !forceRefresh) return initPromise;

    initPromise = (async () => {
      if (Store && typeof Store.setMarketStatus === "function") {
        Store.setMarketStatus({ loading: true, error: null });
      }

      let cached = null;
      if (!forceRefresh) {
        try {
          cached = await idbGet(PAYLOAD_KEY);
        } catch (_) {
          cached = null;
        }
      }

      if (cached && Array.isArray(cached.records) && cached.records.length > 0) {
        hydrateMemory(cached);
        const hasFamilies = cached.records[0] && cached.records[0].length >= 10;
        const hashMatches = (!expectedHash || cached._stored_hash === expectedHash) && hasFamilies;
        if (hashMatches || !global.navigator.onLine) {
          return true;
        }
        fetchAndStoreMarket(expectedHash).catch(() => null);
        return true;
      }

      try {
        await fetchAndStoreMarket(expectedHash);
        return true;
      } catch (err) {
        if (Store && typeof Store.setMarketStatus === "function") {
          Store.setMarketStatus({
            ready: memoryRecords.length > 0,
            loading: false,
            error: err && err.message ? err.message : "Market catalog unavailable"
          });
        }
        return false;
      }
    })();

    return initPromise;
  }

  function matchesFormBucket(idxEntry, formKey) {
    if (!formKey || formKey === "all") return true;
    const re = FORM_MATCHERS[formKey];
    if (!re) return idxEntry.nForm.includes(norm(formKey));
    if (formKey === "sachet") {
      return re.test(idxEntry.rawName);
    }
    return re.test(idxEntry.rawForm);
  }

  function search(query, options) {
    const opts = options || {};
    const limit = opts.limit || 25;
    const formFilter = opts.form && opts.form !== "all" ? opts.form : "";
    const familyFilter = opts.family && opts.family !== "all" ? opts.family : "";
    const normQ = norm(query);
    if (!normQ || !memoryIndex.length) return [];

    const tokens = normQ.split(" ").filter(Boolean);
    if (!tokens.length) return [];

    const matches = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (familyFilter && idx.family !== familyFilter) continue;
      if (formFilter && !matchesFormBucket(idx, formFilter)) continue;

      let ok = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!idx.blob.includes(tokens[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      let score = 10;
      if (idx.nName === normQ || idx.nAr === normQ || idx.nAct === normQ) score += 100;
      else if (idx.nName.startsWith(normQ) || idx.nAr.startsWith(normQ)) score += 65;
      else if (idx.nAct.startsWith(normQ)) score += 50;
      else if (idx.nName.includes(normQ) || idx.nAr.includes(normQ)) score += 35;

      matches.push({ pos: idx.pos, score: score });
    }

    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(memoryRecords[a.pos][1]).localeCompare(String(memoryRecords[b.pos][1]));
    });

    const out = [];
    const cap = Math.min(limit, matches.length);
    for (let i = 0; i < cap; i++) {
      out.push(rowToRecord(memoryRecords[matches[i].pos]));
    }
    return out;
  }

  function browseByFamily(familyId, options) {
    const opts = options || {};
    const limit = opts.limit || 24;
    const formFilter = opts.form || "all";
    const comboOnly = opts.useCase === "combination";
    const normQ = norm(opts.query || "");
    const tokens = normQ ? normQ.split(" ").filter(Boolean) : [];

    if (!memoryIndex.length) return { total: 0, items: [] };

    let total = 0;
    const items = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (familyId && familyId !== "all" && idx.family !== familyId) continue;
      if (formFilter !== "all" && !matchesFormBucket(idx, formFilter)) continue;
      if (comboOnly && !String(memoryRecords[idx.pos][3] || "").includes("+")) continue;

      if (tokens.length) {
        let ok = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!idx.blob.includes(tokens[t])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }

      total += 1;
      if (items.length < limit) {
        items.push(rowToRecord(memoryRecords[idx.pos]));
      }
    }
    return { total: total, items: items };
  }

  function getById(recordId) {
    const target = String(recordId);
    for (let i = 0; i < memoryIndex.length; i++) {
      if (memoryIndex[i].id === target) {
        return rowToRecord(memoryRecords[memoryIndex[i].pos]);
      }
    }
    return null;
  }

  function parsePriceNum(val) {
    const num = parseFloat(val);
    return Number.isFinite(num) && num > 0 ? num : 999999;
  }

  function findAlternatives(activeIngredient, excludeId, limit) {
    const target = canonicalActive(activeIngredient);
    if (!target || !memoryIndex.length) return [];
    const maxItems = limit || 30;
    const excludeStr = excludeId !== undefined && excludeId !== null ? String(excludeId) : "";

    const found = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      if (memoryIndex[i].nAct === target && memoryIndex[i].id !== excludeStr) {
        found.push(rowToRecord(memoryRecords[memoryIndex[i].pos]));
      }
    }
    found.sort((a, b) => {
      const pa = parsePriceNum(a.price);
      const pb = parsePriceNum(b.price);
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
    return found.slice(0, maxItems);
  }

  function getFamilyCounts() {
    return familyCounts;
  }

  function getFamilyMeta(familyId) {
    return FAMILY_CATALOG.find((f) => f.id === familyId) || null;
  }

  function getMeta() {
    return marketMeta;
  }

  function isReady() {
    return memoryRecords.length > 0;
  }

  ClinicOS.MarketDB = {
    FAMILY_CATALOG: FAMILY_CATALOG,
    init: init,
    search: search,
    browseByFamily: browseByFamily,
    getById: getById,
    findAlternatives: findAlternatives,
    findLinkedClinicalDrugId: findLinkedClinicalDrugId,
    getFamilyCounts: getFamilyCounts,
    getFamilyMeta: getFamilyMeta,
    getMeta: getMeta,
    isReady: isReady
  };
})(window);
