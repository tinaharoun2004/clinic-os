/* Clinic OS v2.0 Zero-Token Clinical Calculators (Bahmni Rules, ER Injections & Safe BMI) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});

  function roundSmart(val, decimals) {
    const d = decimals === undefined ? 2 : decimals;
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
    const rule = params.rule || "mg/kg";
    const weightKg = Number(params.weightKg);
    const doseRate = Number(params.doseRate !== undefined ? params.doseRate : params.mgPerKg);
    const isPerDay = Boolean(params.isPerDay);
    const dividedDoses = Math.max(1, Number(params.dividedDoses) || 1);
    const mgPerMl = Number(params.mgPerMl) || null;
    const maxSingleMg = Number(params.maxSingleMg) || null;
    const maxDailyMg = Number(params.maxDailyMg) || null;

    if (!Number.isFinite(doseRate) || doseRate <= 0) {
      return null;
    }
    if ((rule === "mg/kg" || rule === "mcg/kg" || rule === "ml/kg") && (!Number.isFinite(weightKg) || weightKg <= 0)) {
      return null;
    }

    const warnings = [];
    let cappedSingle = false;
    let cappedDaily = false;

    // Direct ml/kg mode (e.g., IV fluid bolus 20 ml/kg or liquid suspension rule)
    if (rule === "ml/kg") {
      const totalMl = isPerDay ? weightKg * doseRate : weightKg * doseRate * dividedDoses;
      const singleMl = isPerDay ? totalMl / dividedDoses : weightKg * doseRate;
      const singleMg = mgPerMl ? singleMl * mgPerMl : null;
      return {
        rule: rule,
        weightKg: weightKg,
        doseRate: doseRate,
        mgPerKg: doseRate,
        doseUnit: "ml",
        dividedDoses: dividedDoses,
        singleDoseValue: roundSmart(singleMl, 2),
        singleDoseMg: singleMg !== null ? roundSmart(singleMg, 2) : null,
        totalDailyMg: singleMg !== null ? roundSmart(singleMg * dividedDoses, 2) : null,
        singleDoseMl: roundSmart(singleMl, 2),
        mgPerMl: mgPerMl ? roundSmart(mgPerMl, 2) : null,
        cappedSingle: false,
        cappedDaily: false,
        warnings: warnings
      };
    }

    // Fixed / Block dose mode (Bahmni fixed/block band)
    if (rule === "fixed" || rule === "block") {
      const unit = params.doseUnit || "mg";
      const singleMg = unit === "mcg" ? doseRate / 1000 : unit === "mg" ? doseRate : null;
      const singleMl = unit === "ml" ? doseRate : (singleMg !== null && mgPerMl ? singleMg / mgPerMl : null);
      return {
        rule: rule,
        weightKg: Number.isFinite(weightKg) ? weightKg : null,
        doseRate: doseRate,
        mgPerKg: doseRate,
        doseUnit: unit,
        dividedDoses: dividedDoses,
        singleDoseValue: roundSmart(doseRate, 2),
        singleDoseMg: singleMg !== null ? roundSmart(singleMg, 2) : null,
        totalDailyMg: singleMg !== null ? roundSmart(singleMg * dividedDoses, 2) : null,
        singleDoseMl: singleMl !== null ? roundSmart(singleMl, 2) : null,
        mgPerMl: mgPerMl ? roundSmart(mgPerMl, 2) : null,
        cappedSingle: false,
        cappedDaily: false,
        warnings: warnings
      };
    }

    // Weight-based mg/kg or mcg/kg
    const isMcg = rule === "mcg/kg";
    let totalDailyRaw = isPerDay ? weightKg * doseRate : weightKg * doseRate * dividedDoses;
    let singleRaw = isPerDay ? totalDailyRaw / dividedDoses : weightKg * doseRate;

    let singleDoseMg = isMcg ? singleRaw / 1000 : singleRaw;
    let totalDailyMg = isMcg ? totalDailyRaw / 1000 : totalDailyRaw;

    if (maxSingleMg && singleDoseMg > maxSingleMg) {
      warnings.push(
        "Calculated single dose (" + roundSmart(singleDoseMg, 2) + " mg) exceeds max single dose (" + maxSingleMg + " mg) — capped at " + maxSingleMg + " mg."
      );
      singleDoseMg = maxSingleMg;
      singleRaw = isMcg ? maxSingleMg * 1000 : maxSingleMg;
      totalDailyMg = singleDoseMg * dividedDoses;
      cappedSingle = true;
    }

    if (maxDailyMg && totalDailyMg > maxDailyMg) {
      warnings.push(
        "Calculated daily total (" + roundSmart(totalDailyMg, 2) + " mg/day) exceeds max daily limit (" + maxDailyMg + " mg/day)."
      );
      cappedDaily = true;
    }

    const singleDoseMl = mgPerMl && mgPerMl > 0 ? singleDoseMg / mgPerMl : null;

    return {
      rule: rule,
      weightKg: weightKg,
      doseRate: doseRate,
      mgPerKg: doseRate,
      doseUnit: isMcg ? "mcg" : "mg",
      dividedDoses: dividedDoses,
      singleDoseValue: roundSmart(singleRaw, 2),
      singleDoseMg: roundSmart(singleDoseMg, 2),
      totalDailyMg: roundSmart(totalDailyMg, 2),
      singleDoseMl: singleDoseMl !== null ? roundSmart(singleDoseMl, 2) : null,
      mgPerMl: mgPerMl ? roundSmart(mgPerMl, 2) : null,
      cappedSingle: cappedSingle,
      cappedDaily: cappedDaily,
      warnings: warnings
    };
  }

  function resolveWeightAgeBand(bands, weightKg, ageMonths) {
    if (!Array.isArray(bands) || !bands.length) return null;
    const w = Number(weightKg);
    const a = Number(ageMonths);

    for (let i = 0; i < bands.length; i++) {
      const b = bands[i];
      const wOk = !Number.isFinite(w) || w <= 0
        ? (b.min_weight_kg === undefined && b.max_weight_kg === undefined)
        : ((b.min_weight_kg === undefined || w >= Number(b.min_weight_kg)) &&
           (b.max_weight_kg === undefined || w <= Number(b.max_weight_kg)));
      const aOk = !Number.isFinite(a) || a < 0
        ? true
        : ((b.min_age_months === undefined || a >= Number(b.min_age_months)) &&
           (b.max_age_months === undefined || a <= Number(b.max_age_months)));
      if (wOk && aOk) {
        return b;
      }
    }
    return null;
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
      doseMg: roundSmart(resultMg, 2),
      drawMl: roundSmart(resultMl, 2),
      ampoulesNeeded: roundSmart(ampoulesNeeded, 2)
    };
  }

  function calcBMI(weightKg, heightCm) {
    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return null;
    }

    const warnings = [];
    // Physiological sanity guards (Bahmni pattern) to catch entry mistakes (e.g., meters vs cm)
    if (w < 2 || w > 350) {
      warnings.push("Weight (" + w + " kg) is outside normal human clinical range (2–350 kg). Verify input.");
    }
    if (h < 40 || h > 250) {
      warnings.push("Height (" + h + " cm) is outside expected range (40–250 cm). Did you enter meters instead of cm?");
    }
    if (warnings.length) {
      return { valid: false, warnings: warnings };
    }

    const heightM = h / 100;
    const bmi = roundSmart(w / (heightM * heightM), 1);
    let category = "Normal weight";
    let categoryAr = "وزن طبيعي";
    let severity = "safe";

    if (bmi < 18.5) {
      category = "Underweight";
      categoryAr = "نقص في الوزن";
      severity = "warn";
    } else if (bmi < 25) {
      category = "Normal weight";
      categoryAr = "وزن طبيعي";
      severity = "safe";
    } else if (bmi < 30) {
      category = "Overweight";
      categoryAr = "زيادة في الوزن";
      severity = "warn";
    } else if (bmi < 35) {
      category = "Obesity Class I";
      categoryAr = "سمنة درجة أولى";
      severity = "danger";
    } else if (bmi < 40) {
      category = "Obesity Class II";
      categoryAr = "سمنة درجة ثانية";
      severity = "danger";
    } else {
      category = "Obesity Class III (Severe)";
      categoryAr = "سمنة مفرطة (درجة ثالثة)";
      severity = "danger";
    }

    return {
      valid: true,
      weightKg: w,
      heightCm: h,
      bmi: bmi,
      category: category,
      categoryAr: categoryAr,
      severity: severity,
      warnings: warnings
    };
  }

  function calcProtocolStepDose(step, drug, weightKg, ageMonths) {
    if (!step || !step.calc_rule || !Number.isFinite(Number(weightKg)) || Number(weightKg) <= 0) {
      return null;
    }

    const ruleObj = step.calc_rule;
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

    // Check Bahmni weight/age bands first if defined on step or drug
    const bands = ruleObj.weight_bands || peds.weight_age_bands;
    const matchedBand = resolveWeightAgeBand(bands, weightKg, ageMonths);
    if (matchedBand) {
      const bandCalc = calcPediatricDose({
        rule: matchedBand.rule || "mg/kg",
        weightKg: weightKg,
        doseRate: matchedBand.dose_value,
        doseUnit: matchedBand.dose_unit || "mg",
        isPerDay: Boolean(matchedBand.is_per_day),
        dividedDoses: matchedBand.divided_doses || ruleObj.divided_doses || 1,
        mgPerMl: mgPerMl,
        maxSingleMg: ruleObj.max_single_mg || peds.max_single_mg || null,
        maxDailyMg: ruleObj.max_daily_mg || peds.max_daily_mg || null
      });
      if (bandCalc) {
        bandCalc.formulationLabel = selectedForm ? selectedForm.label : null;
        bandCalc.frequency = matchedBand.frequency || ruleObj.frequency || "";
        bandCalc.durationDays = ruleObj.duration_days || null;
        bandCalc.bandNote = matchedBand.note || "";
        return bandCalc;
      }
    }

    const ruleType = ruleObj.rule || (ruleObj.mcg_per_kg_dose ? "mcg/kg" : ruleObj.ml_per_kg_dose ? "ml/kg" : "mg/kg");
    const isPerDay = Boolean(ruleObj.mg_per_kg_day && !ruleObj.mg_per_kg_dose);
    const rate = Number(
      ruleObj.mg_per_kg_dose ||
      ruleObj.mg_per_kg_day ||
      ruleObj.mcg_per_kg_dose ||
      ruleObj.ml_per_kg_dose ||
      ruleObj.dose_value
    );
    if (!Number.isFinite(rate) || rate <= 0) return null;

    const calc = calcPediatricDose({
      rule: ruleType,
      weightKg: weightKg,
      doseRate: rate,
      doseUnit: ruleObj.dose_unit || (ruleType === "mcg/kg" ? "mcg" : ruleType === "ml/kg" ? "ml" : "mg"),
      isPerDay: isPerDay,
      dividedDoses: ruleObj.divided_doses || peds.divided_doses || 1,
      mgPerMl: mgPerMl,
      maxSingleMg: ruleObj.max_single_mg || peds.max_single_mg || null,
      maxDailyMg: ruleObj.max_daily_mg || peds.max_daily_mg || null
    });

    if (!calc) return null;
    calc.formulationLabel = selectedForm ? selectedForm.label : null;
    calc.frequency = ruleObj.frequency || "";
    calc.durationDays = ruleObj.duration_days || null;
    return calc;
  }

  ClinicOS.Calculators = {
    roundSmart: roundSmart,
    getMgPerMl: getMgPerMl,
    calcPediatricDose: calcPediatricDose,
    resolveWeightAgeBand: resolveWeightAgeBand,
    calcInjection: calcInjection,
    calcBMI: calcBMI,
    calcProtocolStepDose: calcProtocolStepDose
  };
})(window);
