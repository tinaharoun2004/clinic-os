---
id: ketoprofen
type: drug
generic_name: Ketoprofen
arabic_name: كيتوبروفين
drug_class: NSAID (Analgesic / Anti-inflammatory)
search_aliases: [كيتوفان, بروفينيد, باي بروفينيد, ألكوفان]
egyptian_brands:
  - name: Ketofan
    arabic: كيتوفان
    is_primary: true
  - name: Profenid
    arabic: بروفينيد
  - name: Bi-Profenid
    arabic: باي-بروفينيد
  - name: Alcofan
    arabic: ألكوفان
formulations:
  - form: ampoule
    label: Ampoule 100mg / 2ml
    strength_mg: 100
    volume_ml: 2
    mg_per_ml: 50
    allowed_routes: [IM]
    forbidden_routes:
      - route: IV_bolus
        severity: fatal
        reason: أمبولات كيتوفان/بروفينيد المتوفرة للعضل العميق فقط (Deep IM Only) — ممنوع الحقن الوريدي.
  - form: capsule
    label: Capsule 50mg / Tablet 150mg SR
    strength_mg: 50
    allowed_routes: [PO]
  - form: suppository
    label: Suppository 100mg
    strength_mg: 100
    allowed_routes: [PR]
iv_compatibility:
  ns_09: false
  ringer: false
  notes: حقن عضلي عميق فقط (Deep IM Only) — لا يُحقن بالوريد.
dosing:
  adult:
    standard: "100 mg Deep IM once or twice daily (Max 200 mg/day for short-term acute pain, max 2–3 days IM)."
    max_daily_mg: 200
    max_duration_days: 3
  pediatric:
    allowed: false
    min_age_years: 16
    notes: ممنوع تحت سن 15–16 سنة.
safety_flags:
  pediatric:
    status: contraindicated
    reason: ممنوع تحت سن 15–16 سنة.
    safe_alternatives: [paracetamol]
  asthma:
    status: contraindicated
    reason: مضاد التهاب NSAID قد يثير نوبة ربو حادة.
    safe_alternatives: [paracetamol]
  renal_impairment:
    status: contraindicated
    reason: خطر تفاقم القصور الكلوي الحاد والمزمن.
    safe_alternatives: [paracetamol]
  peptic_ulcer:
    status: contraindicated
    reason: ممنوع في قرحة المعدة أو تاريخ النزيف الهضمي.
    safe_alternatives: [paracetamol]
  pregnancy:
    status: contraindicated
    reason: ممنوع في الحمل (خاصة بعد الأسبوع 20 وفي الثلث الثالث).
    safe_alternatives: [paracetamol]
  elderly:
    status: caution
    reason: أعلى عرضة لنزيف المعدة وقصور الكلى؛ استخدم أقل جرعة لأقصر مدة أو اختر بديلاً آمناً.
    safe_alternatives: [paracetamol]
  glaucoma_bph:
    status: safe
common_side_effects:
  - effect: "Dyspepsia & GI ulceration (حموضة وقرحة معدة)"
    management: الأقراص بعد الأكل مباشرة ومع غطاء معدة (PPI) عند اللزوم.
  - effect: "Renal perfusion drop & edema"
    management: مراقبة وظائف الكلى والضغط وتجنّب الاستخدام المزمن.
tags: [analgesic, nsaid, im_injection, er, outpatient]
related_pearls: [triple_shot_ban]
---

## ملاحظات سريعة
- أمبولات `Ketofan` / `Profenid` (`100mg / 2ml`) مخصصة **للعضل العميق فقط** وممنوعة تماماً تحت 15–16 سنة.
- تجنّب دمجه مع أي NSAID آخر أو إدخاله في «حقنة البرد» (راجع [[pearl:triple_shot_ban]]).
