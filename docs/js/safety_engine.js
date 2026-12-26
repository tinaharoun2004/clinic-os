/* Clinic OS Patient Safety Engine & Active Ingredient Duplicate Detector */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  const FLAG_META = {
    pediatric: { label: "Child / Pediatric", short: "Child", icon: "👶" },
    asthma: { label: "Asthma / Bronchospasm", short: "Asthma", icon: "🫁" },
    renal_impairment: { label: "Renal Impairment / AKI", short: "Renal/AKI", icon: "🫘" },
    peptic_ulcer: { label: "Peptic Ulcer / GI Bleed", short: "PUD/Ulcer", icon: "🔥" },
    pregnancy: { label: "Pregnancy", short: "Pregnancy", icon: "🤰" },
    elderly: { label: "Elderly (>65y)", short: "Elderly", icon: "👴" },
    glaucoma_bph: { label: "Glaucoma / BPH / Myasthenia", short: "Glaucoma/BPH", icon: "👁️" }
  };

  const SEVERITY_RANK = { safe: 0, caution: 1, contraindicated: 2 };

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
      const flagInfo = drug.safety_flags && drug.safety_flags[flagKey];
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

  function auditPrescription(rxItems, drugsMap, activeFlagsSet) {
    const items = Array.isArray(rxItems) ? rxItems : [];
    const byDrugId = {};
    const nsaidItems = [];
    const safetyIssues = [];

    items.forEach((entry) => {
      const drug = drugsMap && drugsMap[entry.drug_id];
      if (!drug) return;

      if (!byDrugId[entry.drug_id]) {
        byDrugId[entry.drug_id] = [];
      }
      byDrugId[entry.drug_id].push(entry);

      const tags = (drug.tags || []).map((t) => String(t).toLowerCase());
      const dClass = String(drug.drug_class || "").toLowerCase();
      if (tags.includes("nsaid") || dClass.includes("nsaid")) {
        nsaidItems.push({ entry: entry, drug: drug });
      }

      const safety = evaluateDrugSafety(drug, activeFlagsSet, drugsMap);
      if (safety.worstStatus !== "safe") {
        safetyIssues.push({
          entry: entry,
          drug: drug,
          safety: safety
        });
      }
    });

    const duplicates = [];
    Object.keys(byDrugId).forEach((drugId) => {
      if (byDrugId[drugId].length > 1) {
        const drug = drugsMap[drugId];
        duplicates.push({
          drug_id: drugId,
          generic_name: drug ? drug.generic_name : drugId,
          count: byDrugId[drugId].length,
          brands: byDrugId[drugId].map((x) => x.brand)
        });
      }
    });

    const classStacking = [];
    if (nsaidItems.length > 1) {
      const uniqueNsaids = new Set(nsaidItems.map((x) => x.drug.id));
      if (uniqueNsaids.size > 1) {
        classStacking.push({
          className: "Multiple NSAIDs",
          reason: "Combining two different NSAIDs increases GI bleeding, renal injury (AKI), and bronchospasm risk without added analgesic ceiling.",
          drugs: nsaidItems.map((x) => x.drug.generic_name)
        });
      }
    }

    return {
      duplicates: duplicates,
      classStacking: classStacking,
      safetyIssues: safetyIssues,
      hasCritical:
        duplicates.length > 0 ||
        classStacking.length > 0 ||
        safetyIssues.some((x) => x.safety.worstStatus === "contraindicated")
    };
  }

  ClinicOS.Safety = {
    FLAG_META: FLAG_META,
    evaluateDrugSafety: evaluateDrugSafety,
    hasFatalRouteWarning: hasFatalRouteWarning,
    auditPrescription: auditPrescription
  };
})(window);
