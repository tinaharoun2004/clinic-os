/* Clinic OS v2.0 Patient Safety Engine (9 Core Flags + DetectedIssue/Mitigation + DOSEDURH) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  const FLAG_META = {
    pediatric: { label: "Child / Pediatric", short: "Child", icon: "👶" },
    diabetes: { label: "Diabetes Mellitus (DM)", short: "DM", icon: "🩸" },
    hypertension: { label: "Hypertension (HTN)", short: "HTN", icon: "❤️" },
    asthma: { label: "Asthma / Bronchospasm", short: "Asthma", icon: "🫁" },
    renal_impairment: { label: "Renal Impairment / AKI", short: "Renal/AKI", icon: "🫘" },
    peptic_ulcer: { label: "Peptic Ulcer / GI Bleed", short: "PUD/Ulcer", icon: "🔥" },
    pregnancy: { label: "Pregnancy", short: "Pregnancy", icon: "🤰" },
    elderly: { label: "Elderly (>65y)", short: "Elderly", icon: "👴" },
    glaucoma_bph: { label: "Glaucoma / BPH / Myasthenia", short: "Glaucoma/BPH", icon: "👁️" }
  };

  const SEVERITY_RANK = { safe: 0, caution: 1, contraindicated: 2 };

  // Built-in maximum duration caps (days) for high-risk agents if not explicitly set on drug record
  const BUILTIN_MAX_DURATION_DAYS = {
    ketorolac: 5,
    diclofenac: 5
  };

  function getDrugClassKey(drug) {
    const tags = (drug && drug.tags ? drug.tags : []).map((t) => String(t).toLowerCase());
    const dClass = String((drug && drug.drug_class) || "").toLowerCase();
    if (tags.includes("nsaid") || dClass.includes("nsaid")) return "nsaid";
    if (tags.includes("corticosteroid") || dClass.includes("corticosteroid") || dClass.includes("steroid")) return "steroid";
    if (tags.includes("fluoroquinolone") || dClass.includes("fluoroquinolone")) return "fluoroquinolone";
    if (tags.includes("ppi") || dClass.includes("proton pump")) return "ppi";
    if (tags.includes("beta_blocker") || dClass.includes("beta blocker") || dClass.includes("beta-blocker")) return "beta_blocker";
    if (tags.includes("decongestant") || dClass.includes("decongestant")) return "decongestant";
    return "";
  }

  function inferFallbackFlag(drug, flagKey) {
    const cls = getDrugClassKey(drug);
    if (flagKey === "hypertension") {
      if (cls === "nsaid") {
        return {
          status: "caution",
          reason: "Systemic NSAIDs promote sodium/water retention, elevate blood pressure, and blunt ACEi/ARB/diuretic efficacy.",
          safe_alternatives: ["paracetamol"]
        };
      }
      if (cls === "decongestant") {
        return {
          status: "contraindicated",
          reason: "Sympathomimetic decongestants (e.g., pseudoephedrine) cause vasoconstriction and severe BP spikes."
        };
      }
      if (cls === "steroid" && !String(drug.id || "").includes("budesonide")) {
        return {
          status: "caution",
          reason: "Systemic corticosteroids cause fluid retention and elevate blood pressure; monitor BP closely."
        };
      }
    }
    if (flagKey === "diabetes") {
      if (cls === "nsaid") {
        return {
          status: "caution",
          reason: "Diabetic patients carry higher baseline nephropathy risk; avoid prolonged NSAIDs and check eGFR/creatinine.",
          safe_alternatives: ["paracetamol"]
        };
      }
      if (cls === "steroid" && !String(drug.id || "").includes("budesonide")) {
        return {
          status: "caution",
          reason: "Systemic corticosteroids induce significant hyperglycemia; monitor blood glucose and adjust DM regimen."
        };
      }
      if (cls === "fluoroquinolone") {
        return {
          status: "caution",
          reason: "Fluoroquinolones can trigger dysglycemia (both severe hypoglycemia and hyperglycemia) in diabetic patients."
        };
      }
    }
    return null;
  }

  function evaluateDrugSafety(drug, activeFlagsSet, drugsMap) {
    if (!drug) {
      return { worstStatus: "safe", alerts: [], safeAlternatives: [] };
    }

    const flags = Array.from(activeFlagsSet || []);
    if (!flags.length) {
      return { worstStatus: "safe", alerts: [], safeAlternatives: [] };
    }

    let worstStatus = "safe";
    const alerts = [];
    const altSet = new Set();

    flags.forEach((flagKey) => {
      let flagInfo = drug.safety_flags && drug.safety_flags[flagKey];
      if (!flagInfo) {
        flagInfo = inferFallbackFlag(drug, flagKey);
      }

      let status = flagInfo ? flagInfo.status : "safe";
      let reason = flagInfo ? flagInfo.reason || "" : "";

      if (flagKey === "pediatric" && drug.dosing && drug.dosing.pediatric && drug.dosing.pediatric.allowed === false) {
        status = "contraindicated";
        if (!reason) {
          reason = drug.dosing.pediatric.notes || "Contraindicated in pediatric patients.";
        }
      }

      if (SEVERITY_RANK[status] > SEVERITY_RANK[worstStatus]) {
        worstStatus = status;
      }

      if (status !== "safe") {
        const meta = FLAG_META[flagKey] || { label: flagKey, short: flagKey, icon: "⚠️" };
        alerts.push({
          flag: flagKey,
          label: meta.label,
          short: meta.short,
          icon: meta.icon,
          status: status,
          reason: reason
        });

        if (flagInfo && Array.isArray(flagInfo.safe_alternatives)) {
          flagInfo.safe_alternatives.forEach((altId) => {
            if (!drugsMap || drugsMap[altId]) {
              altSet.add(altId);
            }
          });
        }
      }
    });

    alerts.sort((a, b) => SEVERITY_RANK[b.status] - SEVERITY_RANK[a.status]);

    const safeAlternatives = Array.from(altSet).map((altId) => {
      const altDrug = drugsMap && drugsMap[altId];
      return {
        id: altId,
        name: altDrug ? altDrug.generic_name : altId,
        brand: altDrug && altDrug.egyptian_brands && altDrug.egyptian_brands[0]
          ? altDrug.egyptian_brands[0].name
          : ""
      };
    });

    return {
      worstStatus: worstStatus,
      alerts: alerts,
      safeAlternatives: safeAlternatives
    };
  }

  function hasFatalRouteWarning(drug) {
    if (!drug || !Array.isArray(drug.formulations)) return [];
    const warnings = [];
    drug.formulations.forEach((f) => {
      (f.forbidden_routes || []).forEach((forb) => {
        warnings.push({
          formLabel: f.label,
          route: forb.route,
          severity: forb.severity || "high",
          reason: forb.reason
        });
      });
    });
    return warnings;
  }

  function convertDurationToDays(val, unit) {
    const n = parseFloat(val);
    if (!Number.isFinite(n) || n <= 0) return null;
    const u = String(unit || "d").toLowerCase();
    if (u === "d" || u === "day" || u === "days") return n;
    if (u === "wk" || u === "week" || u === "weeks") return n * 7;
    if (u === "mo" || u === "month" || u === "months") return n * 30;
    if (u === "h" || u === "hr" || u === "hours") return n / 24;
    return n;
  }

  function auditPrescription(rxItems, drugsMap, activeFlagsSet, childWeightKg) {
    const items = Array.isArray(rxItems) ? rxItems : [];
    const byDrugId = {};
    const byClass = {};
    const safetyIssues = [];
    const issues = []; // care-inspired DetectedIssue + Mitigation list

    items.forEach((entry) => {
      const drug = drugsMap && drugsMap[entry.drug_id];
      if (!drug) return;

      if (!byDrugId[entry.drug_id]) byDrugId[entry.drug_id] = [];
      byDrugId[entry.drug_id].push(entry);

      const cls = getDrugClassKey(drug);
      if (cls) {
        if (!byClass[cls]) byClass[cls] = [];
        byClass[cls].push({ entry: entry, drug: drug });
      }

      // 1. Patient-flag contraindication / caution
      const safety = evaluateDrugSafety(drug, activeFlagsSet, drugsMap);
      if (safety.worstStatus !== "safe") {
        safetyIssues.push({ entry: entry, drug: drug, safety: safety });
        issues.push({
          code: safety.worstStatus === "contraindicated" ? "PATIENT_CONTRA" : "PATIENT_CAUTION",
          severity: safety.worstStatus === "contraindicated" ? "high" : "moderate",
          uid: entry.uid,
          drug_id: drug.id,
          title: (safety.worstStatus === "contraindicated" ? "Contraindicated: " : "Caution: ") + drug.generic_name,
          detail: safety.alerts.map((a) => a.icon + " " + a.short + ": " + a.reason).join(" | "),
          mitigation: safety.safeAlternatives.length
            ? "Switch to safer alternative: " + safety.safeAlternatives.map((x) => x.name).join(", ")
            : "Review risk-benefit or adjust regimen according to patient comorbidities.",
          safeAlternatives: safety.safeAlternatives
        });
      }

      // 2. DOSEDURH — Max therapy duration check (e.g., Ketorolac max 5 days)
      const durDays = convertDurationToDays(entry.duration_value, entry.duration_unit);
      const maxDays =
        (drug.dosing && drug.dosing.adult && Number(drug.dosing.adult.max_duration_days)) ||
        BUILTIN_MAX_DURATION_DAYS[drug.id] ||
        null;
      if (durDays !== null && maxDays && durDays > maxDays) {
        issues.push({
          code: "DOSEDURH",
          severity: "high",
          uid: entry.uid,
          drug_id: drug.id,
          title: "Duration Exceeded (DOSEDURH): " + drug.generic_name,
          detail: "Prescribed for " + durDays + " days, exceeding maximum safe limit of " + maxDays + " days.",
          mitigation: "Reduce duration to ≤ " + maxDays + " days or transition to a safer maintenance analgesic."
        });
      }

      // 3. Missing duration check on scheduled non-PRN, non-chronic orders (care rule)
      const hasSchedule = Boolean(entry.frequency) && !entry.as_needed && !entry.chronic;
      if (hasSchedule && !entry.duration_value) {
        issues.push({
          code: "DURMISSING",
          severity: "moderate",
          uid: entry.uid,
          drug_id: drug.id,
          title: "Missing Duration: " + drug.generic_name,
          detail: "Scheduled medication lacks a treatment duration.",
          mitigation: "Specify treatment duration (days/weeks), or mark as PRN or Chronic."
        });
      }

      // 4. Forbidden route check
      const selectedRoute = String(entry.route || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (selectedRoute) {
        const fatals = hasFatalRouteWarning(drug);
        fatals.forEach((f) => {
          const forbNorm = String(f.route || "").toLowerCase().replace(/[^a-z0-9]/g, "");
          if (forbNorm && (selectedRoute === forbNorm || selectedRoute.includes(forbNorm))) {
            issues.push({
              code: "FATAL_ROUTE",
              severity: "high",
              uid: entry.uid,
              drug_id: drug.id,
              title: "Forbidden Route (" + f.route + "): " + drug.generic_name,
              detail: f.reason,
              mitigation: "Immediately change route to an allowed route on the drug card."
            });
          }
        });
      }

      // 5. Pediatric weight dose ceiling check (when childWeightKg & mg dose are entered)
      if (
        Number.isFinite(Number(childWeightKg)) &&
        Number(childWeightKg) > 0 &&
        String(entry.dose_unit || "").toLowerCase() === "mg" &&
        Number(entry.dose_value) > 0
      ) {
        const peds = drug.dosing && drug.dosing.pediatric;
        if (peds && Number(peds.max_single_mg) > 0 && Number(entry.dose_value) > Number(peds.max_single_mg)) {
          issues.push({
            code: "DOSEHIGH",
            severity: "high",
            uid: entry.uid,
            drug_id: drug.id,
            title: "Single Dose Ceiling Exceeded (DOSEHIGH): " + drug.generic_name,
            detail: "Entered " + entry.dose_value + " mg exceeds pediatric max single dose (" + peds.max_single_mg + " mg).",
            mitigation: "Cap single dose at ≤ " + peds.max_single_mg + " mg and recalculate for " + childWeightKg + " kg."
          });
        }
      }
    });

    // 6. DUPTHPGEN — Duplicate generic active ingredient
    const duplicates = [];
    Object.keys(byDrugId).forEach((drugId) => {
      if (byDrugId[drugId].length > 1) {
        const drug = drugsMap[drugId];
        const brands = byDrugId[drugId].map((x) => x.brand || drug.generic_name);
        duplicates.push({
          drug_id: drugId,
          generic_name: drug ? drug.generic_name : drugId,
          count: byDrugId[drugId].length,
          brands: brands
        });
        issues.push({
          code: "DUPTHPGEN",
          severity: "high",
          drug_id: drugId,
          title: "Duplicate Active Ingredient (DUPTHPGEN): " + (drug ? drug.generic_name : drugId),
          detail: "Appears " + byDrugId[drugId].length + " times (" + brands.join(" + ") + ") — severe overdose risk.",
          mitigation: "Remove the duplicate brand so only one product provides " + (drug ? drug.generic_name : drugId) + "."
        });
      }
    });

    // 7. DUPTHPCLS — Duplicate therapeutic class (NSAIDs, PPIs, Beta-blockers)
    const classStacking = [];
    const CLASS_LABELS = {
      nsaid: {
        name: "Multiple NSAIDs",
        reason: "Combining two NSAIDs increases GI bleeding, AKI, BP elevation, and bronchospasm risk without added analgesic ceiling."
      },
      ppi: {
        name: "Multiple Proton Pump Inhibitors (PPIs)",
        reason: "Duplicate acid suppression adds cost and adverse effects without clinical benefit."
      },
      beta_blocker: {
        name: "Multiple Beta-Blockers",
        reason: "Risk of severe bradycardia, heart block, and hypotension."
      }
    };

    Object.keys(CLASS_LABELS).forEach((clsKey) => {
      const list = byClass[clsKey] || [];
      if (list.length > 1) {
        const uniqueIds = new Set(list.map((x) => x.drug.id));
        if (uniqueIds.size > 1) {
          const info = CLASS_LABELS[clsKey];
          const names = list.map((x) => x.drug.generic_name);
          classStacking.push({ className: info.name, reason: info.reason, drugs: names });
          issues.push({
            code: "DUPTHPCLS",
            severity: "high",
            title: "Therapeutic Class Duplication (DUPTHPCLS): " + info.name,
            detail: names.join(" + ") + " — " + info.reason,
            mitigation: "Keep a single agent from this class or replace one with a different mechanism (e.g., Paracetamol)."
          });
        }
      }
    });

    issues.sort((a, b) => (a.severity === "high" ? 0 : 1) - (b.severity === "high" ? 0 : 1));

    return {
      issues: issues,
      duplicates: duplicates,
      classStacking: classStacking,
      safetyIssues: safetyIssues,
      hasCritical: issues.some((x) => x.severity === "high")
    };
  }

  ClinicOS.Safety = {
    FLAG_META: FLAG_META,
    evaluateDrugSafety: evaluateDrugSafety,
    hasFatalRouteWarning: hasFatalRouteWarning,
    auditPrescription: auditPrescription
  };
})(window);
