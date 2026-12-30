/* Clinic OS v2.3 Offline IndexedDB SA STG Clinical Disease Compendium Engine (1,277 Conditions) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Search = ClinicOS.Search;

  const DB_NAME = "clinic_os_stg_v1";
  const DB_VERSION = 1;
  const STORE_NAME = "kv";
  const PAYLOAD_KEY = "sa_stg_payload";

  const LEVEL_CATALOG = [
    { id: "all", icon: "🌍", en: "All Levels", ar: "كل المستويات" },
    { id: "phc", icon: "🏥", en: "Primary Care (PHC)", ar: "العيادة الخارجية" },
    { id: "adult", icon: "🚑", en: "Adult Hospital / ER", ar: "مستشفى وطوارئ الكبار" },
    { id: "paed", icon: "👶", en: "Paediatric Hospital", ar: "مستشفى وطوارئ الأطفال" }
  ];

  const SPECIALTY_CATALOG = [
    { id: "emergency_icu", icon: "🚨", en: "Emergency & ICU", ar: "الطوارئ والعناية المركزة" },
    { id: "respiratory", icon: "🫁", en: "Respiratory", ar: "الصدر والربو" },
    { id: "cardiology", icon: "❤️", en: "Cardiology", ar: "القلب والضغط" },
    { id: "gastroenterology", icon: "🍽️", en: "GIT & Hepatic", ar: "الجهاز الهضمي والكبد" },
    { id: "endocrine", icon: "🩸", en: "Endocrine & Diabetes", ar: "السكر والغدد الصماء" },
    { id: "nephrology_urology", icon: "🫘", en: "Kidney & Urology", ar: "الكلى والمسالك" },
    { id: "infectious_diseases", icon: "🦠", en: "Infectious Diseases", ar: "الأمراض المعدية" },
    { id: "hematology_nutrition", icon: "🧬", en: "Blood & Nutrition", ar: "الدم والأنيميا والتغذية" },
    { id: "neurology", icon: "🧠", en: "Neurology", ar: "المخ والأعصاب" },
    { id: "ent", icon: "👂", en: "ENT", ar: "الأنف والأذن والحنجرة" },
    { id: "ophthalmology", icon: "👁️", en: "Ophthalmology", ar: "العيون" },
    { id: "dermatology", icon: "🧴", en: "Dermatology", ar: "الجلدية" },
    { id: "orthopedics_rheum", icon: "🦴", en: "Ortho & Rheumatology", ar: "العظام والروماتيزم" },
    { id: "obgyn", icon: "🤰", en: "OB/GYN", ar: "النساء والتوليد" },
    { id: "neonatology_peds", icon: "🍼", en: "Neonatology & Peds", ar: "حديثو الولادة والمراهقين" },
    { id: "toxicology", icon: "☠️", en: "Poisoning & Toxicology", ar: "السموم واللدغات" },
    { id: "psychiatry", icon: "🧩", en: "Psychiatry & Mental", ar: "النفسية والإدمان" },
    { id: "pain_palliative", icon: "🩺", en: "Pain & Palliative", ar: "الألم والرعاية التلطيفية" },
    { id: "dental_oral", icon: "🦷", en: "Dental & Oral", ar: "الأسنان والفم" },
    { id: "allergy_immunology", icon: "🛡️", en: "Drug Allergies", ar: "حساسية الأدوية" },
    { id: "oncology", icon: "🎗️", en: "Oncologic Emergencies", ar: "طوارئ الأورام" },
    { id: "general", icon: "📋", en: "General / Diagnostics", ar: "عام وتشخيصي" },
    { id: "hiv_tb", icon: "🔬", en: "HIV & TB (Isolated)", ar: "فيروس نقص المناعة والسل" }
  ];

  // Arabic & everyday clinic synonyms -> canonical English clinical tokens
  const QUERY_SYNONYMS = [
    ["common flu", "influenza"],
    ["flu", "influenza"],
    ["برد", "common cold viral rhinitis"],
    ["انفلونزا", "influenza"],
    ["زكام", "common cold rhinitis"],
    ["ربو", "asthma"],
    ["حساسيه صدر", "asthma"],
    ["لوز", "tonsillitis pharyngitis"],
    ["التهاب اللوز", "tonsillitis pharyngitis"],
    ["التهاب اللوزتين", "tonsillitis pharyngitis"],
    ["جيوب انفيه", "sinusitis"],
    ["التهاب الاذن", "otitis media externa"],
    ["التهاب رئوي", "pneumonia"],
    ["نزله شعبيه", "bronchitis bronchiolitis"],
    ["امساك", "constipation"],
    ["اسهال", "diarrhoea"],
    ["قولون عصبي", "irritable bowel ibs"],
    ["ارتجاع", "gord reflux dyspepsia"],
    ["حموضه", "dyspepsia heartburn gord"],
    ["قرحه معده", "peptic ulcer"],
    ["زايده", "appendicitis"],
    ["زائده", "appendicitis"],
    ["بواسير", "haemorrhoids"],
    ["شرخ شرجي", "anal fissure"],
    ["ضغط", "hypertension"],
    ["سكر", "diabetes mellitus"],
    ["غيبوبه سكر", "dka ketoacidosis hypoglycaemia"],
    ["هبوط سكر", "hypoglycaemia"],
    ["هبوط قلب", "cardiac failure heart failure ccf"],
    ["ذبحه", "angina pectoris"],
    ["جلطه قلب", "myocardial infarction stemi nstemi"],
    ["رفرفه", "atrial fibrillation flutter"],
    ["ذبذبه اذينيه", "atrial fibrillation"],
    ["جلطه الساق", "venous thrombo embolism dvt"],
    ["جلطه وريديه", "venous thrombo embolism dvt"],
    ["جلطه رئويه", "pulmonary embolism vte"],
    ["جلطه المخ", "stroke cerebrovascular"],
    ["تشنجات", "seizures epilepsy status epilepticus"],
    ["صداع نصفي", "migraine"],
    ["صداع", "headache migraine"],
    ["انيميا", "anaemia"],
    ["فقر دم", "anaemia"],
    ["نقرس", "gout"],
    ["خشونه", "osteoarthritis osteoarthrosis"],
    ["روماتويد", "rheumatoid arthritis"],
    ["التهاب مجري البول", "urinary tract infection uti"],
    ["مسالك", "urinary tract infection uti"],
    ["حصوه", "renal calculi"],
    ["مغص كلوي", "renal calculi"],
    ["بروستاتا", "prostatitis benign prostatic hyperplasia bph"],
    ["فشل كلوي", "kidney injury ckd renal"],
    ["غده درقيه", "hypothyroidism hyperthyroidism thyroid"],
    ["حروق", "burns"],
    ["صدمه", "shock"],
    ["حساسيه مفرطه", "anaphylaxis angioedema"],
    ["ارتيكاريا", "urticaria"],
    ["اكزيما", "eczema dermatitis"],
    ["حب شباب", "acne vulgaris"],
    ["جرب", "scabies"],
    ["قمل", "lice pediculosis"],
    ["تسمم", "poisoning"],
    ["التهاب خلوي", "cellulitis"],
    ["خراج", "abscess boil"],
    ["سل", "tuberculosis"],
    ["ايدز", "hiv aids"]
  ];

  const HIV_TB_EXPLICIT_RE = /\b(hiv|aids|tb|tuberculosis|art|prep|antiretroviral|cryptococc|pneumocystis|kaposi)\b|سل|ايدز/i;

  let memoryRecords = [];
  let memoryIndex = [];
  let byIdMap = {};
  let stgMeta = null;
  let initPromise = null;

  function normBase(text) {
    if (Search && typeof Search.normalizeText === "function") {
      return Search.normalizeText(text);
    }
    return String(text || "").trim().toLowerCase();
  }

  // Unify American & British medical spelling so "diarrhea"/"diarrhoea", "anemia"/"anaemia", "gerd"/"gord" always match
  function medicalNorm(text) {
    let s = normBase(text);
    if (!s) return "";
    s = s
      .replace(/diarrhoea/g, "diarrhea")
      .replace(/anaemi/g, "anemi")
      .replace(/haem/g, "hem")
      .replace(/oedema/g, "edema")
      .replace(/paediatr/g, "pediatr")
      .replace(/oesophag/g, "esophag")
      .replace(/gord\b/g, "gerd")
      .replace(/kalaemi/g, "kalemi")
      .replace(/natraemi/g, "natremi")
      .replace(/glycaemi/g, "glycemi")
      .replace(/calcaemi/g, "calcemi")
      .replace(/septicaemi/g, "septicemi")
      .replace(/uraemi/g, "uremi")
      .replace(/ischaemi/g, "ischemi")
      .replace(/dyspnoea/g, "dyspnea")
      .replace(/apnoea/g, "apnea")
      .replace(/foet/g, "fet")
      .replace(/leuc/g, "leuk")
      .replace(/sulph/g, "sulf")
      .replace(/oestr/g, "estr")
      .replace(/gynaecol/g, "gynecol")
      .replace(/osteoarthrosis/g, "osteoarthritis")
      .replace(/\bdvt\b/g, "venous thrombo embolism dvt")
      .replace(/\bpe\b/g, "pulmonary embolism vte")
      .replace(/\bgerd\b/g, "gerd reflux dyspepsia");
    return s.replace(/\s+/g, " ").trim();
  }

  function expandQuery(rawQuery) {
    let q = normBase(rawQuery);
    if (!q) return "";
    for (let i = 0; i < QUERY_SYNONYMS.length; i++) {
      const pair = QUERY_SYNONYMS[i];
      if (q === pair[0] || q.includes(pair[0])) {
        q = q.replace(pair[0], pair[1]);
      }
    }
    return medicalNorm(q);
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
      req.onerror = () => reject(req.error || new Error("Failed to open STG IndexedDB"));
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

  function hydrateMemory(payload) {
    if (!payload || !Array.isArray(payload.records)) return false;
    stgMeta = payload.meta || {};
    memoryRecords = payload.records;
    byIdMap = {};

    const idxList = new Array(memoryRecords.length);
    for (let i = 0; i < memoryRecords.length; i++) {
      const r = memoryRecords[i];
      byIdMap[r.id] = r;

      const nTitle = medicalNorm(r.title);
      const nIcd = normBase(r.icd10);
      const nChap = medicalNorm(r.chapter_name);
      const nSpec = normBase(r.specialty);
      const medsText = Array.isArray(r.meds)
        ? r.meds.map((m) => m.drug || "").join(" ")
        : "";
      const nMeds = medicalNorm(medsText);
      const secs = r.sections || {};
      const bodySnippet = [
        secs.description || "",
        secs.diagnosis || "",
        r.parent_overview || "",
        secs.referral || ""
      ]
        .join(" ")
        .slice(0, 1200);
      const nBody = medicalNorm(bodySnippet);

      idxList[i] = {
        pos: i,
        id: r.id,
        pub: r.pub || "phc",
        specialty: r.specialty || "general",
        isHivTb: Boolean(r.is_hiv_tb),
        nTitle: nTitle,
        nIcd: nIcd,
        nChap: nChap,
        nSpec: nSpec,
        nMeds: nMeds,
        blob: nTitle + " " + nIcd + " " + nChap + " " + nMeds + " " + nBody
      };
    }
    memoryIndex = idxList;

    if (Store && typeof Store.setStgStatus === "function") {
      Store.setStgStatus({
        ready: true,
        loading: false,
        count: memoryRecords.length,
        generalCount: stgMeta.general_conditions || memoryRecords.filter((x) => !x.is_hiv_tb).length,
        source: stgMeta.source || "South Africa NDoH STG/EML",
        error: null
      });
    }
    return true;
  }

  async function fetchAndStoreStg(expectedHash) {
    const res = await fetch("./data/sa_stg_diseases.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("SA STG compendium HTTP " + res.status);
    }
    const payload = await res.json();
    if (!payload || !Array.isArray(payload.records)) {
      throw new Error("Invalid sa_stg_diseases.json structure");
    }
    payload._stored_hash = expectedHash || (payload.meta && payload.meta.built_at) || String(payload.records.length);
    hydrateMemory(payload);
    try {
      await idbPut(PAYLOAD_KEY, payload);
    } catch (_) {
      /* Memory search still works even if IndexedDB quota/private mode is restricted */
    }
    return true;
  }

  async function init(expectedHash, forceRefresh) {
    if (initPromise && !forceRefresh) return initPromise;

    initPromise = (async () => {
      if (Store && typeof Store.setStgStatus === "function") {
        Store.setStgStatus({ loading: true, error: null });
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
        const hashMatches = !expectedHash || cached._stored_hash === expectedHash;
        if (hashMatches || !global.navigator.onLine) {
          return true;
        }
        fetchAndStoreStg(expectedHash).catch(() => null);
        return true;
      }

      try {
        await fetchAndStoreStg(expectedHash);
        return true;
      } catch (err) {
        if (Store && typeof Store.setStgStatus === "function") {
          Store.setStgStatus({
            ready: memoryRecords.length > 0,
            loading: false,
            error: err && err.message ? err.message : "SA STG compendium unavailable"
          });
        }
        return false;
      }
    })();

    return initPromise;
  }

  function search(query, options) {
    const opts = options || {};
    const limit = opts.limit || 25;
    const levelFilter = opts.level && opts.level !== "all" ? opts.level : "";
    const specFilter = opts.specialty && opts.specialty !== "all" ? opts.specialty : "";
    const explicitHivTb = HIV_TB_EXPLICIT_RE.test(String(query || ""));
    const includeHivTb = Boolean(opts.includeHivTb || specFilter === "hiv_tb" || explicitHivTb);

    const expanded = expandQuery(query);
    if (!expanded || !memoryIndex.length) return [];

    const tokens = expanded.split(" ").filter((t) => t.length >= 2);
    if (!tokens.length) return [];

    const matches = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (!includeHivTb && idx.isHivTb) continue;
      if (levelFilter && idx.pub !== levelFilter) continue;
      if (specFilter && idx.specialty !== specFilter) continue;

      let allInBlob = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!idx.blob.includes(tokens[t])) {
          allInBlob = false;
          break;
        }
      }
      if (!allInBlob) continue;

      let score = 10;
      if (idx.nTitle === expanded || idx.nIcd === expanded) score += 120;
      else if (idx.nTitle.startsWith(expanded)) score += 85;
      else if (idx.nTitle.includes(expanded)) score += 65;
      else {
        let titleHits = 0;
        for (let t = 0; t < tokens.length; t++) {
          if (idx.nTitle.includes(tokens[t])) titleHits += 1;
        }
        if (titleHits === tokens.length) score += 55;
        else if (titleHits > 0) score += 25 + titleHits * 8;
      }

      // Slight preference for PHC -> Adult Hospital -> Paediatric Hospital on equal relevance
      if (idx.pub === "phc") score += 3;
      else if (idx.pub === "adult") score += 2;

      matches.push({ pos: idx.pos, score: score });
    }

    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(memoryRecords[a.pos].title).localeCompare(String(memoryRecords[b.pos].title));
    });

    const out = [];
    const cap = Math.min(limit, matches.length);
    for (let i = 0; i < cap; i++) {
      out.push(memoryRecords[matches[i].pos]);
    }
    return out;
  }

  function browse(options) {
    const opts = options || {};
    const levelFilter = opts.level && opts.level !== "all" ? opts.level : "";
    const specFilter = opts.specialty && opts.specialty !== "all" ? opts.specialty : "";
    const rawQ = String(opts.query || "").trim();
    const explicitHivTb = HIV_TB_EXPLICIT_RE.test(rawQ);
    const includeHivTb = Boolean(opts.includeHivTb || specFilter === "hiv_tb" || explicitHivTb);
    const limit = opts.limit || 40;
    const offset = opts.offset || 0;

    if (!memoryIndex.length) {
      return { total: 0, items: [], specialtyCounts: {}, levelCounts: { phc: 0, adult: 0, paed: 0 } };
    }

    const expanded = rawQ ? expandQuery(rawQ) : "";
    const tokens = expanded ? expanded.split(" ").filter((t) => t.length >= 2) : [];

    const specialtyCounts = {};
    const levelCounts = { phc: 0, adult: 0, paed: 0 };
    const matched = [];

    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (!includeHivTb && idx.isHivTb) continue;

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

      // Compute facet counts before applying active facet
      if (!levelFilter || idx.pub === levelFilter) {
        specialtyCounts[idx.specialty] = (specialtyCounts[idx.specialty] || 0) + 1;
      }
      if (!specFilter || idx.specialty === specFilter) {
        if (levelCounts[idx.pub] !== undefined) levelCounts[idx.pub] += 1;
      }

      if (levelFilter && idx.pub !== levelFilter) continue;
      if (specFilter && idx.specialty !== specFilter) continue;

      let score = 0;
      if (tokens.length) {
        if (idx.nTitle === expanded) score = 120;
        else if (idx.nTitle.startsWith(expanded)) score = 85;
        else if (idx.nTitle.includes(expanded)) score = 60;
        else {
          let hits = 0;
          for (let t = 0; t < tokens.length; t++) {
            if (idx.nTitle.includes(tokens[t])) hits += 1;
          }
          score = hits * 15;
        }
      }
      matched.push({ pos: idx.pos, score: score });
    }

    if (tokens.length) {
      matched.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return String(memoryRecords[a.pos].title).localeCompare(String(memoryRecords[b.pos].title));
      });
    } else {
      matched.sort((a, b) => String(memoryRecords[a.pos].title).localeCompare(String(memoryRecords[b.pos].title)));
    }

    const slice = matched.slice(offset, offset + limit).map((m) => memoryRecords[m.pos]);
    return {
      total: matched.length,
      items: slice,
      specialtyCounts: specialtyCounts,
      levelCounts: levelCounts
    };
  }

  function getById(id) {
    return byIdMap[String(id)] || null;
  }

  // Find sister entries across PHC / Adult Hospital / Paediatric Hospital with overlapping title or ICD-10
  function getRelatedLevels(record) {
    if (!record || !memoryIndex.length) return [];
    const baseTitle = medicalNorm(record.title)
      .replace(/\b(in adults|in children|adults|children|acute|chronic|uncomplicated|complicated|management|treatment)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const primaryIcd = String(record.icd10 || "").split(/[/,+]/)[0].trim().toLowerCase().slice(0, 3);
    const titleWords = baseTitle.split(" ").filter((w) => w.length >= 4);

    const out = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (idx.id === record.id || idx.pub === record.pub) continue;
      const r = memoryRecords[idx.pos];
      let score = 0;
      if (primaryIcd && primaryIcd.length === 3 && idx.nIcd.includes(primaryIcd)) score += 3;
      if (titleWords.length) {
        let overlap = 0;
        for (let w = 0; w < titleWords.length; w++) {
          if (idx.nTitle.includes(titleWords[w])) overlap += 1;
        }
        if (overlap >= Math.min(2, titleWords.length)) score += overlap * 2;
      }
      if (score >= 4) {
        out.push({ record: r, score: score });
      }
    }
    out.sort((a, b) => b.score - a.score);
    // Keep at most 1 best match per other level
    const seenPub = {};
    const finalOut = [];
    for (let i = 0; i < out.length; i++) {
      const p = out[i].record.pub;
      if (!seenPub[p]) {
        seenPub[p] = true;
        finalOut.push(out[i].record);
      }
    }
    return finalOut;
  }

  // Link any SA STG medicine name (INN) to Clinic OS Verified Drug Card + 27,617 Egyptian Market products!
  function resolveMedicineLinks(medName) {
    const clean = String(medName || "").trim();
    const MarketDB = ClinicOS.MarketDB;
    if (!clean) {
      return { clinicalDrugId: null, marketCount: 0, cheapestPrice: null, topBrands: [], availableInEgypt: false };
    }
    if (!MarketDB || !MarketDB.isReady()) {
      return { clinicalDrugId: null, marketCount: 0, cheapestPrice: null, topBrands: [], availableInEgypt: null };
    }
    const clinicalDrugId = MarketDB.findLinkedClinicalDrugId(clean);
    const mkt = typeof MarketDB.findByActiveIngredient === "function"
      ? MarketDB.findByActiveIngredient(clean, { limit: 4 })
      : { total: 0, items: [], cheapestPrice: null };

    return {
      clinicalDrugId: clinicalDrugId,
      marketCount: mkt.total || 0,
      cheapestPrice: mkt.cheapestPrice || null,
      topBrands: (mkt.items || []).slice(0, 3).map((x) => x.name),
      availableInEgypt: Boolean(clinicalDrugId || (mkt.total && mkt.total > 0))
    };
  }

  function getLevelMeta(levelId) {
    return LEVEL_CATALOG.find((l) => l.id === levelId) || LEVEL_CATALOG[0];
  }

  function getSpecialtyMeta(specId) {
    return SPECIALTY_CATALOG.find((s) => s.id === specId) || { id: specId, icon: "📋", en: specId, ar: specId };
  }

  function getCounts() {
    let general = 0;
    let hivTb = 0;
    const byLevel = { phc: 0, adult: 0, paed: 0 };
    for (let i = 0; i < memoryIndex.length; i++) {
      if (memoryIndex[i].isHivTb) {
        hivTb += 1;
      } else {
        general += 1;
        if (byLevel[memoryIndex[i].pub] !== undefined) byLevel[memoryIndex[i].pub] += 1;
      }
    }
    return {
      total: memoryRecords.length,
      general: general,
      hivTb: hivTb,
      byLevel: byLevel
    };
  }

  function getMeta() {
    return stgMeta;
  }

  function isReady() {
    return memoryRecords.length > 0;
  }

  ClinicOS.STGDb = {
    LEVEL_CATALOG: LEVEL_CATALOG,
    SPECIALTY_CATALOG: SPECIALTY_CATALOG,
    init: init,
    search: search,
    browse: browse,
    getById: getById,
    getRelatedLevels: getRelatedLevels,
    resolveMedicineLinks: resolveMedicineLinks,
    getLevelMeta: getLevelMeta,
    getSpecialtyMeta: getSpecialtyMeta,
    getCounts: getCounts,
    getMeta: getMeta,
    isReady: isReady,
    medicalNorm: medicalNorm
  };
})(window);
