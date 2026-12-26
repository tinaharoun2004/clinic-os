---
id: metamizole
type: drug
generic_name: Metamizole Sodium (Dipyrone)
arabic_name: ميتاميزول صوديوم (نوفالجين)
drug_class: Analgesic / Potent Antipyretic (Pyrazolone)
search_aliases: [نوفالجين, أنالجين, انالجين, dipyrone, خافض حرارة قوي]
egyptian_brands:
  - name: Novalgin
    arabic: نوفالجين
    is_primary: true
  - name: Analgin
    arabic: أنالجين
formulations:
  - form: ampoule
    label: Ampoule 1000mg / 2ml (1gm / 2ml)
    strength_mg: 1000
    volume_ml: 2
    mg_per_ml: 500
    allowed_routes: [IM, IV_infusion]
    forbidden_routes:
      - route: IV_bolus
        severity: fatal
        reason: ممنوع الحقن الوريدي المباشر (IV Bolus) — يسبب هبوطاً حاداً وقاتلاً في ضغط الدم وصدمة وعائية.
  - form: tablet
    label: Tablet 500mg
    strength_mg: 500
    allowed_routes: [PO]
  - form: drops
    label: Oral Drops 500mg / ml
    strength_mg: 500
    volume_ml: 1
    mg_per_ml: 500
    allowed_routes: [PO]
iv_compatibility:
  ns_09: true
  ringer: true
  notes: عضل عميق، أو تنقيط وريدي بطيء مخفف في 100 مللي محلول ملح/رنجر (Slow IV Infusion) — ممنوع IV Bolus نهائياً.
dosing:
  adult:
    standard: 500–1000 mg IM or slow IV infusion (diluted) every 6–8 hours PRN (Max 4000 mg/day).
    max_daily_mg: 4000
  pediatric:
    allowed: true
    mg_per_kg_dose: 10
    max_single_mg: 1000
    notes: "مسموح للحرارة الشديدة المستعصية بجرعة 10–15 مجم/كجم/جرعة. انتبه: كل 1 مللي من أمبول نوفالجين = 500 مجم (أي 0.1 مللي = 50 مجم)!"
safety_flags:
  asthma:
    status: caution
    reason: قد يسبب تشنجاً شعبياً في مرضى حساسية الأسبرين/المسكنات.
    safe_alternatives: [paracetamol]
  renal_impairment:
    status: caution
    reason: تجنّب الجرعات المتكررة العالية؛ وتجنّبه في هبوط الضغط أو الصدمة.
    safe_alternatives: [paracetamol]
  peptic_ulcer:
    status: safe
  pregnancy:
    status: contraindicated
    reason: ممنوع في الحمل (خاصة الثلث الثالث).
    safe_alternatives: [paracetamol]
  elderly:
    status: caution
    reason: خطر هبوط الضغط الحاد؛ قِس الضغط قبل الإعطاء وتجنّب الوريد السريع.
    safe_alternatives: [paracetamol]
  glaucoma_bph:
    status: safe
  pediatric:
    status: caution
    reason: الخط الأول هو الباراسيتامول؛ عند استخدامه احسب الجرعة بدقة (10–15 مجم/كجم) لأن تركيز الأمبول عالٍ جداً (500 مجم/مللي).
    safe_alternatives: [paracetamol]
common_side_effects:
  - effect: Severe Hypotension (هبوط حاد في ضغط الدم)
    management: ممنوع IV Bolus؛ لا يُعطى لمريض ضغطه منخفض (<100/60) أو في صدمة تسممية.
  - effect: Agranulocytosis (نقص كرات الدم البيضاء النادر والخطير)
    management: استخدام قصير المدى فقط؛ أوقف الدواء فوراً واطلب CBC عند ظهور حمى أو التهاب حلق غير مبرر.
tags: [analgesic, antipyretic, im_injection, er]
related_pearls: [mg_to_ml_rule]
---

## تنبيهات حاسمة في الطوارئ
- **أقوى خافض حرارة ومسكن تشنجي**، لكنه **ممنوع IV Bolus** تحت أي ظرف.
- **حساب السحب بالسرنجة:** أمبول نوفالجين `1000 mg / 2 ml` ← كل **`1 ml = 500 mg`** وكل **`0.1 ml = 50 mg`** (راجع [[pearl:mg_to_ml_rule]]).
- تأكد دائماً من قياس ضغط الدم قبل إعطائه.
