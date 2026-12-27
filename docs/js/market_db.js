/* Clinic OS v2.0 Offline IndexedDB Egyptian Drug Market Engine (27,617 Products, CC BY 4.0) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Search = ClinicOS.Search;

  const DB_NAME = "clinic_os_market_v2";
  const DB_VERSION = 1;
  const STORE_NAME = "kv";
  const PAYLOAD_KEY = "eg_market_payload";

  let memoryRecords = [];
  let memoryIndex = [];
  let activeToDrugId = {};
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
      linkedDrugId: findLinkedClinicalDrugId(active)
    };
  }

  function hydrateMemory(payload) {
    if (!payload || !Array.isArray(payload.records)) return false;
    marketMeta = payload.meta || {};
    activeToDrugId = payload.active_to_drug_id || {};
    memoryRecords = payload.records;

    const idxList = new Array(memoryRecords.length);
    for (let i = 0; i < memoryRecords.length; i++) {
      const r = memoryRecords[i];
      const nName = norm(r[1]);
      const nAr = norm(r[2]);
      const nAct = canonicalActive(r[3]);
      const nComp = norm(r[5]);
      const nForm = norm(r[4]);
      idxList[i] = {
        pos: i,
        id: String(r[0]),
        nName: nName,
        nAr: nAr,
        nAct: nAct,
        nForm: nForm,
        blob: nName + " " + nAr + " " + nAct + " " + nComp + " " + nForm
      };
    }
    memoryIndex = idxList;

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

  function findLinkedClinicalDrugId(activeStr) {
    if (!activeStr) return null;
    const raw = String(activeStr);
    const canon = canonicalActive(raw);
    if (activeToDrugId[canon]) return activeToDrugId[canon];

    // Do not map multi-ingredient combos to single-ingredient clinical cards unless explicitly mapped
    if (raw.includes("+")) {
      const parts = raw.split("+").map((p) => canonicalActive(p)).filter(Boolean).sort();
      const comboKey = parts.join(" + ");
      return activeToDrugId[comboKey] || null;
    }

    // Check parenthetical synonym e.g. paracetamol(acetaminophen)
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
      /* Memory search still works even if IndexedDB is restricted in private browsing */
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
        const hashMatches = !expectedHash || cached._stored_hash === expectedHash;
        if (hashMatches || !global.navigator.onLine) {
          return true;
        }
        // Refresh in background when online and hash changed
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

  function search(query, options) {
    const opts = options || {};
    const limit = opts.limit || 25;
    const formFilter = opts.form && opts.form !== "all" ? norm(opts.form) : "";
    const normQ = norm(query);
    if (!normQ || !memoryIndex.length) return [];

    const tokens = normQ.split(" ").filter(Boolean);
    if (!tokens.length) return [];

    const matches = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (formFilter && !idx.nForm.includes(formFilter)) continue;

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

  function getMeta() {
    return marketMeta;
  }

  function isReady() {
    return memoryRecords.length > 0;
  }

  ClinicOS.MarketDB = {
    init: init,
    search: search,
    getById: getById,
    findAlternatives: findAlternatives,
    findLinkedClinicalDrugId: findLinkedClinicalDrugId,
    getMeta: getMeta,
    isReady: isReady
  };
})(window);
