/* Clinic OS State Store, Offline Cache & LocalStorage Persistence */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  const LS_KEYS = {
    THEME: "clinic_os_theme_v1",
    SAFETY: "clinic_os_safety_v1",
    WEIGHT: "clinic_os_weight_v1",
    NOTES: "clinic_os_notes_v1",
    SCRATCHPAD: "clinic_os_rx_scratchpad_v1",
    BUNDLE_CACHE: "clinic_os_bundle_cache_v1",
    RECENT: "clinic_os_recent_v1"
  };

  const EMPTY_BUNDLE = {
    meta: {
      app: "Clinic OS",
      schema_version: "1.0.0",
      bundle_hash: "pending",
      built_at: null,
      counts: { drugs: 0, diseases: 0, cases: 0, pearls: 0, total_searchable: 0 }
    },
    drugs: {},
    diseases: {},
    cases: {},
    pearls: {},
    search_index: []
  };

  function safeReadJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* Ignore storage quota errors gracefully */
    }
  }

  const state = {
    bundle: EMPTY_BUNDLE,
    bundleLoaded: false,
    bundleMissing: false,
    pendingUpdateMeta: null,
    theme: global.localStorage.getItem(LS_KEYS.THEME) || "dark",
    safetyFlags: new Set(safeReadJSON(LS_KEYS.SAFETY, [])),
    childWeightKg: (() => {
      const v = parseFloat(global.localStorage.getItem(LS_KEYS.WEIGHT) || "");
      return Number.isFinite(v) && v > 0 ? v : null;
    })(),
    searchQuery: "",
    activeDrawerDrugId: null,
    rxScratchpad: safeReadJSON(LS_KEYS.SCRATCHPAD, []),
    notes: safeReadJSON(LS_KEYS.NOTES, []),
    recentItems: safeReadJSON(LS_KEYS.RECENT, []),
    uiFilters: {
      drugClass: "all",
      diseaseSetting: "all",
      caseSubtype: "all",
      searchType: "all",
      protocolTab: {}
    }
  };

  const listeners = new Set();

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notify(reason) {
    listeners.forEach((fn) => {
      try {
        fn(state, reason);
      } catch (err) {
        console.error("ClinicOS listener error:", err);
      }
    });
  }

  function setTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    global.document.documentElement.setAttribute("data-theme", state.theme);
    const metaTheme = global.document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.theme === "light" ? "#f3f6fa" : "#0b0f14");
    }
    try {
      global.localStorage.setItem(LS_KEYS.THEME, state.theme);
    } catch (_) {
      /* ignore */
    }
    notify("theme");
  }

  function toggleTheme() {
    setTheme(state.theme === "dark" ? "light" : "dark");
  }

  function toggleSafetyFlag(flag) {
    if (state.safetyFlags.has(flag)) {
      state.safetyFlags.delete(flag);
    } else {
      state.safetyFlags.add(flag);
    }
    safeWriteJSON(LS_KEYS.SAFETY, Array.from(state.safetyFlags));
    notify("safety");
  }

  function setSafetyProfile(flagsArray, weightKg) {
    state.safetyFlags = new Set(Array.isArray(flagsArray) ? flagsArray : []);
    safeWriteJSON(LS_KEYS.SAFETY, Array.from(state.safetyFlags));
    if (weightKg !== undefined) {
      setChildWeight(weightKg, false);
    }
    notify("safety");
  }

  function clearSafety() {
    state.safetyFlags.clear();
    state.childWeightKg = null;
    safeWriteJSON(LS_KEYS.SAFETY, []);
    try {
      global.localStorage.removeItem(LS_KEYS.WEIGHT);
    } catch (_) {
      /* ignore */
    }
    notify("safety");
  }

  function setChildWeight(weightVal, shouldNotify) {
    const num = parseFloat(weightVal);
    if (Number.isFinite(num) && num > 0 && num <= 200) {
      state.childWeightKg = num;
      state.safetyFlags.add("pediatric");
      safeWriteJSON(LS_KEYS.SAFETY, Array.from(state.safetyFlags));
      try {
        global.localStorage.setItem(LS_KEYS.WEIGHT, String(num));
      } catch (_) {
        /* ignore */
      }
    } else {
      state.childWeightKg = null;
      try {
        global.localStorage.removeItem(LS_KEYS.WEIGHT);
      } catch (_) {
        /* ignore */
      }
    }
    if (shouldNotify !== false) {
      notify("safety");
    }
  }

  function addToScratchpad(drugId, brandLabel) {
    const drug = state.bundle.drugs[drugId];
    if (!drug) return false;
    state.rxScratchpad.push({
      uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      drug_id: drugId,
      brand: brandLabel || (drug.egyptian_brands && drug.egyptian_brands[0] ? drug.egyptian_brands[0].name : drug.generic_name),
      added_at: new Date().toISOString()
    });
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
    return true;
  }

  function removeFromScratchpad(uid) {
    state.rxScratchpad = state.rxScratchpad.filter((item) => item.uid !== uid);
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
  }

  function clearScratchpad() {
    state.rxScratchpad = [];
    safeWriteJSON(LS_KEYS.SCRATCHPAD, []);
    notify("scratchpad");
  }

  function addNote(noteObj) {
    const now = new Date().toISOString();
    const note = {
      id: "note_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      title: (noteObj.title || "Untitled Shift Note").trim(),
      category: noteObj.category || "clinical_case",
      tags: (noteObj.tags || "").trim(),
      body: (noteObj.body || "").trim(),
      created_at: now,
      updated_at: now
    };
    state.notes.unshift(note);
    safeWriteJSON(LS_KEYS.NOTES, state.notes);
    notify("notes");
    return note;
  }

  function deleteNote(noteId) {
    state.notes = state.notes.filter((n) => n.id !== noteId);
    safeWriteJSON(LS_KEYS.NOTES, state.notes);
    notify("notes");
  }

  function importNotes(importedArray) {
    if (!Array.isArray(importedArray)) return 0;
    const existingIds = new Set(state.notes.map((n) => n.id));
    let added = 0;
    importedArray.forEach((n) => {
      if (n && typeof n === "object" && n.body) {
        const id = n.id && !existingIds.has(n.id) ? n.id : "note_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        state.notes.unshift({
          id: id,
          title: String(n.title || "Imported Note"),
          category: String(n.category || "clinical_case"),
          tags: String(n.tags || ""),
          body: String(n.body || ""),
          created_at: n.created_at || new Date().toISOString(),
          updated_at: n.updated_at || new Date().toISOString()
        });
        existingIds.add(id);
        added += 1;
      }
    });
    if (added > 0) {
      safeWriteJSON(LS_KEYS.NOTES, state.notes);
      notify("notes");
    }
    return added;
  }

  function trackRecent(type, id, title) {
    state.recentItems = state.recentItems.filter((x) => !(x.type === type && x.id === id));
    state.recentItems.unshift({ type: type, id: id, title: title, ts: Date.now() });
    if (state.recentItems.length > 8) {
      state.recentItems = state.recentItems.slice(0, 8);
    }
    safeWriteJSON(LS_KEYS.RECENT, state.recentItems);
  }

  async function loadBundle(forceNetwork) {
    if (!forceNetwork) {
      const cached = safeReadJSON(LS_KEYS.BUNDLE_CACHE, null);
      if (cached && cached.drugs && cached.meta) {
        state.bundle = cached;
        state.bundleLoaded = true;
        state.bundleMissing = false;
        notify("bundle_cached");
      }
    }

    try {
      const fetchOpts = forceNetwork ? { cache: "no-store" } : {};
      const res = await fetch("./data/clinic_bundle.json", fetchOpts);
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      const data = await res.json();
      if (data && data.drugs && data.meta) {
        state.bundle = data;
        state.bundleLoaded = true;
        state.bundleMissing = false;
        state.pendingUpdateMeta = null;
        safeWriteJSON(LS_KEYS.BUNDLE_CACHE, data);
        notify("bundle_loaded");
        return true;
      }
      throw new Error("Invalid bundle payload");
    } catch (_) {
      if (!state.bundleLoaded) {
        state.bundle = EMPTY_BUNDLE;
        state.bundleLoaded = true;
        state.bundleMissing = true;
        notify("bundle_missing");
      }
      return false;
    }
  }

  async function checkForUpdates() {
    if (!global.navigator.onLine) return { status: "offline" };
    try {
      const res = await fetch("./data/meta.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return { status: "unavailable" };
      const remoteMeta = await res.json();
      const localHash = state.bundle && state.bundle.meta ? state.bundle.meta.bundle_hash : null;
      if (remoteMeta && remoteMeta.bundle_hash && remoteMeta.bundle_hash !== localHash) {
        state.pendingUpdateMeta = remoteMeta;
        notify("update_available");
        return { status: "update_available", meta: remoteMeta };
      }
      return { status: "up_to_date", meta: remoteMeta };
    } catch (_) {
      return { status: "error" };
    }
  }

  ClinicOS.Store = {
    state: state,
    subscribe: subscribe,
    notify: notify,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    toggleSafetyFlag: toggleSafetyFlag,
    setSafetyProfile: setSafetyProfile,
    clearSafety: clearSafety,
    setChildWeight: setChildWeight,
    addToScratchpad: addToScratchpad,
    removeFromScratchpad: removeFromScratchpad,
    clearScratchpad: clearScratchpad,
    addNote: addNote,
    deleteNote: deleteNote,
    importNotes: importNotes,
    trackRecent: trackRecent,
    loadBundle: loadBundle,
    checkForUpdates: checkForUpdates
  };
})(window);
