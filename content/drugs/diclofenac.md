---
id: diclofenac
type: drug
generic_name: Diclofenac Sodium / Potassium
arabic_name: ديكلوفيناك صوديوم / بوتاسيوم
drug_class: NSAID (Analgesic / Anti-inflammatory)
search_aliases: [فولتارين, فولترين, ديكلوفين, كتافلام, أولفين, مسكن عضل]
egyptian_brands:
  - name: Voltaren
    arabic: فولتارين
    is_primary: true
  - name: Declophen
    arabic: ديكلوفين
  - name: Cataflam
    arabic: كتافلام
    salt_note: Potassium salt — faster onset
  - name: Olfen
    arabic: أولفين
formulations:
  - form: ampoule
    label: Ampoule 75mg / 3ml
    strength_mg: 75
    volume_ml: 3
    mg_per_ml: 25
    allowed_routes: [IM]
    forbidden_routes:
      - route: IV_bolus
        severity: fatal
        reason: ممنوع الحقن الوريدي المباشر (IV Bolus) — يسبب تدمير الأنسجة والتهاب وتجلط الأوردة ومضاعفات وعائية حادة.
  - form: tablet
    label: Tablet 50mg / 100mg SR
    strength_mg: 50
    allowed_routes: [PO]
  - form: suppository
    label: Suppository 12.5mg / 25mg / 50mg / 100mg
    allowed_routes: [PR]
iv_compatibility:
  ns_09: false
  ringer: false
  notes: حقن عضلي عميق فقط (Deep IM in upper outer quadrant) — ممنوع IV Bolus.
dosing:
  adult:
    standard: "75 mg Deep IM once daily (up to 75 mg q12h in severe colic; max 150 mg/day for max 2 days, then switch to oral)."
    max_daily_mg: 150
    max_duration_days: 2
  pediatric:
    allowed: true
    min_age_years: 1
    mg_per_kg_day_min: 1
    mg_per_kg_day_max: 3
    divided_doses: 2
    notes: "مسموح للأطفال > 1 سنة بجرعة 1–3 مجم/كجم/اليوم مقسمة (غالباً لبوس 12.5/25 مجم) — يُتجنب تماماً في الربو أو الجفاف."
safety_flags:
  asthma:
    status: contraindicated
    reason: قد يحفّز نوبة ربو حادة وتشنجاً شعبياً (NSAID-exacerbated respiratory disease).
    safe_alternatives: [paracetamol]
  renal_impairment:
    status: contraindicated
    reason: يقلل التروية الكلوية (Prostaglandin inhibition) ويفاقم القصور الكلوي الحاد والمزمن.
    safe_alternatives: [paracetamol]
  peptic_ulcer:
    status: contraindicated
    reason: خطر مرتفع لقرحة ونزيف الجهاز الهضمي العلوي.
    safe_alternatives: [paracetamol]
  pregnancy:
    status: contraindicated
    reason: ممنوع في الحمل (خاصة بعد الأسبوع 20 وفي الثلث الثالث لإغلاق القناة الشريانية وقلة السائل الأمنيوسي).
    safe_alternatives: [paracetamol]
  elderly:
    status: caution
    reason: أعلى عرضة لقصور الكلى، نزيف المعدة، احتباس السوائل، وارتفاع ضغط الدم.
    safe_alternatives: [paracetamol]
  glaucoma_bph:
    status: safe
  pediatric:
    status: caution
    reason: تجنّب حقن العضل للأطفال (خطر إصابة العصب الوركي والخراج) وتجنّبه في أطفال حساسية الصدر.
    safe_alternatives: [paracetamol]
common_side_effects:
  - effect: Gastric irritation / Peptic ulcer (التهاب وقرحة المعدة)
    management: يُؤخذ بعد الأكل مع إضافة PPI للمرضى ذوي الخطورة أو تقصير المدة.
  - effect: "Acute Kidney Injury & BP elevation (قصور كلوي وارتفاع الضغط)"
    management: تجنّبه في مرضى الكلى والجفاف والـ Heart Failure.
  - effect: Local IM injection site pain / sterile abscess
    management: يُحقن عضلياً بعمق وببطء في الربع العلوي الخارجي فقط.
tags: [analgesic, nsaid, im_injection, er, outpatient]
related_pearls: [mg_to_ml_rule, triple_shot_ban]
---

## نقاط إكلينيكية للطوارئ
- تركيز الأمبول القياسي في مصر هو `75 mg / 3 ml` أي كل **`1 ml = 25 mg`**.
- **مسكن ممتاز للمغص الكلوي الحاد** بعد التأكد من سلامة وظائف الكلى وعدم وجود ربو أو قرحة معدة.
- لا تجمع بينه وبين أي NSAID آخر مثل [[drug:ketorolac]] أو [[drug:ketoprofen]].
