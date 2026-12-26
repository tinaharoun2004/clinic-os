---
id: case_peds_asthma_atypical_pneumonia
type: case
subtype: clinical_case
title_en: "10yo Asthmatic Child: Prolonged Dry Cough + Fever 39°C"
title_ar: طفل 10 سنوات مريض حساسية صدر — كحة جافة 10 أيام وحرارة 39°
search_aliases:
  - طفل حساسية صدر
  - زيثروكان
  - فيفادول
  - فنتولين
  - بلميكورت
  - مايكوبلازما
  - 30 كجم
patient:
  age: 10 years
  weight_kg: 30
  setting: Outpatient Clinic
  safety_flags: [pediatric, asthma]
presentation:
  - "Dry, persistent non-productive cough for 10 days without sputum"
  - Sudden fever spike to 39°C today
  - Known history of bronchial asthma (on controller Pulmicort nebulizations)
  - "Vitals stable in clinic; good general appearance; SpO2 98% on room air"
labs:
  - name: SpO2 (Room Air)
    value: "98%"
    note: ممتاز ومطمئن — يدعم العلاج المنزلي الآمن
  - name: Temperature
    value: 39.0°C
    note: ارتفاع حرارة حاد فوق الكحة الجافة الممتدة
  - name: Estimated Weight
    value: 30 kg
    note: المرجع لحساب جرعات زيثروكان وفيفادول بدقة
assessment: Likely Atypical Pneumonia (Mycoplasma pneumoniae) triggering airway hyperreactivity in a stable asthmatic child — eligible for targeted outpatient management.
linked_diseases: [atypical_pneumonia_peds]
prescription:
  - drug_id: azithromycin
    brand: Zithrokan 200mg/5ml
    dose_note: 7.5 ml (300 mg) بالفم مرة واحدة يومياً لمدة 3 أيام على معدة فارغة (10 mg/kg × 30 kg).
    rationale: مضاد مستهدف للـ Mycoplasma؛ نُفضّله على المضادات واسعة المجال ولا ندمج مضادين حيويين في العيادة.
  - drug_id: paracetamol
    brand: Fevadol 160mg/5ml
    dose_note: 14 ml (450 mg) بالفم كل 6–8 ساعات عند اللزوم للحرارة (15 mg/kg × 30 kg).
    rationale: آمن تماماً لمرضى الربو؛ نبّه الأهل أن الفيفادول = باراسيتامول لمنع ازدواجية الجرعة، وتجنّب الـ NSAIDs وحقن العضل.
  - drug_id: salbutamol
    brand: Ventolin Inhaler
    dose_note: بختان كل 6–8 ساعات باستخدام قمع الاستنشاق (Spacer) — يُعطى أولاً.
    rationale: يفتح الشعب الهوائية ويحمي من التشنج الشعبي المصاحب للعدوى.
  - drug_id: budesonide
    brand: Pulmicort
    dose_note: الاستمرار على جلسات البخار وعدم إيقافها نهائياً؛ تُعطى بعد الفنتولين بـ 10–15 دقيقة مع المضمضة وغسل الوجه.
    rationale: الحفاظ على التحكم في التهاب الشعب الهوائية ومنع تدهور أزمة الربو.
tags: [pediatrics, asthma, atypical_pneumonia, outpatient, dosing_example]
related_pearls: [mg_to_ml_rule, triple_shot_ban]
---

## لماذا هذه الحالة نموذجية لتطبيق `Clinic OS`؟
- اضغط على زر **`🛡️ Load Patient Safety Profile`** في أعلى الصفحة: سيقوم التطبيق تلقائياً بتفعيل فلاتر **`👶 Child (30 kg)` + `🫁 Asthma`**، وحينها سترى كل مسكنات الـ NSAIDs تنوّر بالأحمر، وكل جرعات بروتوكول [[disease:atypical_pneumonia_peds]] تُحسب بالمللي أوتوماتيكياً!
- **مراجعة الحسابات اليدوية:**
  - `Zithrokan (200mg/5ml = 40mg/ml)`: `30 kg × 10 mg/kg = 300 mg` ← `300 ÷ 40 = 7.5 ml` مرة يومياً × 3 أيام.
  - `Fevadol (160mg/5ml = 32mg/ml)`: `30 kg × 15 mg/kg = 450 mg` ← `450 ÷ 32 ≈ 14 ml` كل 6–8 ساعات عند اللزوم.
