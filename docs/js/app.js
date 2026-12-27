/* Clinic OS v2.0 Main Controller, Offline Hash Router, IndexedDB Sync & Event Orchestrator */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Renderers = ClinicOS.Renderers;
  const Calculators = ClinicOS.Calculators;
  const Safety = ClinicOS.Safety;
  const MarketDB = ClinicOS.MarketDB;
  const DrugImages = ClinicOS.DrugImages;
  const RxBuilder = ClinicOS.RxBuilder;

  let toastTimer = null;
  let searchDebounce = null;
  let rxEditRefreshTimer = null;

  function $(id) {
    return global.document.getElementById(id);
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(() => {
      el.classList.add("hidden");
    }, 2800);
  }

  function parseRoute() {
    const raw = (global.location.hash || "#home").replace(/^#\/?/, "").trim();
    if (!raw) return { page: "home", id: null };
    const parts = raw.split("/");
    return { page: parts[0] || "home", id: parts[1] ? decodeURIComponent(parts[1]) : null };
  }

  function navigate(route) {
    const targetHash = "#" + route.replace(/^#/, "");
    if (Store.state.searchQuery) {
      Store.state.searchQuery = "";
      const inp = $("globalSearch");
      if (inp) inp.value = "";
      const clr = $("btnClearSearch");
      if (clr) clr.classList.add("hidden");
    }
    if (global.location.hash !== targetHash) {
      global.location.hash = targetHash;
    } else {
      renderApp();
    }
  }

  function syncChrome(state) {
    const counts = (state.bundle && state.bundle.meta && state.bundle.meta.counts) || {};
    const rmStats = (state.bundle && state.bundle.roadmap && state.bundle.roadmap.stats) || {};
    const setTxt = (id, val) => { const el = $(id); if (el) el.textContent = String(val); };

    setTxt("cntDiseases", counts.diseases || 0);
    setTxt("cntDrugs", counts.drugs || 0);
    setTxt("cntCases", counts.cases || 0);
    setTxt("cntPearls", counts.pearls || 0);
    setTxt("cntRoadmap", rmStats.diseases_total || counts.roadmap_diseases_total || 0);
    setTxt("cntScratchpad", state.rxScratchpad.length);
    setTxt("cntNotes", state.notes.length);

    const ver = state.bundle && state.bundle.meta && state.bundle.meta.bundle_hash
      ? "v" + (state.bundle.meta.schema_version || "2.0") + " #" + String(state.bundle.meta.bundle_hash).slice(0, 5)
      : "v2.0";
    setTxt("sbBundleVersion", ver);

    const route = parseRoute();
    const topRoute = route.page === "disease" ? "diseases"
      : route.page === "case" ? "cases"
      : route.page === "pearl" ? "pearls"
      : route.page;

    global.document.querySelectorAll(".sb-item[data-route], .bn-item[data-route]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-route") === topRoute);
    });

    global.document.querySelectorAll(".safety-chip[data-flag]").forEach((chip) => {
      const f = chip.getAttribute("data-flag");
      chip.classList.toggle("active", state.safetyFlags.has(f));
    });

    const weightEl = $("childWeightInput");
    if (weightEl && global.document.activeElement !== weightEl) {
      weightEl.value = state.childWeightKg ? String(state.childWeightKg) : "";
    }

    const hasSafety = state.safetyFlags.size > 0 || state.childWeightKg !== null;
    const resetBtn = $("btnResetSafety");
    if (resetBtn) resetBtn.classList.toggle("hidden", !hasSafety);

    const banner = $("activeSafetyBanner");
    if (banner) {
      if (hasSafety) {
        const labels = Array.from(state.safetyFlags).map((f) => {
          const m = Safety.FLAG_META[f];
          return m ? m.icon + " " + m.short : f;
        });
        if (state.childWeightKg) {
          labels.push("⚖️ " + state.childWeightKg + " kg (auto-dosing ON)");
        }
        banner.innerHTML =
          "<span><strong>🛡️ Active Patient Safety Filters:</strong> " + Renderers.esc(labels.join(" • ")) + "</span>" +
          '<button type="button" class="btn-outline sm" id="btnBannerClearSafety">Reset</button>';
        banner.classList.remove("hidden");
      } else {
        banner.classList.add("hidden");
      }
    }

    const updBanner = $("updateBanner");
    if (updBanner) {
      updBanner.classList.toggle("hidden", !state.pendingUpdateMeta);
    }
  }

  function syncNetworkStatus() {
    const online = global.navigator.onLine;
    const dot = $("topNetDot");
    const sbPill = $("sbNetStatus");
    if (dot) {
      dot.classList.toggle("offline", !online);
      dot.title = online ? "Online (Offline Cache Ready)" : "Offline Mode Active";
    }
    if (sbPill) {
      sbPill.classList.toggle("offline", !online);
      sbPill.textContent = online ? "● Online • Cached" : "● Offline Mode";
    }
  }

  function hydrateActiveDrawerPhoto() {
    if (!DrugImages) return;
    const widget = $("drawerPhotoWidget");
    if (!widget) return;
    const key = widget.getAttribute("data-photo-key");
    const official = widget.getAttribute("data-official-img") || "";
    const gq = widget.getAttribute("data-google-query") || "";
    DrugImages.hydrateDrawerPhoto(key, official, gq);

    const fileInp = $("drawerPhotoInput");
    if (fileInp && !fileInp.dataset.bound) {
      fileInp.dataset.bound = "1";
      fileInp.addEventListener("change", async (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        showToast("📷 Compressing & saving photo offline...");
        try {
          const dataUrl = await DrugImages.compressFileToDataUrl(file);
          await DrugImages.saveCustomImage(key, dataUrl);
          await DrugImages.hydrateDrawerPhoto(key, official, gq);
          showToast("✅ تم حفظ صورة العلبة أوفلاين في جهازك!");
        } catch (err) {
          showToast("Could not save photo: " + (err && err.message ? err.message : "error"));
        }
      });
    }
    const delBtn = $("btnDeleteCustomPhoto");
    if (delBtn && !delBtn.dataset.bound) {
      delBtn.dataset.bound = "1";
      delBtn.addEventListener("click", async () => {
        await DrugImages.deleteCustomImage(key);
        await DrugImages.hydrateDrawerPhoto(key, official, gq);
        showToast("🗑️ تم حذف الصورة الشخصية.");
      });
    }
  }

  function openDrugDrawer(drugId) {
    const drug = Store.state.bundle.drugs[drugId];
    if (!drug) {
      showToast("Clinical drug card not found.");
      return;
    }
    Store.state.activeDrawerDrugId = drugId;
    Store.state.activeMarketItem = null;
    Store.state.activeAtlasItem = null;
    Store.trackRecent("drug", drugId, drug.generic_name);

    const eyebrow = $("drawerEyebrow");
    const titleEl = $("drawerTitle");
    const bodyEl = $("drawerBody");
    const addBtn = $("btnAddDrawerToRx");
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");

    if (eyebrow) eyebrow.textContent = "✅ VERIFIED CLINICAL DRUG CARD";
    if (titleEl) titleEl.textContent = drug.generic_name;
    if (addBtn) addBtn.classList.remove("hidden");
    if (bodyEl) bodyEl.innerHTML = Renderers.renderDrugDrawerContent(drugId, Store.state);
    if (drawer) drawer.classList.remove("hidden");
    if (backdrop) backdrop.classList.remove("hidden");
    hydrateActiveDrawerPhoto();
  }

  function openMarketDrugDrawer(recordId) {
    const item = MarketDB ? MarketDB.getById(recordId) : null;
    if (!item) {
      showToast("Market product not found.");
      return;
    }
    Store.state.activeDrawerDrugId = null;
    Store.state.activeMarketItem = item;
    Store.state.activeAtlasItem = null;

    const eyebrow = $("drawerEyebrow");
    const titleEl = $("drawerTitle");
    const bodyEl = $("drawerBody");
    const addBtn = $("btnAddDrawerToRx");
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");

    if (eyebrow) eyebrow.textContent = "🇪🇬 EGYPTIAN MARKET DIRECTORY (NO DOSES)";
    if (titleEl) titleEl.textContent = item.name;
    if (addBtn) addBtn.classList.add("hidden");
    if (bodyEl) bodyEl.innerHTML = Renderers.renderMarketDrugDrawerContent(item, Store.state);
    if (drawer) drawer.classList.remove("hidden");
    if (backdrop) backdrop.classList.remove("hidden");
    hydrateActiveDrawerPhoto();
  }

  function openAtlasDrawer(atlasId) {
    const item = DrugImages ? DrugImages.getAtlasItemById(atlasId) : null;
    if (!item) {
      showToast("Atlas image not found.");
      return;
    }
    Store.state.activeDrawerDrugId = null;
    Store.state.activeMarketItem = null;
    Store.state.activeAtlasItem = item;

    const eyebrow = $("drawerEyebrow");
    const titleEl = $("drawerTitle");
    const bodyEl = $("drawerBody");
    const addBtn = $("btnAddDrawerToRx");
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");

    if (eyebrow) eyebrow.textContent = "🖼️ PERSONAL VISUAL DRUG ATLAS (OFFLINE)";
    if (titleEl) titleEl.textContent = item.title;
    if (addBtn) addBtn.classList.add("hidden");
    if (bodyEl) bodyEl.innerHTML = Renderers.renderAtlasDrawerContent(item);
    if (drawer) drawer.classList.remove("hidden");
    if (backdrop) backdrop.classList.remove("hidden");
  }

  function closeDrugDrawer() {
    Store.state.activeDrawerDrugId = null;
    Store.state.activeMarketItem = null;
    Store.state.activeAtlasItem = null;
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");
    if (drawer) drawer.classList.add("hidden");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function bindToolsInteractions() {
    // 1. Pediatric Bahmni Calculator
    const pedsDrugSel = $("pedsCalcDrug");
    const pedsRule = $("pedsCalcRule");
    const pedsWeight = $("pedsCalcWeight");
    const pedsMgKg = $("pedsCalcMgKg");
    const pedsStrength = $("pedsCalcStrength");
    const pedsVol = $("pedsCalcVol");
    const pedsOut = $("pedsCalcOutput");

    function updatePedsCalc() {
      if (!pedsOut) return;
      const rule = pedsRule ? pedsRule.value : "mg/kg";
      const w = parseFloat(pedsWeight && pedsWeight.value);
      const rate = parseFloat(pedsMgKg && pedsMgKg.value);
      const str = parseFloat(pedsStrength && pedsStrength.value);
      const vol = parseFloat(pedsVol && pedsVol.value);
      const drug = pedsDrugSel && pedsDrugSel.value ? Store.state.bundle.drugs[pedsDrugSel.value] : null;
      const pedsInfo = drug && drug.dosing && drug.dosing.pediatric ? drug.dosing.pediatric : {};

      const res = Calculators.calcPediatricDose({
        rule: rule,
        weightKg: w,
        doseRate: rate,
        isPerDay: false,
        dividedDoses: 1,
        mgPerMl: str > 0 && vol > 0 ? str / vol : null,
        maxSingleMg: pedsInfo.max_single_mg || null,
        maxDailyMg: pedsInfo.max_daily_mg || null
      });

      if (!res) {
        pedsOut.innerHTML = '<span class="muted">Enter weight and dose rate (or select a verified drug) to calculate.</span>';
        return;
      }

      const mainStr = res.doseUnit === "ml"
        ? Renderers.esc(res.singleDoseMl) + " ml"
        : Renderers.esc(res.singleDoseValue) + " " + Renderers.esc(res.doseUnit) +
          (res.singleDoseMl !== null ? " = " + Renderers.esc(res.singleDoseMl) + " ml" : "");

      pedsOut.innerHTML =
        '<div class="calc-big-value">' + mainStr + "</div>" +
        '<div class="muted" style="font-size:0.82rem;margin-top:4px;">Rule: <strong>' + Renderers.esc(res.rule) + "</strong>" +
        (res.weightKg ? " • Weight: " + Renderers.esc(res.weightKg) + " kg" : "") +
        (res.mgPerMl ? " • Conc: " + Renderers.esc(res.mgPerMl) + " mg/ml" : "") + "</div>" +
        (pedsInfo.notes ? '<div dir="auto" style="font-size:0.84rem;margin-top:6px;">ℹ️ ' + Renderers.esc(pedsInfo.notes) + "</div>" : "") +
        (res.warnings.length ? '<div style="color:var(--warn);font-size:0.84rem;margin-top:6px;">⚠️ ' + Renderers.esc(res.warnings.join(" ")) + "</div>" : "");
    }

    if (pedsDrugSel) {
      pedsDrugSel.addEventListener("change", () => {
        const drug = Store.state.bundle.drugs[pedsDrugSel.value];
        if (!drug) return;
        const peds = (drug.dosing && drug.dosing.pediatric) || {};
        if (pedsRule) pedsRule.value = "mg/kg";
        if (pedsMgKg) {
          pedsMgKg.value = peds.mg_per_kg_dose || peds.mg_per_kg_day_min || "";
        }
        const syrup = (drug.formulations || []).find((f) => Calculators.getMgPerMl(f) !== null);
        if (syrup) {
          if (pedsStrength && syrup.strength_mg) pedsStrength.value = syrup.strength_mg;
          if (pedsVol && syrup.volume_ml) pedsVol.value = syrup.volume_ml;
        }
        updatePedsCalc();
      });
    }
    [pedsRule, pedsWeight, pedsMgKg, pedsStrength, pedsVol].forEach((el) => {
      if (el) el.addEventListener("input", updatePedsCalc);
      if (el && el.tagName === "SELECT") el.addEventListener("change", updatePedsCalc);
    });

    // 2. Emergency Injection Calculator
    const injDrugSel = $("injCalcDrug");
    const injMode = $("injCalcMode");
    const injStr = $("injCalcStrength");
    const injVol = $("injCalcVol");
    const injVal = $("injCalcInput");
    const injOut = $("injCalcOutput");

    function updateInjCalc() {
      if (!injOut) return;
      const drug = injDrugSel && injDrugSel.value ? Store.state.bundle.drugs[injDrugSel.value] : null;
      const res = Calculators.calcInjection({
        mode: injMode ? injMode.value : "mg_to_ml",
        strengthMg: injStr ? injStr.value : 0,
        volumeMl: injVol ? injVol.value : 0,
        inputVal: injVal ? injVal.value : 0
      });

      let warnHtml = "";
      if (drug) {
        const fatal = Safety.hasFatalRouteWarning(drug);
        if (fatal.length) {
          warnHtml += '<div style="color:var(--danger);font-weight:700;font-size:0.84rem;margin-top:6px;">☠️ ' +
            fatal.map((f) => "NO " + Renderers.esc(f.route) + ": " + Renderers.esc(f.reason)).join(" | ") + "</div>";
        }
        if (drug.iv_compatibility && drug.iv_compatibility.notes) {
          warnHtml += '<div dir="auto" class="muted" style="font-size:0.82rem;margin-top:4px;">💧 ' +
            Renderers.esc(drug.iv_compatibility.notes) + "</div>";
        }
      }

      if (!res) {
        injOut.innerHTML = '<span class="muted">Enter ampoule mg, ml, and desired target value.</span>' + warnHtml;
        return;
      }

      injOut.innerHTML =
        '<div class="calc-big-value">' + Renderers.esc(res.drawMl) + " ml ⇄ " + Renderers.esc(res.doseMg) + " mg</div>" +
        '<div class="muted" style="font-size:0.82rem;margin-top:4px;">Concentration: <strong>' + Renderers.esc(res.mgPerMl) +
        " mg/ml</strong> • Ampoules needed: <strong>" + Renderers.esc(res.ampoulesNeeded) + "</strong></div>" +
        warnHtml;
    }

    if (injDrugSel) {
      injDrugSel.addEventListener("change", () => {
        const drug = Store.state.bundle.drugs[injDrugSel.value];
        if (!drug) return;
        const amp = (drug.formulations || []).find((f) => Calculators.getMgPerMl(f) !== null);
        if (amp) {
          if (injStr && amp.strength_mg) injStr.value = amp.strength_mg;
          if (injVol && amp.volume_ml) injVol.value = amp.volume_ml;
          if (injVal && !injVal.value && amp.strength_mg) injVal.value = amp.strength_mg;
        }
        updateInjCalc();
      });
    }
    [injMode, injStr, injVol, injVal].forEach((el) => {
      if (el) el.addEventListener("input", updateInjCalc);
    });

    // 3. Safe BMI Calculator
    const bmiW = $("bmiCalcWeight");
    const bmiH = $("bmiCalcHeight");
    const bmiOut = $("bmiCalcOutput");

    function updateBmiCalc() {
      if (!bmiOut) return;
      const res = Calculators.calcBMI(bmiW && bmiW.value, bmiH && bmiH.value);
      if (!res) {
        bmiOut.innerHTML = '<span class="muted">Enter weight (kg) and height (cm) to compute BMI.</span>';
        return;
      }
      if (!res.valid) {
        bmiOut.innerHTML = '<div style="color:var(--danger);font-weight:700;font-size:0.86rem;">⚠️ ' + Renderers.esc(res.warnings.join(" ")) + "</div>";
        return;
      }
      bmiOut.innerHTML =
        '<div class="calc-big-value">BMI ' + Renderers.esc(res.bmi) + ' kg/m² <span class="badge ' + Renderers.esc(res.severity) + '">' + Renderers.esc(res.category) + "</span></div>" +
        '<div dir="rtl" class="muted" style="font-size:0.86rem;margin-top:4px;">التصنيف: <strong>' + Renderers.esc(res.categoryAr) + "</strong></div>";
    }
    [bmiW, bmiH].forEach((el) => {
      if (el) el.addEventListener("input", updateBmiCalc);
    });

    // 4. Rx Builder Actions
    const btnAddSel = $("btnAddSelectedToRx");
    if (btnAddSel) {
      btnAddSel.addEventListener("click", () => {
        const sel = $("rxAddSelect");
        if (!sel || !sel.value) {
          showToast("Select a drug first.");
          return;
        }
        Store.addToScratchpad(sel.value);
        showToast("Added to Rx Builder.");
      });
    }
    const btnClearRx = $("btnClearScratchpad");
    if (btnClearRx) {
      btnClearRx.addEventListener("click", () => {
        Store.clearScratchpad();
        showToast("Rx Builder cleared.");
      });
    }
    const btnPrintRx = $("btnPrintRx");
    if (btnPrintRx && RxBuilder) {
      btnPrintRx.addEventListener("click", () => {
        RxBuilder.printPrescription(Store.state);
      });
    }

    // Bind Rx Builder inline field edits without losing focus
    const main = $("mainView");
    if (main) {
      main.querySelectorAll("[data-rx-header]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const patch = {};
          patch[inp.getAttribute("data-rx-header")] = inp.value;
          Store.setRxHeader(patch);
        });
      });
      main.querySelectorAll("[data-clinic-field]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const patch = {};
          patch[inp.getAttribute("data-clinic-field")] = inp.value;
          Store.setClinicProfile(patch);
        });
      });
      main.querySelectorAll("[data-rx-uid][data-rx-field]").forEach((inp) => {
        const eventName = inp.tagName === "SELECT" ? "change" : "input";
        inp.addEventListener(eventName, () => {
          const uid = inp.getAttribute("data-rx-uid");
          const field = inp.getAttribute("data-rx-field");
          const patch = {};
          patch[field] = inp.value;
          Store.updateScratchpadItem(uid, patch);
          // Re-run audit cleanly when duration/dose/route/frequency changes after short pause
          if (field === "duration_value" || field === "dose_value" || field === "route" || field === "frequency") {
            if (rxEditRefreshTimer) global.clearTimeout(rxEditRefreshTimer);
            rxEditRefreshTimer = global.setTimeout(() => {
              if (!global.document.activeElement || !global.document.activeElement.hasAttribute("data-rx-uid")) {
                renderApp();
              }
            }, 900);
          }
        });
        inp.addEventListener("blur", () => {
          const field = inp.getAttribute("data-rx-field");
          if (field === "duration_value" || field === "dose_value" || field === "route" || field === "frequency") {
            renderApp();
          }
        });
      });
      main.querySelectorAll("[data-rx-uid][data-rx-check]").forEach((chk) => {
        chk.addEventListener("change", () => {
          const uid = chk.getAttribute("data-rx-uid");
          const field = chk.getAttribute("data-rx-check");
          const patch = {};
          patch[field] = chk.checked;
          Store.updateScratchpadItem(uid, patch);
          renderApp();
        });
      });
    }
  }

  function bindDrugsInteractions() {
    const inp = $("drugFamilySearchInput");
    if (inp) {
      inp.addEventListener("input", () => {
        Store.state.uiFilters.drugFamilyQuery = inp.value;
        Store.state.uiFilters.marketBrowseLimit = 24;
        const container = $("drugsResultsContainer");
        if (container) {
          container.innerHTML = Renderers.renderDrugsResultsBody(Store.state);
        }
      });
    }
    const precacheBtn = $("btnPrecacheAtlas");
    if (precacheBtn && DrugImages) {
      precacheBtn.addEventListener("click", async () => {
        if (!global.navigator.onLine) {
          showToast("Connect to Wi-Fi once to cache all 327 Atlas photos offline.");
          return;
        }
        precacheBtn.disabled = true;
        precacheBtn.textContent = "⏳ Caching 0%...";
        const res = await DrugImages.precacheAllAtlasImages((done, total) => {
          const pct = Math.round((done / Math.max(total, 1)) * 100);
          precacheBtn.textContent = "⏳ Caching " + pct + "% (" + done + "/" + total + ")";
        });
        precacheBtn.disabled = false;
        precacheBtn.textContent = "✅ Atlas Cached (" + res.cached + ")";
        showToast("✅ All " + res.cached + " Visual Atlas photos are now cached 100% offline!");
      });
    }
  }

  function bindRoadmapInteractions() {
    const inp = $("roadmapFilterInput");
    if (inp) {
      inp.addEventListener("input", () => {
        Store.state.uiFilters.roadmapQuery = inp.value;
        const container = $("roadmapListContainer");
        if (container) {
          container.innerHTML = Renderers.renderRoadmapListBody(Store.state);
        }
      });
    }
  }

  function bindNotesInteractions() {
    const form = $("quickNoteForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        Store.addNote({
          title: $("noteTitle").value,
          category: $("noteCategory").value,
          tags: $("noteTags").value,
          body: $("noteBody").value
        });
        showToast("Shift note saved offline.");
      });
    }

    const btnExp = $("btnExportNotes");
    if (btnExp) {
      btnExp.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(Store.state.notes, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = global.document.createElement("a");
        a.href = url;
        a.download = "clinic_os_notes_" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        URL.revokeObjectURL(url);
        showToast("Notes exported as JSON.");
      });
    }

    const impInput = $("inputImportNotes");
    if (impInput) {
      impInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            const count = Store.importNotes(parsed);
            showToast("Imported " + count + " note(s).");
          } catch (_) {
            showToast("Invalid JSON notes file.");
          }
        };
        reader.readAsText(file);
      });
    }
  }

  function renderApp(stateObj, reason) {
    // Avoid disrupting active text typing inside Rx Builder inputs or header fields
    if (reason === "scratchpad_edit" || reason === "rx_header" || reason === "clinic_profile") {
      syncChrome(Store.state);
      return;
    }

    const state = Store.state;
    syncChrome(state);

    const main = $("mainView");
    if (!main) return;

    if (state.searchQuery.trim()) {
      main.innerHTML = Renderers.renderSearchResults(state);
    } else {
      const route = parseRoute();
      if (route.page === "diseases") {
        main.innerHTML = Renderers.renderDiseasesList(state);
      } else if (route.page === "disease" && route.id) {
        main.innerHTML = Renderers.renderDiseaseDetail(route.id, state);
      } else if (route.page === "drugs") {
        main.innerHTML = Renderers.renderDrugsList(state);
        bindDrugsInteractions();
      } else if (route.page === "roadmap") {
        main.innerHTML = Renderers.renderRoadmap(state);
        bindRoadmapInteractions();
      } else if (route.page === "cases") {
        main.innerHTML = Renderers.renderCasesList(state);
      } else if (route.page === "case" && route.id) {
        main.innerHTML = Renderers.renderCaseDetail(route.id, state);
      } else if (route.page === "pearls") {
        main.innerHTML = Renderers.renderPearlsList(state);
      } else if (route.page === "pearl" && route.id) {
        main.innerHTML = Renderers.renderPearlDetail(route.id, state);
      } else if (route.page === "tools") {
        main.innerHTML = Renderers.renderTools(state);
        bindToolsInteractions();
      } else if (route.page === "notes") {
        main.innerHTML = Renderers.renderNotes(state);
        bindNotesInteractions();
      } else {
        main.innerHTML = Renderers.renderHome(state);
      }
    }

    if (state.activeDrawerDrugId) {
      const bodyEl = $("drawerBody");
      if (bodyEl) {
        bodyEl.innerHTML = Renderers.renderDrugDrawerContent(state.activeDrawerDrugId, state);
        hydrateActiveDrawerPhoto();
      }
    }
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in global.navigator)) return;
    global.navigator.serviceWorker.register("./sw.js").catch(() => {
      /* Ignore registration error in local file:// previews */
    });
  }

  function setupEventDelegation() {
    global.document.addEventListener("click", (e) => {
      const target = e.target.closest(
        "button, [data-route], [data-open-drug], [data-open-market-drug], [data-open-atlas], [data-open-record], [data-flag], [data-jump-to], [data-apply-protocol], [data-swap-rx], [data-move-rx], [data-select-family]"
      );
      if (!target) return;

      const drugId = target.getAttribute("data-open-drug");
      if (drugId) {
        e.stopPropagation();
        openDrugDrawer(drugId);
        return;
      }

      const marketId = target.getAttribute("data-open-market-drug");
      if (marketId) {
        e.stopPropagation();
        openMarketDrugDrawer(marketId);
        return;
      }

      const atlasId = target.getAttribute("data-open-atlas");
      if (atlasId) {
        e.stopPropagation();
        openAtlasDrawer(atlasId);
        return;
      }

      const atlasSearchQ = target.getAttribute("data-atlas-search-market");
      if (atlasSearchQ) {
        closeDrugDrawer();
        const searchInp = $("globalSearch");
        const clr = $("btnClearSearch");
        if (searchInp) searchInp.value = atlasSearchQ;
        if (clr) clr.classList.remove("hidden");
        Store.state.searchQuery = atlasSearchQ;
        Store.state.uiFilters.searchType = "market";
        renderApp();
        return;
      }

      const selFam = target.getAttribute("data-select-family");
      if (selFam) {
        Store.state.uiFilters.selectedDrugFamily = selFam === "__hub__" ? null : selFam;
        Store.state.uiFilters.drugSubgroup = "all";
        Store.state.uiFilters.drugPotency = "all";
        Store.state.uiFilters.drugForm = "all";
        Store.state.uiFilters.drugUseCase = "all";
        Store.state.uiFilters.drugLayerTab = "all";
        Store.state.uiFilters.drugFamilyQuery = "";
        Store.state.uiFilters.marketBrowseLimit = 24;
        renderApp();
        global.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const dSub = target.getAttribute("data-drug-subgroup");
      if (dSub) {
        Store.state.uiFilters.drugSubgroup = dSub;
        renderApp();
        return;
      }
      const dPot = target.getAttribute("data-drug-potency");
      if (dPot) {
        Store.state.uiFilters.drugPotency = dPot;
        renderApp();
        return;
      }
      const dUc = target.getAttribute("data-drug-usecase");
      if (dUc) {
        Store.state.uiFilters.drugUseCase = dUc;
        Store.state.uiFilters.marketBrowseLimit = 24;
        renderApp();
        return;
      }
      const dLayer = target.getAttribute("data-drug-layer");
      if (dLayer) {
        Store.state.uiFilters.drugLayerTab = dLayer;
        renderApp();
        return;
      }
      if (target.hasAttribute("data-reset-drug-filters")) {
        Store.state.uiFilters.drugSubgroup = "all";
        Store.state.uiFilters.drugPotency = "all";
        Store.state.uiFilters.drugForm = "all";
        Store.state.uiFilters.drugUseCase = "all";
        Store.state.uiFilters.drugFamilyQuery = "";
        Store.state.uiFilters.marketBrowseLimit = 24;
        renderApp();
        return;
      }
      const loadMoreStep = target.getAttribute("data-load-more-market");
      if (loadMoreStep) {
        Store.state.uiFilters.marketBrowseLimit = (Store.state.uiFilters.marketBrowseLimit || 24) + (parseInt(loadMoreStep, 10) || 30);
        const container = $("drugsResultsContainer");
        if (container) {
          container.innerHTML = Renderers.renderDrugsResultsBody(Store.state);
        } else {
          renderApp();
        }
        return;
      }

      const jumpId = target.getAttribute("data-jump-to");
      if (jumpId) {
        const dest = $(jumpId);
        if (dest) {
          dest.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      const applyDisId = target.getAttribute("data-apply-protocol");
      if (applyDisId && RxBuilder) {
        const bucket = target.getAttribute("data-protocol-bucket") || "outpatient";
        const res = RxBuilder.applyDiseaseProtocol(applyDisId, bucket, Store.state);
        showToast("📋 Added " + res.added + " drug(s) to Rx Builder!");
        navigate("tools");
        return;
      }

      const swapUid = target.getAttribute("data-swap-rx");
      const swapToId = target.getAttribute("data-swap-to");
      if (swapUid && swapToId) {
        const altDrug = Store.state.bundle.drugs[swapToId];
        if (altDrug) {
          const def = Store.getFormDefaults(altDrug);
          const brand = altDrug.egyptian_brands && altDrug.egyptian_brands[0] ? altDrug.egyptian_brands[0].name : altDrug.generic_name;
          Store.updateScratchpadItem(swapUid, {
            drug_id: swapToId,
            brand: brand,
            form: def.form,
            dose_unit: def.dose_unit,
            route: def.route
          });
          renderApp();
          showToast("🔄 Swapped to " + altDrug.generic_name + "!");
        }
        return;
      }

      const moveUid = target.getAttribute("data-move-rx");
      const moveDir = target.getAttribute("data-move-dir");
      if (moveUid && moveDir) {
        Store.moveScratchpadItem(moveUid, moveDir);
        return;
      }

      const recSpec = target.getAttribute("data-open-record");
      if (recSpec) {
        e.stopPropagation();
        const parts = recSpec.split(":");
        if (parts.length === 2) {
          closeDrugDrawer();
          navigate(parts[0] + "/" + encodeURIComponent(parts[1]));
        }
        return;
      }

      const addRxId = target.getAttribute("data-add-rx");
      if (addRxId) {
        e.stopPropagation();
        Store.addToScratchpad(addRxId, target.getAttribute("data-rx-brand") || "");
        showToast("Added to Rx Builder.");
        return;
      }

      const remRxUid = target.getAttribute("data-remove-rx");
      if (remRxUid) {
        Store.removeFromScratchpad(remRxUid);
        return;
      }

      const flagKey = target.getAttribute("data-flag");
      if (flagKey) {
        Store.toggleSafetyFlag(flagKey);
        return;
      }

      const caseProfileId = target.getAttribute("data-apply-case-profile");
      if (caseProfileId) {
        const c = Store.state.bundle.cases[caseProfileId];
        if (c && c.patient) {
          Store.setSafetyProfile(c.patient.safety_flags || [], c.patient.weight_kg || null);
          showToast("Patient safety filters loaded!");
        }
        return;
      }

      const protoTab = target.getAttribute("data-protocol-tab");
      if (protoTab) {
        const parts = protoTab.split(":");
        Store.state.uiFilters.protocolTab[parts[0]] = parts[1];
        renderApp();
        return;
      }

      const rmTab = target.getAttribute("data-roadmap-tab");
      if (rmTab) {
        Store.state.uiFilters.roadmapTab = rmTab;
        renderApp();
        return;
      }

      const dClass = target.getAttribute("data-drug-class");
      if (dClass) {
        Store.state.uiFilters.drugClass = dClass;
        renderApp();
        return;
      }
      const dForm = target.getAttribute("data-drug-form");
      if (dForm) {
        Store.state.uiFilters.drugForm = dForm;
        renderApp();
        return;
      }
      const dSetting = target.getAttribute("data-disease-setting");
      if (dSetting) {
        Store.state.uiFilters.diseaseSetting = dSetting;
        renderApp();
        return;
      }
      const cSub = target.getAttribute("data-case-subtype");
      if (cSub) {
        Store.state.uiFilters.caseSubtype = cSub;
        renderApp();
        return;
      }
      const sType = target.getAttribute("data-search-filter");
      if (sType) {
        Store.state.uiFilters.searchType = sType;
        renderApp();
        return;
      }

      const copyNoteId = target.getAttribute("data-copy-note-md");
      if (copyNoteId) {
        const note = Store.state.notes.find((n) => n.id === copyNoteId);
        if (note) {
          const md = "---\ntitle: " + note.title + "\ncategory: " + note.category +
            "\ndate: " + note.created_at.slice(0, 10) +
            "\ntags: [" + note.tags + "]\n---\n\n" + note.body + "\n";
          if (global.navigator.clipboard && global.navigator.clipboard.writeText) {
            global.navigator.clipboard.writeText(md).then(() => showToast("Markdown copied to clipboard!"));
          } else {
            showToast("Clipboard unavailable — use Export JSON.");
          }
        }
        return;
      }
      const delNoteId = target.getAttribute("data-delete-note");
      if (delNoteId) {
        Store.deleteNote(delNoteId);
        showToast("Note deleted.");
        return;
      }

      if (target.id === "btnBannerClearSafety" || target.id === "btnResetSafety") {
        Store.clearSafety();
        showToast("Safety filters cleared.");
        return;
      }
      if (target.id === "btnExitSearchView") {
        Store.state.searchQuery = "";
        const inp = $("globalSearch");
        if (inp) inp.value = "";
        const clr = $("btnClearSearch");
        if (clr) clr.classList.add("hidden");
        renderApp();
        return;
      }

      const route = target.getAttribute("data-route");
      if (route) {
        closeDrugDrawer();
        navigate(route);
      }
    });

    const searchEl = $("globalSearch");
    const clearBtn = $("btnClearSearch");
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        const val = searchEl.value;
        if (clearBtn) clearBtn.classList.toggle("hidden", !val.trim());
        if (searchDebounce) global.clearTimeout(searchDebounce);
        searchDebounce = global.setTimeout(() => {
          Store.state.searchQuery = val;
          renderApp();
        }, 70);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (searchEl) searchEl.value = "";
        clearBtn.classList.add("hidden");
        Store.state.searchQuery = "";
        renderApp();
      });
    }

    const weightEl = $("childWeightInput");
    if (weightEl) {
      weightEl.addEventListener("input", () => {
        Store.setChildWeight(weightEl.value);
      });
    }

    if ($("btnCloseDrawer")) $("btnCloseDrawer").addEventListener("click", closeDrugDrawer);
    if ($("drawerBackdrop")) $("drawerBackdrop").addEventListener("click", closeDrugDrawer);
    if ($("btnAddDrawerToRx")) {
      $("btnAddDrawerToRx").addEventListener("click", () => {
        if (Store.state.activeDrawerDrugId) {
          Store.addToScratchpad(Store.state.activeDrawerDrugId);
          showToast("Added to Rx Builder.");
        }
      });
    }

    if ($("btnThemeToggle")) $("btnThemeToggle").addEventListener("click", () => Store.toggleTheme());
    if ($("btnMobileTheme")) $("btnMobileTheme").addEventListener("click", () => Store.toggleTheme());

    if ($("btnCheckUpdate")) {
      $("btnCheckUpdate").addEventListener("click", async () => {
        showToast("Checking GitHub library...");
        const res = await Store.checkForUpdates();
        if (res.status === "update_available") {
          showToast("New update available!");
        } else if (res.status === "up_to_date") {
          showToast("Library is up to date.");
        } else if (res.status === "offline") {
          showToast("Currently offline — using cached library.");
        } else {
          showToast("Could not reach update server.");
        }
      });
    }
    if ($("btnApplyUpdate")) {
      $("btnApplyUpdate").addEventListener("click", async () => {
        showToast("Downloading updated library...");
        const ok = await Store.loadBundle(true);
        if (ok) {
          const mHash = Store.state.bundle && Store.state.bundle.meta && Store.state.bundle.meta.market
            ? Store.state.bundle.meta.market.market_hash
            : null;
          if (MarketDB) MarketDB.init(mHash, true);
          if (DrugImages) DrugImages.loadAtlas(true);
          if (global.navigator.serviceWorker && global.navigator.serviceWorker.controller) {
            global.navigator.serviceWorker.controller.postMessage({ type: "REFRESH_ALL" });
          }
          showToast("Clinic OS v2.0 library updated!");
        }
      });
    }

    global.document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && (Store.state.activeDrawerDrugId || Store.state.activeMarketItem || Store.state.activeAtlasItem)) {
        closeDrugDrawer();
      } else if (e.key === "/" && global.document.activeElement.tagName !== "INPUT" && global.document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        if (searchEl) searchEl.focus();
      }
    });

    global.addEventListener("hashchange", () => renderApp());
    global.addEventListener("online", () => {
      syncNetworkStatus();
      Store.checkForUpdates();
    });
    global.addEventListener("offline", syncNetworkStatus);
  }

  async function init() {
    Store.setTheme(Store.state.theme);
    syncNetworkStatus();
    registerServiceWorker();
    setupEventDelegation();
    Store.subscribe(renderApp);

    await Store.loadBundle(false);
    renderApp();

    // Hydrate 27,617 Egyptian Drug Market into offline IndexedDB in background
    const mHash = Store.state.bundle && Store.state.bundle.meta && Store.state.bundle.meta.market
      ? Store.state.bundle.meta.market.market_hash
      : null;
    if (MarketDB) {
      MarketDB.init(mHash, false);
    }
    if (DrugImages) {
      DrugImages.loadAtlas(false);
    }

    if (global.navigator.onLine) {
      Store.checkForUpdates();
    }
  }

  if (global.document.readyState === "loading") {
    global.document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
