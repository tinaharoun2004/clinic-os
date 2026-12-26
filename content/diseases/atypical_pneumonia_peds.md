---
id: atypical_pneumonia_peds
type: disease
title_en: Pediatric Atypical Pneumonia (Mycoplasma) in Asthmatic Child
title_ar: الالتهاب الرئوي اللانمطي للأطفال (مايكوبلازما) مع حساسية الصدر
specialty: [pediatrics, pulmonology]
setting: [outpatient, er]
search_aliases:
  - مايكوبلازما
  - التهاب رئوي لانمطي
  - كحة جافة
  - حساسية صدر
  - ربو اطفال
  - walking pneumonia
  - mycoplasma
clinical_picture:
  - "School-age child (typically 5–15 years) with gradual onset persistent dry cough (>7–10 days)"
  - "Fever spike (e.g., 38.5–39°C) superimposed on ongoing cough"
  - Frequent trigger for wheezing or asthma exacerbation in known asthmatic children
  - "Stable vitals & normal oxygenation (SpO2 ≥ 95%) favors safe outpatient management"
red_flags:
  - "Hypoxemia: SpO2 < 92–94% on room air"
  - "Respiratory distress: tachypnea, subcostal/intercostal retractions, nasal flaring, or grunting"
  - "Inability to drink/tolerate oral fluids, persistent vomiting, or lethargy"
  - No clinical improvement or worsening fever after 48–72 hours of macrolide therapy
diagnosis:
  clinical_clues:
    - Age 5–15 years + prolonged non-productive (dry) cough + gradual onset
    - Discrepancy between mild auscultation findings and persistent cough/fever
    - Strong association with reactive airway disease / pediatric asthma
  ddx:
    - Viral Bronchitis / Post-viral Cough
    - Typical Bacterial Pneumonia (Strep. pneumoniae)
    - Acute Asthma Exacerbation (uncontrolled)
    - Pertussis (Whooping Cough)
investigations:
  - test: "Pulse Oximetry (SpO2) & Respiratory Rate"
    interpretation: "أهم معيار لحظي في العيادة لتحديد صلاحية العلاج المنزلي (SpO2 ≥ 95%) مقابل التحويل للطوارئ."
  - test: "Chest X-Ray (CXR) — only if red flags, severe distress, or failure to respond"
    interpretation: ليست إجبارية في الحالة المستقرة بالعيادة؛ قد تُظهر Interstitial / patchy infiltrates أكثر مما توحي به السماعة.
protocols:
  er:
    - step_order: 1
      role: "Oxygen & Airway Stabilization"
      action: "أعطِ أكسجين إذا كان SpO2 < 92–94%، وتقييم ضيق النفس ومعدل التنفس."
    - step_order: 2
      role: Rapid Bronchodilation (if wheezing)
      drug_id: salbutamol
      preferred_brand: Farcolin / Ventolin
      clinical_note: جلسة بخار سالبوتامول (0.15 مجم/كجم في 3 مللي ملح) كل 20 دقيقة × 3 عند وجود تزييق أو ضيق نفس.
    - step_order: 3
      role: Safe Antipyretic (Avoid NSAIDs in Asthma)
      drug_id: paracetamol
      preferred_brand: Fevadol / Perfalgan
      calc_rule:
        mg_per_kg_dose: 15
        frequency: q6-8h PRN
      clinical_note: ممنوع حقن العضل المسكنة أو الـ NSAIDs أو «الحقنة الثلاثية» لمريض حساسية الصدر.
  outpatient:
    - step_order: 1
      role: Targeted Macrolide Antibiotic (3 Days)
      drug_id: azithromycin
      preferred_brand: Zithrokan
      preferred_formulation: 200mg/5ml
      calc_rule:
        mg_per_kg_dose: 10
        frequency: OD
        duration_days: 3
      clinical_note: مرة واحدة يومياً على معدة فارغة لمدة 3 أيام — يُختار بدلاً من المضادات واسعة المجال ولا يُدمج مع مضاد حيوي ثانٍ في العيادة.
    - step_order: 2
      role: Asthma-Safe Antipyretic
      drug_id: paracetamol
      preferred_brand: Fevadol
      preferred_formulation: 160mg/5ml
      calc_rule:
        mg_per_kg_dose: 15
        frequency: q6-8h PRN
      clinical_note: نبّه الأهل أن الفيفادول هو نفسه الباراسيتامول (ممنوع التكرار مع بنادول/سيتال)، وممنوع الـ NSAIDs وحقن العضل.
    - step_order: 3
      role: Reliever Bronchodilator (FIRST)
      drug_id: salbutamol
      preferred_brand: Ventolin Inhaler
      clinical_note: بختان كل 6–8 ساعات باستخدام قمع الاستنشاق (Spacer) — يُعطى دائماً قبل البلميكورت.
    - step_order: 4
      role: Controller ICS (10–15 min AFTER Salbutamol)
      drug_id: budesonide
      preferred_brand: Pulmicort
      clinical_note: الاستمرار على جلسات البلميكورت وعدم إيقافها مطلقاً + المضمضة وغسل الوجه بعد الجلسة.
tags: [pediatrics, pulmonology, asthma, pneumonia, outpatient]
related_pearls: [triple_shot_ban, mg_to_ml_rule]
---

## مبادئ ذهبية في العيادة الخارجية
- **لماذا Azithromycin وليس Broad-Spectrum؟** بكتيريا *Mycoplasma pneumoniae* لا تمتلك جداراً خلوياً، لذلك لا تستجيب للـ Beta-lactams (مثل Amoxicillin/Augmentin).
- **قاعدة عدم دمج مضادين حيويين:** في طفل مستقر بالعيادة (`SpO2 98%`) نكتفي بمضاد واحد مستهدف (`Monotherapy`) مع متابعة بعد 48 ساعة.
- **حماية الصدر:** أدخل وزن الطفل في شريط الـ **Safety** بالأعلى (مثلاً `30 kg`) لحساب جرعة `Zithrokan` (`7.5 ml`) و`Fevadol` (`14 ml`) تلقائياً.
