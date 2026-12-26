/* Clinic OS Main Controller, Offline Hash Router & Event Orchestrator */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Renderers = ClinicOS.Renderers;
  const Calculators = ClinicOS.Calculators;
  const Safety = ClinicOS.Safety;

  let toastTimer = null;
  let searchDebounce = null;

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
    }, 2600);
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
    const setTxt = (id, val) => { const el = $(id); if (el) el.textContent = String(val); };

    setTxt("cntDiseases", counts.diseases || 0);
    setTxt("cntDrugs", counts.drugs || 0);
    setTxt("cntCases", counts.cases || 0);
    setTxt("cntPearls", counts.pearls || 0);
    setTxt("cntScratchpad", state.rxScratchpad.length);
    setTxt("cntNotes", state.notes.length);

    const ver = state.bundle && state.bundle.meta && state.bundle.meta.bundle_hash
      ? "#" + String(state.bundle.meta.bundle_hash).slice(0, 6)
      : "v1.0";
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

  function openDrugDrawer(drugId) {
    const drug = Store.state.bundle.drugs[drugId];
    if (!drug) {
      showToast("Drug card not found in library.");
      return;
    }
    Store.state.activeDrawerDrugId = drugId;
    Store.trackRecent("drug", drugId, drug.generic_name);

    const titleEl = $("drawerTitle");
    const bodyEl = $("drawerBody");
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");

    if (titleEl) titleEl.textContent = drug.generic_name;
    if (bodyEl) bodyEl.innerHTML = Renderers.renderDrugDrawerContent(drugId, Store.state);
    if (drawer) drawer.classList.remove("hidden");
    if (backdrop) backdrop.classList.remove("hidden");
  }

  function closeDrugDrawer() {
    Store.state.activeDrawerDrugId = null;
    const drawer = $("drugDrawer");
    const backdrop = $("drawerBackdrop");
    if (drawer) drawer.classList.add("hidden");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function bindToolsInteractions() {
    const pedsDrugSel = $("pedsCalcDrug");
    const pedsWeight = $("pedsCalcWeight");
    const pedsMgKg = $("pedsCalcMgKg");
    const pedsStrength = $("pedsCalcStrength");
    const pedsVol = $("pedsCalcVol");
    const pedsOut = $("pedsCalcOutput");

    function updatePedsCalc() {
      if (!pedsOut) return;
      const w = parseFloat(pedsWeight && pedsWeight.value);
      const mgkg = parseFloat(pedsMgKg && pedsMgKg.value);
      const str = parseFloat(pedsStrength && pedsStrength.value);
      const vol = parseFloat(pedsVol && pedsVol.value);
      const drug = pedsDrugSel && pedsDrugSel.value ? Store.state.bundle.drugs[pedsDrugSel.value] : null;
      const pedsInfo = drug && drug.dosing && drug.dosing.pediatric ? drug.dosing.pediatric : {};

      const res = Calculators.calcPediatricDose({
        weightKg: w,
        mgPerKg: mgkg,
        isPerDay: false,
        dividedDoses: 1,
        mgPerMl: str > 0 && vol > 0 ? str / vol : null,
        maxSingleMg: pedsInfo.max_single_mg || null,
        maxDailyMg: pedsInfo.max_daily_mg || null
      });

      if (!res) {
        pedsOut.innerHTML = '<span class="muted">Enter weight (kg) and dose (mg/kg/dose) to calculate.</span>';
        return;
      }

      pedsOut.innerHTML =
        '<div class="calc-big-value">' + Renderers.esc(res.singleDoseMg) + " mg" +
        (res.singleDoseMl !== null ? " = " + Renderers.esc(res.singleDoseMl) + " ml" : "") + "</div>" +
        '<div class="muted" style="font-size:0.82rem;margin-top:4px;">Weight: ' + Renderers.esc(res.weightKg) +
        " kg × " + Renderers.esc(res.mgPerKg) + " mg/kg" +
        (res.mgPerMl ? " • Conc: " + Renderers.esc(res.mgPerMl) + " mg/ml" : "") + "</div>" +
        (pedsInfo.notes ? '<div dir="auto" style="font-size:0.84rem;margin-top:6px;">ℹ️ ' + Renderers.esc(pedsInfo.notes) + "</div>" : "") +
        (res.warnings.length ? '<div style="color:var(--warn);font-size:0.84rem;margin-top:6px;">⚠️ ' + Renderers.esc(res.warnings.join(" ")) + "</div>" : "");
    }

    if (pedsDrugSel) {
      pedsDrugSel.addEventListener("change", () => {
        const drug = Store.state.bundle.drugs[pedsDrugSel.value];
        if (!drug) return;
        const peds = (drug.dosing && drug.dosing.pediatric) || {};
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
    [pedsWeight, pedsMgKg, pedsStrength, pedsVol].forEach((el) => {
      if (el) el.addEventListener("input", updatePedsCalc);
    });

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

    const btnAddSel = $("btnAddSelectedToRx");
    if (btnAddSel) {
      btnAddSel.addEventListener("click", () => {
        const sel = $("rxAddSelect");
        if (!sel || !sel.value) {
          showToast("Select a drug first.");
          return;
        }
        Store.addToScratchpad(sel.value);
        showToast("Added to Rx Checker.");
      });
    }
    const btnClearRx = $("btnClearScratchpad");
    if (btnClearRx) {
      btnClearRx.addEventListener("click", () => {
        Store.clearScratchpad();
        showToast("Rx Checker cleared.");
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

  function renderApp() {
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
      }
    }
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in global.navigator)) return;
    global.navigator.serviceWorker.register("./sw.js").catch(() => {
      /* Ignore registration error on file:// or restricted previews */
    });
  }

  function setupEventDelegation() {
    global.document.addEventListener("click", (e) => {
      const target = e.target.closest("button, [data-route], [data-open-drug], [data-open-record], [data-flag]");
      if (!target) return;

      const drugId = target.getAttribute("data-open-drug");
      if (drugId) {
        e.stopPropagation();
        openDrugDrawer(drugId);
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
        showToast("Added to Rx Safety Checker.");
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

      const dClass = target.getAttribute("data-drug-class");
      if (dClass) {
        Store.state.uiFilters.drugClass = dClass;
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
          showToast("Added to Rx Safety Checker.");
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
          if (global.navigator.serviceWorker && global.navigator.serviceWorker.controller) {
            global.navigator.serviceWorker.controller.postMessage({ type: "REFRESH_DATA" });
          }
          showToast("Clinic OS library updated!");
        }
      });
    }

    global.document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && Store.state.activeDrawerDrugId) {
        closeDrugDrawer();
      } else if (e.key === "/" && global.document.activeElement.tagName !== "INPUT" && global.document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        if (searchEl) searchEl.focus();
      }
    });

    global.addEventListener("hashchange", renderApp);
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
