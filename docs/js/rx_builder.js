/* Clinic OS v2.3 Encounter Prescription Builder, Live Drug Autocomplete & Clean Print/PDF Exporter */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Safety = ClinicOS.Safety;
  const Calculators = ClinicOS.Calculators;
  const Search = ClinicOS.Search;
  const MarketDB = ClinicOS.MarketDB;

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTimingSummary(item) {
    const parts = [];
    if (item.dose_value) {
      parts.push(item.dose_value + " " + (item.dose_unit || ""));
    }
    if (item.route) parts.push(item.route);
    if (item.frequency) {
      parts.push(item.frequency + "×/" + (item.period || 1) + (item.period_unit || "d"));
    }
    if (item.as_needed) {
      parts.push("PRN" + (item.as_needed_for ? " (" + item.as_needed_for + ")" : ""));
    } else if (item.chronic) {
      parts.push("Chronic / Ongoing");
    } else if (item.duration_value) {
      parts.push("× " + item.duration_value + " " + (item.duration_unit || "d"));
    }
    return parts.join(" • ") || "See instructions";
  }

  function applyDiseaseProtocol(diseaseId, bucketKey, state) {
    const dis = state.bundle && state.bundle.diseases && state.bundle.diseases[diseaseId];
    if (!dis) return { added: 0, skipped: 0 };

    const protocols = dis.protocols || {};
    const steps = protocols[bucketKey] || protocols.outpatient || protocols.er || [];
    const drugsMap = state.bundle.drugs || {};

    let added = 0;
    steps.forEach((step) => {
      if (!step || !step.drug_id || !drugsMap[step.drug_id]) return;
      const drug = drugsMap[step.drug_id];
      const di = step.dosage_instruction || {};
      const defaults = Store.getFormDefaults(drug);

      const extra = {
        form: step.preferred_formulation || defaults.form,
        route: di.route || defaults.route,
        dose_value: di.dose_value !== undefined ? di.dose_value : "",
        dose_unit: di.dose_unit || defaults.dose_unit,
        dose_type: di.dose_type || "ordered",
        frequency: di.frequency !== undefined ? di.frequency : "",
        period: di.period !== undefined ? di.period : 1,
        period_unit: di.period_unit || "d",
        duration_value: di.duration_value !== undefined ? di.duration_value : (step.calc_rule && step.calc_rule.duration_days ? step.calc_rule.duration_days : ""),
        duration_unit: di.duration_unit || "d",
        as_needed: Boolean(di.as_needed),
        as_needed_for: di.as_needed_for || "",
        chronic: Boolean(di.chronic),
        priority: step.priority || "routine",
        patient_instruction: di.patient_instruction || step.clinical_note || "",
        doctor_note: di.note || step.clinical_note || ""
      };

      if (state.childWeightKg && step.calc_rule && Calculators) {
        const calc = Calculators.calcProtocolStepDose(step, drug, state.childWeightKg);
        if (calc) {
          if (calc.singleDoseMl !== null) {
            extra.dose_value = calc.singleDoseMl;
            extra.dose_unit = "ml";
          } else if (calc.singleDoseMg !== null) {
            extra.dose_value = calc.singleDoseMg;
            extra.dose_unit = "mg";
          }
          extra.dose_type = "calculated";
          if (!di.patient_instruction) {
            const doseStr = calc.singleDoseMl !== null
              ? calc.singleDoseMl + " مل (" + calc.singleDoseMg + " مجم)"
              : calc.singleDoseMg + " مجم";
            extra.patient_instruction = doseStr +
              (calc.frequency ? " — " + calc.frequency : "") +
              (calc.durationDays ? " لمدة " + calc.durationDays + " أيام" : "");
          }
        }
      }

      const brand = step.preferred_brand ||
        (drug.egyptian_brands && drug.egyptian_brands[0] ? drug.egyptian_brands[0].name : drug.generic_name);
      if (Store.addToScratchpad(step.drug_id, brand, extra)) {
        added += 1;
      }
    });

    const labsList = (dis.investigations || []).map((inv) => inv.test).filter(Boolean);
    const followUp = Array.isArray(dis.prevention) && dis.prevention.length
      ? dis.prevention.slice(0, 3).join(" • ")
      : "";
    Store.setRxHeader({
      diagnosis: dis.title_en + (dis.title_ar ? " — " + dis.title_ar : ""),
      requestedLabs: labsList.join(", "),
      followUpNote: followUp || state.rxHeader.followUpNote
    });

    return { added: added, diseaseTitle: dis.title_en };
  }

  function buildPrintHtml(state) {
    const profile = state.clinicProfile || {};
    const hdr = state.rxHeader || {};
    const drugsMap = (state.bundle && state.bundle.drugs) || {};
    const items = state.rxScratchpad || [];
    const today = new Date().toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" });

    const allergiesText = String(hdr.allergies || "").trim();
    const activeFlags = Array.from(state.safetyFlags || []).map((f) => {
      const m = Safety.FLAG_META[f];
      return m ? m.short : f;
    });

    // Clean PDF Rule: Hide Allergies/NKDA banner completely when allergies field is blank (unless explicit safety alerts exist)
    let allergyBannerHtml = "";
    if (allergiesText && activeFlags.length > 0) {
      allergyBannerHtml =
        '<div class="rxp-allergy-banner">' +
        "⚠️ ALLERGIES: " + esc(allergiesText) +
        " | CLINICAL ALERTS: " + esc(activeFlags.join(", ")) +
        "</div>";
    } else if (allergiesText) {
      allergyBannerHtml =
        '<div class="rxp-allergy-banner">' +
        "⚠️ ALLERGIES (READ BEFORE DISPENSING): " + esc(allergiesText) +
        "</div>";
    } else if (activeFlags.length > 0) {
      allergyBannerHtml =
        '<div class="rxp-allergy-banner">' +
        "⚠️ CLINICAL ALERTS: " + esc(activeFlags.join(", ")) +
        "</div>";
    }

    const rowsHtml = items.length
      ? items.map((item, idx) => {
          const drug = drugsMap[item.drug_id];
          const gen = drug ? drug.generic_name : (item.generic_name || item.brand || "");
          const brand = item.brand || gen;
          const prioBadge = item.priority && item.priority !== "routine"
            ? " [" + String(item.priority).toUpperCase() + "]"
            : "";
          const subLine = (gen && gen.toLowerCase() !== brand.toLowerCase() ? gen : "") +
            (item.form ? ((gen && gen.toLowerCase() !== brand.toLowerCase()) ? " • " : "") + item.form : "");
          return (
            "<tr>" +
            "<td><strong>" + (idx + 1) + "</strong></td>" +
            "<td><strong>" + esc(brand) + "</strong>" + esc(prioBadge) +
            (subLine ? '<br><span style="color:#4b5563;font-size:8.5pt;">' + esc(subLine) + "</span>" : "") + "</td>" +
            "<td>" + esc(formatTimingSummary(item)) + "</td>" +
            '<td dir="rtl" style="text-align:right;font-weight:700;">' + esc(item.patient_instruction || "حسب إرشادات الطبيب") + "</td>" +
            "</tr>"
          );
        }).join("")
      : '<tr><td colspan="4" style="text-align:center;color:#6b7280;">No medications added.</td></tr>';

    return (
      '<div class="rxp-sheet">' +
      '<div class="rxp-header">' +
      "<div>" +
      "<h1>" + esc(profile.clinicName || "Clinic OS Prescription") + "</h1>" +
      (profile.doctorName ? "<p><strong>Dr. " + esc(profile.doctorName) + "</strong></p>" : "") +
      "<p>" + esc(profile.specialtyLine || "Outpatient Clinic & Emergency Reference") +
      (profile.phone ? " • Tel: " + esc(profile.phone) : "") + "</p>" +
      "</div>" +
      '<div style="text-align:right;">' +
      "<strong>Date:</strong> " + esc(today) + "<br>" +
      '<span style="font-size:8.5pt;color:#4b5563;">Encounter Prescription</span>' +
      "</div>" +
      "</div>" +

      '<div class="rxp-patient-grid">' +
      "<div><strong>Patient:</strong> " + esc(hdr.patientName || "________________") + "</div>" +
      "<div><strong>Age / Sex:</strong> " + esc(hdr.patientAge || "____") + (hdr.patientGender ? " / " + esc(hdr.patientGender) : "") + "</div>" +
      "<div><strong>Weight:</strong> " + (state.childWeightKg ? esc(state.childWeightKg) + " kg" : "____ kg") + "</div>" +
      '<div style="grid-column:1 / -1;"><strong>Diagnosis:</strong> ' + esc(hdr.diagnosis || "____________________________________") + "</div>" +
      "</div>" +

      allergyBannerHtml +

      '<div class="rxp-section-title">℞ Medications (الأدوية والتعليمات للمريض)</div>' +
      '<table class="rxp-table">' +
      '<thead><tr><th style="width:28px;">#</th><th>Medication / Generic</th><th>Dose / Schedule</th><th style="text-align:right;">تعليمات المريض</th></tr></thead>' +
      "<tbody>" + rowsHtml + "</tbody>" +
      "</table>" +

      (hdr.requestedLabs
        ? '<div class="rxp-section-title">🧪 Requested Investigations (التحاليل والأشعة المطلوبة)</div>' +
          '<p style="margin:4px 0 8px;font-size:9.5pt;">' + esc(hdr.requestedLabs) + "</p>"
        : "") +

      (hdr.followUpNote
        ? '<div class="rxp-section-title">📌 Follow-Up &amp; Advice (المتابعة والنصائح)</div>' +
          '<p dir="auto" style="margin:4px 0 8px;font-size:9.5pt;">' + esc(hdr.followUpNote) + "</p>"
        : "") +

      '<div class="rxp-footer">' +
      "<div><strong>Doctor Signature:</strong> ______________________</div>" +
      '<div dir="rtl">مرجع سريري شخصي — الجرعة والاعتماد النهائي وفق نشرة هيئة الدواء المصرية (EDA).</div>' +
      "</div>" +
      "</div>"
    );
  }

  function printPrescription(state) {
    const container = global.document.getElementById("rxPrintContainer");
    if (!container) return false;
    container.innerHTML = buildPrintHtml(state);
    global.print();
    return true;
  }

  // Direct print of the Unified Paper Rx Sheet from any verified disease page
  function printUnifiedRxSheet(diseaseId, state) {
    const container = global.document.getElementById("rxPrintContainer");
    const dis = state && state.bundle && state.bundle.diseases && state.bundle.diseases[diseaseId];
    const Renderers = ClinicOS.Renderers;
    if (!container || !dis || !Renderers || typeof Renderers.renderUnifiedRxSheetPrintHtml !== "function") {
      return false;
    }
    container.innerHTML = Renderers.renderUnifiedRxSheetPrintHtml(dis, state);
    global.print();
    return true;
  }

  // Live Autocomplete Suggestions for adding drugs inside Rx Builder (Verified first -> 27k EG Market -> Custom)
  function renderRxAddSuggestions(rawQuery, state) {
    const q = String(rawQuery || "").trim();
    const drugsMap = (state && state.bundle && state.bundle.drugs) || {};
    const normQ = Search ? Search.normalizeText(q) : q.toLowerCase();

    const verifiedList = Object.values(drugsMap);
    let verifiedHits = [];
    if (!normQ) {
      verifiedHits = verifiedList.slice(0, 8);
    } else {
      const toks = normQ.split(" ").filter(Boolean);
      verifiedHits = verifiedList.filter((d) => {
        const blob = Search
          ? Search.normalizeText(
              [d.generic_name, d.arabic_name, d.drug_class, (d.egyptian_brands || []).map((b) => b.name + " " + (b.arabic || "")).join(" ")].join(" ")
            )
          : String(d.generic_name || "").toLowerCase();
        for (let t = 0; t < toks.length; t++) {
          if (!blob.includes(toks[t])) return false;
        }
        return true;
      }).slice(0, 6);
    }

    const marketHits = normQ.length >= 2 && MarketDB && MarketDB.isReady()
      ? MarketDB.search(q, { limit: 8 })
      : [];

    let html = "";

    if (verifiedHits.length) {
      html += '<div class="suggest-group-hdr">' + (normQ ? "✅ VERIFIED CLINICAL CARDS (AUTO-FILLS DOSES)" : "✅ QUICK-ADD VERIFIED DRUGS") + "</div>";
      verifiedHits.forEach((d) => {
        const brand = d.egyptian_brands && d.egyptian_brands[0] ? d.egyptian_brands[0].name : "";
        html +=
          '<button type="button" class="suggest-item" data-rx-pick-drug="' + esc(d.id) + '">' +
          '<div class="suggest-main">' +
          '<div class="suggest-title-line"><span class="badge safe sm">✅ VERIFIED</span><strong class="suggest-title">' + esc(d.generic_name) + (brand ? " (" + esc(brand) + ")" : "") + "</strong></div>" +
          (d.arabic_name ? '<div class="suggest-ar" dir="rtl">' + esc(d.arabic_name) + "</div>" : "") +
          "</div>" +
          '<div class="suggest-meta">+ Add</div>' +
          "</button>";
      });
    }

    if (marketHits.length) {
      html += '<div class="suggest-group-hdr">🇪🇬 EGYPTIAN MARKET (27,617 PRODUCTS)</div>';
      marketHits.forEach((m) => {
        const hasCard = Boolean(m.linkedDrugId && drugsMap[m.linkedDrugId]);
        html +=
          '<button type="button" class="suggest-item" data-rx-pick-market="' + esc(m.id) + '">' +
          '<div class="suggest-main">' +
          '<div class="suggest-title-line"><span class="badge ' + (hasCard ? "safe" : "market") + ' sm">' + (hasCard ? "🇪🇬 + ✅" : "🇪🇬 EG") + '</span><strong class="suggest-title" dir="auto">' + esc(m.name) + "</strong></div>" +
          '<div class="suggest-sub">' + esc(m.active || "Egyptian Market") + (m.form ? " • " + esc(m.form) : "") + "</div>" +
          "</div>" +
          '<div class="suggest-meta">' + (m.price ? esc(m.price) + " EGP" : "+ Add") + "</div>" +
          "</button>";
      });
    }

    if (q) {
      html += '<button type="button" class="suggest-footer-btn" data-rx-pick-custom="' + esc(q) + '">✏️ أضف "' + esc(q) + '" كصنف يدوي للروشتة (+ Add Custom)</button>';
    } else if (!verifiedHits.length) {
      html += '<div class="suggest-empty">اكتب اسم الدواء أو المادة الفعالة (إنجليزي أو عربي)...</div>';
    }

    return html;
  }

  function hasAnyEncounterData(state) {
    if (state.rxScratchpad && state.rxScratchpad.length > 0) return true;
    const hdr = state.rxHeader || {};
    return Boolean(
      (hdr.patientName || "").trim() ||
      (hdr.patientAge || "").trim() ||
      (hdr.patientGender || "").trim() ||
      (hdr.allergies || "").trim() ||
      (hdr.diagnosis || "").trim() ||
      (hdr.requestedLabs || "").trim() ||
      (hdr.followUpNote || "").trim()
    );
  }

  function renderRxBuilderPanel(state) {
    const drugsMap = (state.bundle && state.bundle.drugs) || {};
    const items = state.rxScratchpad || [];
    const hdr = state.rxHeader || {};
    const profile = state.clinicProfile || {};
    const audit = Safety.auditPrescription(items, drugsMap, state.safetyFlags, state.childWeightKg);
    const canClear = hasAnyEncounterData(state);

    let html = '<div class="card" style="margin-bottom:16px;">';
    html += '<div class="rx-step-top" style="margin-bottom:10px;">';
    html += '<div><h3 style="margin:0;">🧾 Encounter Rx Builder &amp; Safety Auditor</h3>' +
      '<div class="muted" style="font-size:0.8rem;">Live search (Verified + 27k EG Market) • DUPLICATE / DOSEDURH / 9-Flag Safety Audit • Clean Print / PDF</div></div>';
    html += '<div class="badge-row">' +
      '<button type="button" class="btn-primary sm" id="btnPrintRx">🖨️ Print / Save PDF</button>' +
      (canClear ? '<button type="button" class="btn-outline sm" id="btnClearScratchpad" style="color:var(--danger);border-color:var(--danger);">🧹 Clear Rx</button>' : "") +
      "</div></div>";

    html += '<details style="margin-bottom:12px;"><summary class="muted" style="cursor:pointer;font-size:0.8rem;font-weight:700;">⚙️ Clinic Header Profile (محفوظة دائماً في الطباعة — لا تُمسح مع Clear Rx)</summary>';
    html += '<div class="form-grid" style="margin-top:8px;">' +
      '<div class="field"><label>Clinic Name</label><input type="text" data-clinic-field="clinicName" value="' + esc(profile.clinicName) + '"></div>' +
      '<div class="field"><label>Doctor Name</label><input type="text" data-clinic-field="doctorName" placeholder="e.g., Dr. Ahmed" value="' + esc(profile.doctorName) + '"></div>' +
      '<div class="field"><label>Specialty / Subtitle</label><input type="text" data-clinic-field="specialtyLine" value="' + esc(profile.specialtyLine) + '"></div>' +
      '<div class="field"><label>Phone</label><input type="text" data-clinic-field="phone" placeholder="01xxxxxxxxx" value="' + esc(profile.phone) + '"></div>' +
      "</div></details>";

    html += '<div class="form-grid">' +
      '<div class="field"><label>Patient Name</label><input type="text" dir="auto" data-rx-header="patientName" placeholder="اسم المريض (اختياري)" value="' + esc(hdr.patientName) + '"></div>' +
      '<div class="field"><label>Age</label><input type="text" data-rx-header="patientAge" placeholder="e.g., 10y / 62y" value="' + esc(hdr.patientAge) + '"></div>' +
      '<div class="field"><label>Diagnosis</label><input type="text" dir="auto" data-rx-header="diagnosis" placeholder="التشخيص" value="' + esc(hdr.diagnosis) + '"></div>' +
      '<div class="field"><label style="color:var(--danger);">⚠️ Allergies (Optional — Hidden if Empty)</label><input type="text" dir="auto" data-rx-header="allergies" placeholder="اتركها فارغة لإخفاء البرواز في الـ PDF..." value="' + esc(hdr.allergies) + '"></div>' +
      "</div>";

    // LIVE AUTOCOMPLETE ADD-DRUG BOX (Replaces static dropdown — supports Verified + 27k EG Market + Custom!)
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">' +
      '<div class="rx-add-search-wrap" id="rxAddSearchWrap">' +
      '<input type="search" id="rxDrugSearchInput" class="search-input" dir="auto" autocomplete="off" autocorrect="off" spellcheck="false" style="padding:9px 12px;" placeholder="🔍 ابحث لإضافة دواء للروشتة (موثّق بجرعته أو من الـ 27 ألف دواء مصري) — يمكنك إضافة عدة أدوية متتالية...">' +
      '<div id="rxAddSuggestMenu" class="rx-add-suggest-menu hidden" role="listbox"></div>' +
      "</div>" +
      '<button type="button" class="btn-outline sm" id="btnAddCustomRx">✏️ + Custom</button>' +
      "</div>";

    if (items.length) {
      if (audit.issues.length === 0) {
        html += '<div class="alert-box" style="background:var(--safe-soft);border-color:var(--safe);margin-bottom:12px;">' +
          "<strong>✅ Prescription Safety Audit Clear:</strong> No duplicate active ingredients, no class stacking, no duration breaches, and no active patient-flag conflicts.</div>";
      } else {
        audit.issues.forEach((iss) => {
          const boxCls = iss.severity === "high" ? "danger" : "warn";
          const icon = iss.severity === "high" ? "🚨" : "⚠️";
          html += '<div class="alert-box ' + boxCls + '" style="margin-bottom:8px;">' +
            "<h4>" + icon + " " + esc(iss.title) + "</h4>" +
            '<div style="font-size:0.84rem;margin-bottom:4px;">' + esc(iss.detail) + "</div>" +
            '<div style="font-size:0.8rem;opacity:0.95;"><strong>Mitigation:</strong> ' + esc(iss.mitigation) + "</div>";
          if (iss.uid && Array.isArray(iss.safeAlternatives) && iss.safeAlternatives.length) {
            html += '<div class="badge-row" style="margin-top:6px;">' +
              iss.safeAlternatives.map((alt) =>
                '<button type="button" class="btn-primary sm" data-swap-rx="' + esc(iss.uid) + '" data-swap-to="' + esc(alt.id) + '">🔄 Swap to ' + esc(alt.name) + (alt.brand ? " (" + esc(alt.brand) + ")" : "") + "</button>"
              ).join("") +
              "</div>";
          }
          html += "</div>";
        });
      }
    }

    if (!items.length) {
      html += '<p class="muted" style="font-size:0.86rem;">No medications in the Rx Builder yet. Search &amp; add drugs above, click <strong>+ Rx</strong> on any drug card, or click <strong>📋 Apply Protocol to Rx</strong> inside any disease page.</p>';
    } else {
      const issueUids = new Set(audit.issues.filter((i) => i.uid).map((i) => i.uid));
      items.forEach((item, idx) => {
        const drug = drugsMap[item.drug_id];
        const gen = drug ? drug.generic_name : (item.generic_name || item.brand || item.drug_id);
        const hasIss = issueUids.has(item.uid);

        let titlePillHtml = "";
        if (drug) {
          titlePillHtml = '<button type="button" class="drug-link-pill" data-open-drug="' + esc(item.drug_id) + '">💊 ' + esc(item.brand || gen) + "</button>" +
            '<span class="muted" style="font-size:0.8rem;">' + esc(gen) + "</span>";
        } else if (item.is_market && item.market_id) {
          titlePillHtml = '<button type="button" class="active-link-pill market" data-open-market-drug="' + esc(item.market_id) + '">🇪🇬 ' + esc(item.brand || gen) + " ↗</button>" +
            '<span class="badge market">Manual Dose</span>' +
            (item.generic_name ? '<span class="muted" style="font-size:0.78rem;">' + esc(item.generic_name) + "</span>" : "");
        } else {
          titlePillHtml = '<span class="badge">✏️ CUSTOM</span><strong>' + esc(item.brand || gen) + "</strong>";
        }

        html += '<div class="rx-line-card' + (hasIss ? " has-issue" : "") + '">';
        html += '<div class="rx-step-top" style="margin-bottom:8px;">' +
          '<div class="badge-row">' +
          '<span class="badge drug">#' + (idx + 1) + "</span>" +
          titlePillHtml +
          "</div>" +
          '<div class="badge-row">' +
          '<button type="button" class="btn-outline sm" data-move-rx="' + esc(item.uid) + '" data-move-dir="up"' + (idx === 0 ? " disabled" : "") + ">↑</button>" +
          '<button type="button" class="btn-outline sm" data-move-rx="' + esc(item.uid) + '" data-move-dir="down"' + (idx === items.length - 1 ? " disabled" : "") + ">↓</button>" +
          '<button type="button" class="btn-outline sm" data-remove-rx="' + esc(item.uid) + '" style="color:var(--danger);border-color:var(--danger);">✕</button>' +
          "</div></div>";

        const prioOptions = ["routine", "urgent", "asap", "stat"].map((p) =>
          '<option value="' + p + '"' + (item.priority === p ? " selected" : "") + ">" + p.toUpperCase() + "</option>"
        ).join("");

        html += '<div class="form-grid" style="margin-bottom:8px;">' +
          '<div class="field"><label>Brand / Product</label><input type="text" data-rx-uid="' + esc(item.uid) + '" data-rx-field="brand" value="' + esc(item.brand) + '"></div>' +
          '<div class="field"><label>Dose</label><input type="text" data-rx-uid="' + esc(item.uid) + '" data-rx-field="dose_value" placeholder="e.g., 500 or 7.5" value="' + esc(item.dose_value) + '"></div>' +
          '<div class="field"><label>Unit</label><input type="text" data-rx-uid="' + esc(item.uid) + '" data-rx-field="dose_unit" value="' + esc(item.dose_unit) + '"></div>' +
          '<div class="field"><label>Route</label><input type="text" data-rx-uid="' + esc(item.uid) + '" data-rx-field="route" value="' + esc(item.route) + '"></div>' +
          '<div class="field"><label>Times / Day</label><input type="number" min="1" max="12" data-rx-uid="' + esc(item.uid) + '" data-rx-field="frequency" placeholder="e.g., 2" value="' + esc(item.frequency) + '"></div>' +
          '<div class="field"><label>Duration (Days)</label><input type="number" min="1" max="365" data-rx-uid="' + esc(item.uid) + '" data-rx-field="duration_value" placeholder="e.g., 5" value="' + esc(item.duration_value) + '"></div>' +
          '<div class="field"><label>Priority</label><select data-rx-uid="' + esc(item.uid) + '" data-rx-field="priority">' + prioOptions + "</select></div>" +
          '<div class="field"><label>PRN / Chronic</label><div class="badge-row" style="margin-top:6px;">' +
          '<label style="display:inline-flex;align-items:center;gap:4px;font-size:0.78rem;cursor:pointer;"><input type="checkbox" style="width:auto;" data-rx-uid="' + esc(item.uid) + '" data-rx-check="as_needed"' + (item.as_needed ? " checked" : "") + '> PRN</label>' +
          '<label style="display:inline-flex;align-items:center;gap:4px;font-size:0.78rem;cursor:pointer;"><input type="checkbox" style="width:auto;" data-rx-uid="' + esc(item.uid) + '" data-rx-check="chronic"' + (item.chronic ? " checked" : "") + '> Chronic</label>' +
          "</div></div>" +
          "</div>";

        if (item.as_needed) {
          html += '<div class="field" style="margin-bottom:8px;"><label>PRN Reason (عند اللزوم لـ)</label>' +
            '<input type="text" dir="auto" data-rx-uid="' + esc(item.uid) + '" data-rx-field="as_needed_for" placeholder="e.g., عند ارتفاع الحرارة فوق 38.5°" value="' + esc(item.as_needed_for) + '"></div>';
        }

        html += '<div class="grid-2">' +
          '<div class="field"><label style="color:var(--safe);">🗣️ Patient Instruction (بالعربي — يُطبع للمريض)</label>' +
          '<input type="text" dir="rtl" data-rx-uid="' + esc(item.uid) + '" data-rx-field="patient_instruction" placeholder="مثال: 7.5 سم مرة يومياً على معدة فارغة لمدة 3 أيام" value="' + esc(item.patient_instruction) + '"></div>' +
          '<div class="field"><label>🔒 Doctor Internal Note (لا يُطبع)</label>' +
          '<input type="text" dir="auto" data-rx-uid="' + esc(item.uid) + '" data-rx-field="doctor_note" placeholder="ملاحظة متابعة داخلية للطبيب فقط" value="' + esc(item.doctor_note) + '"></div>' +
          "</div>";

        html += "</div>";
      });
    }

    html += '<div class="grid-2" style="margin-top:10px;">' +
      '<div class="field"><label>🧪 Requested Investigations (Optional — Printed)</label><input type="text" dir="auto" data-rx-header="requestedLabs" placeholder="CBC, CRP, Creatinine, HbA1c..." value="' + esc(hdr.requestedLabs) + '"></div>' +
      '<div class="field"><label>📌 Follow-up / Red Flags Advice (Printed)</label><input type="text" dir="auto" data-rx-header="followUpNote" placeholder="إعادة التقييم بعد 48 ساعة..." value="' + esc(hdr.followUpNote) + '"></div>' +
      "</div>";

    html += "</div>";
    return html;
  }

  ClinicOS.RxBuilder = {
    applyDiseaseProtocol: applyDiseaseProtocol,
    formatTimingSummary: formatTimingSummary,
    buildPrintHtml: buildPrintHtml,
    printPrescription: printPrescription,
    printUnifiedRxSheet: printUnifiedRxSheet,
    renderRxAddSuggestions: renderRxAddSuggestions,
    renderRxBuilderPanel: renderRxBuilderPanel
  };
})(window);
