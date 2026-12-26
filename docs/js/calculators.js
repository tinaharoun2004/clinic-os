/* Clinic OS Zero-Token Clinical Calculators (Pediatric mg/kg -> ml & ER Injections) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  function roundSmart(val, decimals) {
    const d = decimals === undefined ? 1 : decimals;
    const factor = Math.pow(10, d);
    return Math.round((val + Number.EPSILON) * factor) / factor;
  }

  function getMgPerMl(formulation) {
    if (!formulation) return null;
    if (Number.isFinite(Number(formulation.mg_per_ml)) && Number(formulation.mg_per_ml) > 0) {
      return Number(formulation.mg_per_ml);
    }
    const strength = Number(formulation.strength_mg);
    const vol = Number(formulation.volume_ml);
    if (Number.isFinite(strength) && strength > 0 && Number.isFinite(vol) && vol > 0) {
      return strength / vol;
    }
    return null;
  }

  function calcPediatricDose(params) {
    const weightKg = Number(params.weightKg);
    const mgPerKg = Number(params.mgPerKg);
    const isPerDay = Boolean(params.isPerDay);
    const dividedDoses = Math.max(1, Number(params.dividedDoses) || 1);
    const mgPerMl = Number(params.mgPerMl) || null;
    const maxSingleMg = Number(params.maxSingleMg) || null;
    const maxDailyMg = Number(params.maxDailyMg) || null;

    if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(mgPerKg) || mgPerKg <= 0) {
      return null;
    }

    let totalDailyMg = isPerDay ? weightKg * mgPerKg : weightKg * mgPerKg * dividedDoses;
    let singleDoseMg = isPerDay ? totalDailyMg / dividedDoses : weightKg * mgPerKg;

    const warnings = [];
    let cappedSingle = false;
    let cappedDaily = false;

    if (maxSingleMg && singleDoseMg > maxSingleMg) {
      warnings.push(
        "Calculated single dose (" + roundSmart(singleDoseMg, 1) + " mg) exceeds max single dose (" + maxSingleMg + " mg) — capped at " + maxSingleMg + " mg."
      );
      singleDoseMg = maxSingleMg;
      totalDailyMg = singleDoseMg * dividedDoses;
      cappedSingle = true;
    }

    if (maxDailyMg && totalDailyMg > maxDailyMg) {
      warnings.push(
        "Calculated daily total (" + roundSmart(totalDailyMg, 1) + " mg/day) exceeds max daily limit (" + maxDailyMg + " mg/day)."
      );
      cappedDaily = true;
    }

    const singleDoseMl = mgPerMl && mgPerMl > 0 ? singleDoseMg / mgPerMl : null;

    return {
      weightKg: weightKg,
      mgPerKg: mgPerKg,
      dividedDoses: dividedDoses,
      singleDoseMg: roundSmart(singleDoseMg, 1),
      totalDailyMg: roundSmart(totalDailyMg, 1),
      singleDoseMl: singleDoseMl !== null ? roundSmart(singleDoseMl, 1) : null,
      mgPerMl: mgPerMl ? roundSmart(mgPerMl, 2) : null,
      cappedSingle: cappedSingle,
      cappedDaily: cappedDaily,
      warnings: warnings
    };
  }

  function calcInjection(params) {
    const mode = params.mode === "ml_to_mg" ? "ml_to_mg" : "mg_to_ml";
    const strengthMg = Number(params.strengthMg);
    const volumeMl = Number(params.volumeMl);
    const inputVal = Number(params.inputVal);

    if (
      !Number.isFinite(strengthMg) || strengthMg <= 0 ||
      !Number.isFinite(volumeMl) || volumeMl <= 0 ||
      !Number.isFinite(inputVal) || inputVal <= 0
    ) {
      return null;
    }

    const mgPerMl = strengthMg / volumeMl;
    const resultMl = mode === "mg_to_ml" ? inputVal / mgPerMl : inputVal;
    const resultMg = mode === "mg_to_ml" ? inputVal : inputVal * mgPerMl;
    const ampoulesNeeded = resultMl / volumeMl;

    return {
      mode: mode,
      mgPerMl: roundSmart(mgPerMl, 2),
      doseMg: roundSmart(resultMg, 1),
      drawMl: roundSmart(resultMl, 2),
      ampoulesNeeded: roundSmart(ampoulesNeeded, 2)
    };
  }

  function calcProtocolStepDose(step, drug, weightKg) {
    if (!step || !step.calc_rule || !Number.isFinite(Number(weightKg)) || Number(weightKg) <= 0) {
      return null;
    }

    const rule = step.calc_rule;
    const isPerDay = Boolean(rule.mg_per_kg_day && !rule.mg_per_kg_dose);
    const mgPerKg = Number(rule.mg_per_kg_dose || rule.mg_per_kg_day);
    if (!Number.isFinite(mgPerKg) || mgPerKg <= 0) return null;

    let selectedForm = null;
    if (drug && Array.isArray(drug.formulations)) {
      if (step.preferred_formulation) {
        const target = String(step.preferred_formulation).toLowerCase().replace(/\s+/g, "");
        selectedForm = drug.formulations.find((f) =>
          String(f.label || "").toLowerCase().replace(/\s+/g, "").includes(target)
        );
      }
      if (!selectedForm) {
        selectedForm = drug.formulations.find((f) => getMgPerMl(f) !== null);
      }
    }

    const mgPerMl = selectedForm ? getMgPerMl(selectedForm) : null;
    const peds = drug && drug.dosing && drug.dosing.pediatric ? drug.dosing.pediatric : {};

    const calc = calcPediatricDose({
      weightKg: weightKg,
      mgPerKg: mgPerKg,
      isPerDay: isPerDay,
      dividedDoses: rule.divided_doses || peds.divided_doses || 1,
      mgPerMl: mgPerMl,
      maxSingleMg: rule.max_single_mg || peds.max_single_mg || null,
      maxDailyMg: rule.max_daily_mg || peds.max_daily_mg || null
    });

    if (!calc) return null;
    calc.formulationLabel = selectedForm ? selectedForm.label : null;
    calc.frequency = rule.frequency || "";
    calc.durationDays = rule.duration_days || null;
    return calc;
  }

  ClinicOS.Calculators = {
    roundSmart: roundSmart,
    getMgPerMl: getMgPerMl,
    calcPediatricDose: calcPediatricDose,
    calcInjection: calcInjection,
    calcProtocolStepDose: calcProtocolStepDose
  };
})(window);
