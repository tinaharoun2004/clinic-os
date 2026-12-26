---
id: uric_acid_nephrolithiasis
type: disease
title_en: Uric Acid Renal Stone (Radiolucent Nephrolithiasis)
title_ar: حصوة اليوريك أسيد الكلوية (الحصوة الشفافة للأشعة العادية)
specialty: [urology, emergency, internal_medicine]
setting: [er, outpatient]
search_aliases:
  - حصوة يوريك اسيد
  - املاح بول
  - مغص كلوي
  - الم الجنب
  - uric acid stone
  - renal colic
  - flank pain
clinical_picture:
  - Unilateral flank / loin pain radiating to the groin (renal colic) or dull aching loin pain
  - "Strongly acidic urine (Urine pH ≤ 5.5, often pH 5.0) with Uric Acid crystals (+) and microscopic hematuria (RBCs)"
  - "CRITICAL PEARL: Serum uric acid is frequently NORMAL — acidic urine pH is the main driver of crystallization!"
red_flags:
  - "Fever, rigors, or septic signs with an obstructing stone (Obstructive Pyelonephritis = UROLOGIC EMERGENCY!)"
  - "Anuria, solitary kidney obstruction, or acute rise in Serum Creatinine (Obstructive AKI)"
  - Intractable pain or persistent vomiting refractory to ER analgesia
diagnosis:
  clinical_clues:
    - Acidic urine (pH 5.0) + Uric acid crystals + microscopic hematuria even with normal serum uric acid
    - "Radiolucent stone: INVISIBLE on plain KUB X-ray!"
  ddx:
    - Calcium Oxalate / Phosphate Renal Stone
    - Acute Pyelonephritis / UTI
    - Abdominal Aortic Aneurysm (AAA) in elderly with acute flank pain
    - Musculoskeletal Back Pain / Herpes Zoster
investigations:
  - test: Non-Contrast CT KUB (Gold Standard) or Pelvi-abdominal Ultrasound
    interpretation: حصوات اليوريك أسيد شفافة لا تظهر في الأشعة العادية (Plain KUB X-ray) — الـ CT KUB بدون صبغة هو الأدق لتحديد الحجم والمكان ودرجة الانسداد.
  - test: "Complete Urine Analysis (pH, Crystals, RBCs, Pus cells)"
    interpretation: تأكيد حموضة البول (pH ≤ 5.5) واستبعاد وجود صديد/عدوى مصاحبة.
  - test: "Serum Creatinine, Urea, Electrolytes & Serum Uric Acid"
    interpretation: تقييم سلامة وظائف الكلى قبل وصف أي NSAID أو سترات البوتاسيوم.
protocols:
  er:
    - step_order: 1
      role: Antispasmodic Relief (Renal-Safe)
      drug_id: tiemonium
      preferred_brand: Spasmofree
      clinical_note: أمبول 5 مجم عضل أو وريد ببطء (متوافق مع الملح والرنجر) بعد التأكد من عدم وجود جلوكوما أو تضخم بروستاتا حاد.
    - step_order: 2
      role: "Potent Colic Analgesia (Only if Renal Function Normal & No Asthma/PUD)"
      drug_id: diclofenac
      preferred_brand: Voltaren
      clinical_note: 75 مجم عضل عميق (ممنوع IV Bolus، وممنوع في القصور الكلوي أو الربو أو قرحة المعدة — استخدم Paracetamol IV كبديل آمن في المسنين ذوي الخطورة).
  outpatient:
    - step_order: 1
      role: Urine Alkalinization (Stone Dissolution Therapy)
      drug_id: potassium_citrate
      preferred_brand: Urosolvine / K-Citrate
      clinical_note: "قلونة البول لرفع pH إلى 6.0–6.5 (قد يُذيب حصوة اليوريك أسيد بالكامل!) — تأكد من سلامة وظائف الكلى والبوتاسيوم."
    - step_order: 2
      role: "Hydration & Dietary Measures"
      action: شرب 2.5–3 لتر ماء يومياً (بما يراعي حالة القلب والكلى في المسنين) + تقليل اللحوم الحمراء والبروتين الحيواني والأحشاء.
    - step_order: 3
      role: Oral Antispasmodic PRN
      drug_id: tiemonium
      preferred_brand: Spasmofree 50mg
      clinical_note: قرص عند اللزوم (حتى 3 مرات يومياً) لتقليل تقلصات الحالب، مع استبعاد الجلوكوما واحتباس البول.
tags: [urology, renal_stone, uric_acid, er, outpatient]
---

## لماذا لا نطلب Plain KUB X-Ray هنا؟
- **حصوة اليوريك أسيد شفافة للأشعة (`Radiolucent`)**؛ لذا فإن أشعة X-ray العادية قد تخرج «سليمة» بشكل مضلّل.
- **الفحص الصحيح:** `CT KUB` بدون صبغة (أو سونار كبديل أولي سريع لمتابعة تضخم حوض الكلى `Hydronephrosis`).
- **ميزة فريدة:** هي النوع الوحيد تقريباً من حصوات الكلى القابل للذوبان الدوائي عبر **قلونة البول** بـ [[drug:potassium_citrate]] مع السوائل الكافية.
