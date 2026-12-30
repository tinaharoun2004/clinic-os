/* Clinic OS v2.3 State Store, Offline Cache & LocalStorage Persistence */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  const LS_KEYS = {
    THEME: "clinic_os_theme_v1",
    SAFETY: "clinic_os_safety_v1",
    WEIGHT: "clinic_os_weight_v1",
    NOTES: "clinic_os_notes_v1",
    SCRATCHPAD: "clinic_os_rx_scratchpad_v1",
    RX_HEADER: "clinic_os_rx_header_v2",
    CLINIC_PROFILE: "clinic_os_clinic_profile_v2",
    BUNDLE_CACHE: "clinic_os_bundle_cache_v1",
    RECENT: "clinic_os_recent_v1"
  };

  const DRUG_FORM_DEFAULTS = {
    syrup: { dose_unit: "ml", route: "PO", duration_unit: "d" },
    suspension: { dose_unit: "ml", route: "PO", duration_unit: "d" },
    drops: { dose_unit: "drops", route: "PO", duration_unit: "d" },
    tablet: { dose_unit: "tab", route: "PO", duration_unit: "d" },
    capsule: { dose_unit: "cap", route: "PO", duration_unit: "d" },
    sachet: { dose_unit: "sachet", route: "PO", duration_unit: "d" },
    inhaler: { dose_unit: "puff", route: "Inhalation", duration_unit: "d" },
    nebulizer: { dose_unit: "ml", route: "Nebulization", duration_unit: "d" },
    nebule: { dose_unit: "nebule", route: "Nebulization", duration_unit: "d" },
    ampoule: { dose_unit: "ml", route: "IM", duration_unit: "d" },
    vial_iv: { dose_unit: "mg", route: "IV_slow", duration_unit: "d" },
    vial_im: { dose_unit: "mg", route: "IM", duration_unit: "d" },
    infusion: { dose_unit: "ml", route: "IV_infusion", duration_unit: "d" },
    suppository: { dose_unit: "supp", route: "PR", duration_unit: "d" },
    cream: { dose_unit: "app", route: "Topical", duration_unit: "d" },
    gel: { dose_unit: "app", route: "Topical", duration_unit: "d" },
    ointment: { dose_unit: "app", route: "Topical", duration_unit: "d" }
  };

  const EMPTY_BUNDLE = {
    meta: {
      app: "Clinic OS",
      schema_version: "2.3.0",
      bundle_hash: "pending",
      built_at: null,
      counts: {
        drugs: 0,
        diseases: 0,
        cases: 0,
        pearls: 0,
        total_searchable: 0,
        roadmap_diseases_total: 0,
        roadmap_diseases_ready: 0,
        market_drugs: 0,
        atlas_images: 0,
        stg_diseases: 0,
        stg_general_diseases: 0
      }
    },
    drugs: {},
    diseases: {},
    cases: {},
    pearls: {},
    roadmap: {
      diseases: [],
      top_actives: [],
      stats: { diseases_ready: 0, diseases_total: 0, actives_ready: 0, actives_total: 0 }
    },
    search_index: []
  };

  const DEFAULT_RX_HEADER = {
    patientName: "",
    patientAge: "",
    patientGender: "",
    allergies: "",
    diagnosis: "",
    requestedLabs: "",
    followUpNote: ""
  };

  const DEFAULT_CLINIC_PROFILE = {
    clinicName: "Clinic OS — Personal Practice",
    doctorName: "",
    specialtyLine: "Outpatient Clinic & Emergency Reference",
    doctorSubtitle: "Outpatient Clinic & Emergency Reference",
    phone: ""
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

  function getFormDefaults(drug) {
    if (!drug || !Array.isArray(drug.formulations) || !drug.formulations.length) {
      return { form: "tablet", dose_unit: "mg", route: "PO", duration_unit: "d" };
    }
    const firstForm = drug.formulations[0];
    const fkey = String(firstForm.form || "tablet").toLowerCase();
    const mapped = DRUG_FORM_DEFAULTS[fkey] || { dose_unit: "mg", route: "PO", duration_unit: "d" };
    const route = Array.isArray(firstForm.allowed_routes) && firstForm.allowed_routes[0]
      ? firstForm.allowed_routes[0]
      : mapped.route;
    return {
      form: fkey,
      dose_unit: mapped.dose_unit,
      route: route,
      duration_unit: mapped.duration_unit
    };
  }

  function inferMarketFormDefaults(formStr) {
    const f = String(formStr || "").toLowerCase();
    if (/syrup|oral\s*solution|susp/.test(f)) return { form: "syrup", dose_unit: "ml", route: "PO" };
    if (/sachet|effervescent/.test(f)) return { form: "sachet", dose_unit: "sachet", route: "PO" };
    if (/iv\s*solution|infusion/.test(f)) return { form: "infusion", dose_unit: "ml", route: "IV_infusion" };
    if (/injection|amp|vial/.test(f)) return { form: "ampoule", dose_unit: "ml", route: "IM" };
    if (/nebulizer|inhaler|spray/.test(f)) return { form: "inhaler", dose_unit: "puff", route: "Inhalation" };
    if (/suppository|enema/.test(f)) return { form: "suppository", dose_unit: "supp", route: "PR" };
    if (/drops/.test(f)) return { form: "drops", dose_unit: "drops", route: "Topical" };
    if (/topical|cream|gel|oint/.test(f)) return { form: "cream", dose_unit: "app", route: "Topical" };
    if (/capsule/.test(f)) return { form: "capsule", dose_unit: "cap", route: "PO" };
    return { form: "tablet", dose_unit: "tab", route: "PO" };
  }

  function normalizeScratchpadItem(rawItem, idx) {
    const item = rawItem && typeof rawItem === "object" ? rawItem : {};
    return {
      uid: item.uid || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      sequence: Number.isFinite(Number(item.sequence)) ? Number(item.sequence) : idx + 1,
      drug_id: item.drug_id || "",
      is_market: Boolean(item.is_market),
      market_id: item.market_id ? String(item.market_id) : "",
      is_custom: Boolean(item.is_custom),
      generic_name: item.generic_name || "",
      brand: item.brand || "",
      form: item.form || "",
      dose_value: item.dose_value !== undefined && item.dose_value !== null ? item.dose_value : "",
      dose_unit: item.dose_unit || "mg",
      dose_type: item.dose_type || "ordered",
      route: item.route || "PO",
      frequency: item.frequency !== undefined && item.frequency !== null ? item.frequency : "",
      period: item.period !== undefined && item.period !== null ? item.period : 1,
      period_unit: item.period_unit || "d",
      duration_value: item.duration_value !== undefined && item.duration_value !== null ? item.duration_value : "",
      duration_unit: item.duration_unit || "d",
      as_needed: Boolean(item.as_needed),
      as_needed_for: item.as_needed_for || "",
      chronic: Boolean(item.chronic),
      priority: item.priority || "routine",
      patient_instruction: item.patient_instruction || "",
      doctor_note: item.doctor_note || "",
      added_at: item.added_at || new Date().toISOString()
    };
  }

  const loadedScratchpad = safeReadJSON(LS_KEYS.SCRATCHPAD, []).map(normalizeScratchpadItem);
  const loadedClinicProfile = Object.assign({}, DEFAULT_CLINIC_PROFILE, safeReadJSON(LS_KEYS.CLINIC_PROFILE, {}));
  loadedClinicProfile.doctorSubtitle = loadedClinicProfile.specialtyLine || loadedClinicProfile.doctorSubtitle || DEFAULT_CLINIC_PROFILE.specialtyLine;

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
    activeMarketItem: null,
    activeAtlasItem: null,
    activeIngredientDrawer: null,
    rxScratchpad: loadedScratchpad,
    rxHeader: Object.assign({}, DEFAULT_RX_HEADER, safeReadJSON(LS_KEYS.RX_HEADER, {})),
    clinicProfile: loadedClinicProfile,
    notes: safeReadJSON(LS_KEYS.NOTES, []),
    recentItems: safeReadJSON(LS_KEYS.RECENT, []),
    marketStatus: {
      ready: false,
      loading: false,
      count: 0,
      snapshotDate: null,
      error: null
    },
    stgStatus: {
      ready: false,
      loading: false,
      count: 0,
      generalCount: 0,
      source: null,
      error: null
    },
    atlasStatus: {
      ready: false,
      loading: false,
      count: 0,
      items: [],
      meta: null
    },
    uiFilters: {
      selectedDrugFamily: null,
      drugClass: "all",
      drugSubgroup: "all",
      drugPotency: "all",
      drugForm: "all",
      drugUseCase: "all",
      drugLayerTab: "all",
      drugFamilyQuery: "",
      marketBrowseLimit: 24,
      diseaseSetting: "all",
      stgLevel: "all",
      stgSpecialty: "all",
      stgIncludeHivTb: false,
      stgQuery: "",
      stgLimit: 36,
      caseSubtype: "all",
      notesTab: "notes",
      searchType: "all",
      roadmapTab: "diseases",
      roadmapQuery: "",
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

  function renumberScratchpad() {
    state.rxScratchpad.forEach((item, idx) => {
      item.sequence = idx + 1;
    });
  }

  function addToScratchpad(drugId, brandLabel, extraFields) {
    const drug = state.bundle.drugs[drugId];
    if (!drug) return false;
    const defaults = getFormDefaults(drug);
    const defaultRx = drug.default_prescription || {};
    const extra = extraFields && typeof extraFields === "object" ? extraFields : {};
    const defaultBrand = drug.egyptian_brands && drug.egyptian_brands[0]
      ? drug.egyptian_brands[0].name
      : drug.generic_name;

    const entry = normalizeScratchpadItem(
      Object.assign(
        {
          drug_id: drugId,
          is_market: false,
          is_custom: false,
          generic_name: drug.generic_name || "",
          brand: brandLabel || defaultBrand,
          form: defaults.form,
          dose_unit: defaults.dose_unit,
          route: defaults.route,
          duration_unit: defaults.duration_unit
        },
        defaultRx,
        extra,
        { sequence: state.rxScratchpad.length + 1 }
      ),
      state.rxScratchpad.length
    );

    state.rxScratchpad.push(entry);
    renumberScratchpad();
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
    return true;
  }

  // Add any of the 27,617 Egyptian Market products directly into Rx Builder
  function addMarketDrugToScratchpad(marketItem) {
    if (!marketItem || !marketItem.name) return false;
    // Upgrade automatically to verified clinical card if linked!
    if (marketItem.linkedDrugId && state.bundle && state.bundle.drugs && state.bundle.drugs[marketItem.linkedDrugId]) {
      return addToScratchpad(marketItem.linkedDrugId, marketItem.name);
    }

    const def = inferMarketFormDefaults(marketItem.form);
    const entry = normalizeScratchpadItem(
      {
        drug_id: "market:" + String(marketItem.id),
        is_market: true,
        market_id: String(marketItem.id),
        is_custom: false,
        generic_name: marketItem.active || marketItem.name,
        brand: marketItem.name,
        form: def.form,
        dose_value: "",
        dose_unit: def.dose_unit,
        route: def.route,
        duration_unit: "d",
        patient_instruction: "",
        sequence: state.rxScratchpad.length + 1
      },
      state.rxScratchpad.length
    );

    state.rxScratchpad.push(entry);
    renumberScratchpad();
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
    return true;
  }

  // Add a custom free-text medication / supplement directly into Rx Builder
  function addCustomDrugToScratchpad(customName) {
    const clean = String(customName || "").trim();
    if (!clean) return false;
    const entry = normalizeScratchpadItem(
      {
        drug_id: "custom:" + Date.now().toString(36),
        is_market: false,
        is_custom: true,
        generic_name: clean,
        brand: clean,
        form: "tablet",
        dose_value: "",
        dose_unit: "tab",
        route: "PO",
        duration_unit: "d",
        patient_instruction: "",
        sequence: state.rxScratchpad.length + 1
      },
      state.rxScratchpad.length
    );

    state.rxScratchpad.push(entry);
    renumberScratchpad();
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
    return true;
  }

  function updateScratchpadItem(uid, patch) {
    const idx = state.rxScratchpad.findIndex((x) => x.uid === uid);
    if (idx === -1 || !patch || typeof patch !== "object") return false;
    state.rxScratchpad[idx] = normalizeScratchpadItem(
      Object.assign({}, state.rxScratchpad[idx], patch),
      idx
    );
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad_edit");
    return true;
  }

  function moveScratchpadItem(uid, direction) {
    const idx = state.rxScratchpad.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const target = direction === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= state.rxScratchpad.length) return false;
    const tmp = state.rxScratchpad[idx];
    state.rxScratchpad[idx] = state.rxScratchpad[target];
    state.rxScratchpad[target] = tmp;
    renumberScratchpad();
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
    return true;
  }

  function removeFromScratchpad(uid) {
    state.rxScratchpad = state.rxScratchpad.filter((item) => item.uid !== uid);
    renumberScratchpad();
    safeWriteJSON(LS_KEYS.SCRATCHPAD, state.rxScratchpad);
    notify("scratchpad");
  }

  // Clear ALL encounter/visit data (medications + patient name, age, diagnosis, allergies, labs, follow-up)
  // while keeping persistent Clinic Header Profile intact!
  function clearScratchpad() {
    state.rxScratchpad = [];
    state.rxHeader = Object.assign({}, DEFAULT_RX_HEADER);
    safeWriteJSON(LS_KEYS.SCRATCHPAD, []);
    safeWriteJSON(LS_KEYS.RX_HEADER, state.rxHeader);
    notify("scratchpad");
  }

  function setRxHeader(patch) {
    if (!patch || typeof patch !== "object") return;
    state.rxHeader = Object.assign({}, state.rxHeader, patch);
    safeWriteJSON(LS_KEYS.RX_HEADER, state.rxHeader);
    notify("rx_header");
  }

  function setClinicProfile(patch) {
    if (!patch || typeof patch !== "object") return;
    state.clinicProfile = Object.assign({}, state.clinicProfile, patch);
    if (patch.specialtyLine !== undefined) {
      state.clinicProfile.doctorSubtitle = patch.specialtyLine;
    }
    safeWriteJSON(LS_KEYS.CLINIC_PROFILE, state.clinicProfile);
    notify("clinic_profile");
  }

  function setMarketStatus(patch) {
    state.marketStatus = Object.assign({}, state.marketStatus, patch || {});
    notify("market_status");
  }

  function setStgStatus(patch) {
    state.stgStatus = Object.assign({}, state.stgStatus, patch || {});
    notify("stg_status");
  }

  function setAtlasStatus(patch) {
    state.atlasStatus = Object.assign({}, state.atlasStatus, patch || {});
    notify("atlas_status");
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
        state.bundle = Object.assign({}, EMPTY_BUNDLE, cached);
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
        state.bundle = Object.assign({}, EMPTY_BUNDLE, data);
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
    DRUG_FORM_DEFAULTS: DRUG_FORM_DEFAULTS,
    state: state,
    subscribe: subscribe,
    notify: notify,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    toggleSafetyFlag: toggleSafetyFlag,
    setSafetyProfile: setSafetyProfile,
    clearSafety: clearSafety,
    setChildWeight: setChildWeight,
    getFormDefaults: getFormDefaults,
    addToScratchpad: addToScratchpad,
    addMarketDrugToScratchpad: addMarketDrugToScratchpad,
    addCustomDrugToScratchpad: addCustomDrugToScratchpad,
    updateScratchpadItem: updateScratchpadItem,
    moveScratchpadItem: moveScratchpadItem,
    removeFromScratchpad: removeFromScratchpad,
    clearScratchpad: clearScratchpad,
    setRxHeader: setRxHeader,
    setClinicProfile: setClinicProfile,
    setMarketStatus: setMarketStatus,
    setStgStatus: setStgStatus,
    setAtlasStatus: setAtlasStatus,
    addNote: addNote,
    deleteNote: deleteNote,
    importNotes: importNotes,
    trackRecent: trackRecent,
    loadBundle: loadBundle,
    checkForUpdates: checkForUpdates
  };
})(window);
