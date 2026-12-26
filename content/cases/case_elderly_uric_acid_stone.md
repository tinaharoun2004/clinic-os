---
id: case_elderly_uric_acid_stone
type: case
subtype: clinical_case
title_en: "75yo Male: Right Flank Pain + Acidic Urine (pH 5) + Normal Serum Uric Acid"
title_ar: مريض 75 سنة — ألم الجنب الأيمن وبول حامضي وحصوة يوريك أسيد شفافة
search_aliases: [مريض 75 سنة, الم الجنب الايمن, املاح البول, يوريك اسيد 5.82, ph 5, حصوة شفافة]
patient:
  age: 75 years
  setting: Outpatient / ER
  safety_flags: [elderly]
presentation:
  - 75-year-old patient presenting with right flank / loin pain
  - Strongly acidic urine (pH 5.0) with Uric Acid crystals (+) and microscopic hematuria
  - Normal serum uric acid and normal baseline kidney functions
labs:
  - name: Urine pH
    value: 5.0 (Acidic)
    note: السبب الرئيسي لترسّب حصوات اليوريك أسيد
  - name: Urine Uric Acid Crystals
    value: (+)
    note: بلورات يوريك أسيد في البول
  - name: Urine RBCs
    value: 2–4 / HPF
    note: بيلة دموية مجهرية خفيفة
  - name: Serum Uric Acid
    value: 5.82 mg/dL (Normal)
    note: "طبيعي في الدم — لا ينفي وجود حصوة يوريك أسيد!"
  - name: Kidney Functions (KFT)
    value: Normal
    note: سليمة — تسمح باستخدام سترات البوتاسيوم مع المتابعة
assessment: High suspicion of Right-Sided Uric Acid Renal Stone (Radiolucent — will NOT appear on plain KUB X-ray).
linked_diseases: [uric_acid_nephrolithiasis]
prescription:
  - drug_id: potassium_citrate
    brand: Potassium Citrate / Urosolvine
    dose_note: قلونة البول لرفع pH إلى 6.0–6.5 للمساعدة في إذابة الحصوة ومنع ترسّبها.
    rationale: العلاج الجذري لحصوات اليوريك أسيد بعد التأكد من سلامة وظائف الكلى والبوتاسيوم.
  - drug_id: tiemonium
    brand: Spasmofree
    dose_note: مضاد تقلصات عند اللزوم للمغص (بعد استبعاد الجلوكوما وتضخم البروستاتا في مريض 75 سنة).
    rationale: تخفيف تقلصات الحالب بأمان على الكلى والمعدة.
  - drug_id: paracetamol
    brand: Panadol / Fevadol
    dose_note: 500–1000 مجم عند اللزوم كمسكن آمن للمريض المسن بدلاً من الإفراط في الـ NSAIDs.
    rationale: تجنّب خطورة الـ NSAIDs على الكلى والمعدة في سن 75 سنة.
tags: [urology, elderly, renal_stone, uric_acid, outpatient]
---

## الخلاصة الإكلينيكية للحالة
- **الفحص التشخيصي المطلوب:** **`CT KUB` بدون صبغة** (أو سونار للبطن والحوض)؛ **لا تعتمد على الأشعة العادية (Plain X-ray)** لأن حصوة اليوريك أسيد شفافة (`Radiolucent`).
- **معلومة ذهبية:** اليوريك أسيد في الدم (`5.82`) طبيعي، لكن **حموضة البول الشديدة (`pH 5`)** هي التي كوّنت البلورات والحصوة.
- **في مريض 75 سنة:** قبل وصف [[drug:tiemonium]] اسأل بوضوح عن أعراض تضخم البروستاتا والمياه الزرقاء، وتجنّب الإفراط في [[drug:diclofenac]] أو [[drug:ketorolac]].
