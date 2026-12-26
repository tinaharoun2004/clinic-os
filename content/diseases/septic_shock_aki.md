---
id: septic_shock_aki
type: disease
title_en: Septic Shock with Prerenal AKI (Elderly ER Protocol)
title_ar: الصدمة التسممية مع القصور الكلوي الحاد في المسنين (بروتوكول الطوارئ)
specialty: [emergency, internal_medicine, icu]
setting: [er, icu]
search_aliases:
  - صدمة تسممية
  - هبوط ضغط
  - قصور كلوي حاد
  - sepsis
  - septic shock
  - aki
  - hypotension
clinical_picture:
  - Hypotension (SBP < 90 mmHg or MAP < 65 mmHg) in an elderly or diabetic/hypertensive patient
  - "Elevated inflammatory markers (CRP, leukocytosis or leukopenia) with or without fever (elderly may be afebrile/hypothermic)"
  - "Prerenal AKI: acute rise in Creatinine & Urea (high Urea:Creatinine ratio) with oliguria"
  - "Altered mental status, tachycardia, tachypnea, or cool mottled extremities"
red_flags:
  - Persistent hypotension (MAP < 65 mmHg) despite cautious fluid challenge → start Norepinephrine immediately
  - Signs of pulmonary edema / basal crackles during fluid boluses (high risk in elderly/cardiac patients)
  - Hypoglycemia or severe DKA/HHS on random blood sugar (RBS)
  - Elevated Troponin / ischemic ECG changes (rule out concurrent cardiogenic shock / MI)
  - "Anuria, hyperkalemia, or severe metabolic acidosis (ABG/Lactate)"
diagnosis:
  clinical_clues:
    - "Always verify patient age & comorbidities — AKI + high CRP + hypotension with normal Troponin strongly points to Septic Shock over MI"
    - "Actively hunt for occult infection source: UTI, Pneumonia, Diabetic Foot ulcer, or biliary/abdominal sepsis"
  ddx:
    - Cardiogenic Shock / Acute MI (rule out with ECG + Troponin)
    - Hypovolemic Shock / GI Bleed / Over-diuresis
    - Medication-induced Hypotension (antihypertensives + diuretics)
    - Adrenal Crisis
investigations:
  - test: Random Blood Sugar (RBS) — Immediate Bedside
    interpretation: استبعاد هبوط السكر القاتل أو ارتفاع السكر الكيتوني فوراً عند الوصول.
  - test: ECG + High-Sensitivity Troponin
    interpretation: استبعاد جلطة القلب (ACS/MI) كسبب لهبوط الضغط في المسنين ومرضى السكر.
  - test: "CBC, CRP, Serum Creatinine, Urea, Electrolytes (Na/K), ABG & Lactate"
    interpretation: تقييم شدة الالتهاب، درجة القصور الكلوي (AKI)، البوتاسيوم، والحماض اللاكتيكي.
  - test: "Source Hunt: Urine Analysis + CXR + Full Diabetic Foot Exam + Blood Cultures"
    interpretation: تحديد بؤرة العدوى بدقة وسحب مزارع الدم قبل المضاد الحيوي دون تأخير الجرعة الأولى.
protocols:
  er:
    - step_order: 1
      role: "Immediate Hold & Bedside Checks"
      action: إيقاف كل أدوية الضغط ومدرات البول فوراً + قياس سكر عشوائي (RBS) + رسم قلب (ECG) + تركيب كانيولتين واسعتين ومونيتور.
    - step_order: 2
      role: Cautious Fluid Resuscitation (Elderly-Safe)
      action: "إعطاء محلول ملح 0.9% بحذر شديد (250–500 مللي) مع سماع الصدر (Chest auscultation) بعد كل جرعة لمراقبة أي بوادر ارتشاح رئوي."
    - step_order: 3
      role: Broad-Spectrum IV Antibiotic (Within 1 Hour)
      drug_id: ceftriaxone
      preferred_brand: Xoraxon / Rocephin
      clinical_note: البدء الفوري بـ 2 جم وريدي (آمن بدون تعديل جرعة في AKI المنفرد؛ ممنوع مع الرنجر) — أو تصعيده لـ Pip-Tazo / Meropenem حسب بؤرة العدوى واحتمال العدوى المكتسبة من المستشفى.
    - step_order: 4
      role: First-Line Vasopressor (If MAP Remains < 65)
      drug_id: norepinephrine
      preferred_brand: Levophed
      clinical_note: البدء بـ Norepinephrine عبر Syringe Pump (معايرة لهدف MAP ≥ 65 mmHg) إذا لم يستجب الضغط للسوائل الحذرة.
    - step_order: 5
      role: "ICU Admission & Foley Catheter"
      action: حجز رعاية مركزة (ICU) مع متابعة إخراج البول بالساعة (هدف ≥ 0.5 ml/kg/hr) وتجنّب جميع الأدوية السامة للكلى (NSAIDs / Aminoglycosides).
  outpatient: []
tags: [er, icu, sepsis, shock, aki, elderly]
---

## أخطاء قاتلة يجب تجنبها في طوارئ الصدمة التسممية
- **إغراق المريض المسن بالمحاليل دون سماع الصدر:** قاعدة `30 ml/kg` تُطبّق في المسنين ومرضى القلب على دفعات صغيرة (`250–500 ml`) مع فحص الصدر و`SpO2` بعد كل دفعة.
- **تأخير المضاد الحيوي الوريدي:** كل ساعة تأخير في الصدمة التسممية ترفع معدل الوفيات؛ اسحب التحاليل والمزارع وابدأ المضاد خلال الساعة الذهبية الأولى.
- **إعطاء NSAIDs أو Novalgin للحرارة:** ممنوع [[drug:diclofenac]] و[[drug:ketorolac]] (تدمير إضافي للكلى) وممنوع [[drug:metamizole]] (يفاقم هبوط الضغط). استخدم [[drug:paracetamol]] فقط عند الحاجة.
