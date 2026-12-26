---
id: amlodipine
type: drug
generic_name: Amlodipine Besylate
arabic_name: أملوديبين بيسيلات
drug_class: Cardio — Calcium Channel Blocker (Dihydropyridine CCB)
search_aliases:
  - نورفاسك
  - الكابرس
  - ألكابرس
  - أملور
  - ضغط
  - hypertension
  - ccb
  - norvasc
egyptian_brands:
  - name: Norvasc
    arabic: نورفاسك
    is_primary: true
  - name: Alkapress
    arabic: ألكابرس
  - name: Amlor
    arabic: أملور
  - name: Myodura
    arabic: مايودورا
formulations:
  - form: tablet
    label: Tablet 5mg
    strength_mg: 5
    allowed_routes: [PO]
  - form: tablet
    label: Tablet 10mg
    strength_mg: 10
    allowed_routes: [PO]
dosing:
  adult:
    standard: "Initial 5 mg PO once daily (Elderly or hepatic impairment: start 2.5 mg OD); titrate to max 10 mg PO OD."
    max_daily_mg: 10
  pediatric:
    allowed: true
    min_age_years: 6
    notes: "للأطفال ≥ 6 سنوات: 2.5–5 مجم بالفم مرة يومياً لارتفاع ضغط الدم تحت إشراف طبيب أطفال."
safety_flags:
  asthma:
    status: safe
  renal_impairment:
    status: safe
  peptic_ulcer:
    status: safe
  pregnancy:
    status: caution
    reason: تُفضّل بدائل الحمل المعتمدة مثل Methyldopa أو Labetalol أو Nifedipine XL كخط أول.
  elderly:
    status: caution
    reason: ابدأ بجرعة صغيرة (2.5 مجم يومياً) لتجنّب الدوخة وهبوط الضغط الانتصابي.
  glaucoma_bph:
    status: safe
  pediatric:
    status: caution
    reason: مسموح من سن 6 سنوات فأكثر فقط (2.5–5 مجم يومياً).
common_side_effects:
  - effect: Peripheral ankle edema (تورم القدمين والكاحلين — أشهر عرض جانبي)
    management: "لا يُعالج بمدرات البول! الحل الصحيح هو تقليل الجرعة (من 10 إلى 5 مجم) أو إضافة ACEi/ARB لتقليل التوسّع الشرياني المفرط."
  - effect: "Flushing, headache, palpitations (احمرار الوجه وصداع)"
    management: غالباً يتحسن خلال أسبوعين أو بتقليل الجرعة.
tags: [cardio, hypertension, ccb, angina, er, outpatient]
---

## نقاط إكلينيكية حاسمة في الطوارئ والعيادة
- **Hypertensive Urgency vs Emergency:** في الطوارئ يُستخدم أملوديبين فقط في حالات **Hypertensive Urgency** (ضغط مرتفع بدون تلف أعضاء حاد)؛ **لا يصلح للـ Hypertensive Emergency** لبطء بداية مفعوله (يحتاج ساعات)، حيث تتطلب الطوارئ أدوية وريدية سريعة التحكم.
- **ممنوع تماماً** في حالات الصدمة (Cardiogenic / Septic Shock) أو تضيق الصمام الأورطي الشديد (Severe Aortic Stenosis).
- **قاعدة تورم القدمين:** تورم الكاحلين مع `Norvasc` سببه توسّع الشرايين وليس احتباس سوائل عام، لذا **لا تصف مدر بول له**؛ قلّل الجرعة أو أضف ACEi/ARB.
