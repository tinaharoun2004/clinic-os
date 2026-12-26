---
id: ketorolac
type: drug
generic_name: Ketorolac Tromethamine
arabic_name: كيتورولاك تروميثامين
drug_class: NSAID (Potent Non-Opioid Analgesic)
search_aliases: [كيتولاك, أدولور, ادولور, مسكن قوي]
egyptian_brands:
  - name: Ketolac
    arabic: كيتولاك
    is_primary: true
  - name: Adolor
    arabic: أدولور
formulations:
  - form: ampoule
    label: Ampoule 30mg / 2ml
    strength_mg: 30
    volume_ml: 2
    mg_per_ml: 15
    allowed_routes: [IM, IV_slow]
    forbidden_routes:
      - route: IV_fast_bolus
        severity: high
        reason: عند الإعطاء الوريدي يجب أن يكون بطيئاً (≥15 ثانية) ومخففاً مع مراقبة المريض.
  - form: tablet
    label: Tablet 10mg
    strength_mg: 10
    allowed_routes: [PO]
iv_compatibility:
  ns_09: true
  ringer: true
  notes: عضل عميق أو وريد ببطء (Slow IV ≥15 sec)؛ متوافق مع الملح والرنجر. مدة الاستخدام القصوى 5 أيام فقط.
dosing:
  adult:
    standard: "30 mg IM/IV slow q6h (Max 120 mg/day; Elderly ≥65y or <50kg: 15 mg q6h, max 60 mg/day). MAX 5 DAYS total (IV/IM + PO combined)."
    max_daily_mg: 120
    max_duration_days: 5
  pediatric:
    allowed: false
    min_age_years: 16
    notes: ممنوع تماماً تحت سن 15–16 سنة.
safety_flags:
  pediatric:
    status: contraindicated
    reason: ممنوع تماماً للأطفال والمراهقين تحت 15–16 سنة.
    safe_alternatives: [paracetamol]
  asthma:
    status: contraindicated
    reason: NSAID قوي قد يسبب نوبة ربو حادة.
    safe_alternatives: [paracetamol]
  renal_impairment:
    status: contraindicated
    reason: عالي السمية الكلوية — ممنوع في AKI أو CKD أو الجفاف.
    safe_alternatives: [paracetamol]
  peptic_ulcer:
    status: contraindicated
    reason: أعلى NSAID تسبباً في نزيف وثقب قرحة المعدة — ممنوع تماماً.
    safe_alternatives: [paracetamol]
  pregnancy:
    status: contraindicated
    reason: ممنوع في الحمل وأثناء الولادة والرضاعة.
    safe_alternatives: [paracetamol]
  elderly:
    status: caution
    reason: خطر نزيف معوي وكلوي مرتفع؛ خفّض الجرعة لـ 15 مجم (بحد أقصى 60 مجم/اليوم) أو اختر بديلاً آمناً.
    safe_alternatives: [paracetamol]
  glaucoma_bph:
    status: safe
common_side_effects:
  - effect: Severe GI bleeding / peptic ulceration (نزيف معوي حاد)
    management: لا تتجاوز 5 أيام إجمالاً (حقن + أقراص) وتجنّبه مع مضادات التجلط أو الكورتيزون.
  - effect: "Acute Kidney Injury & Antiplatelet bleeding risk"
    management: لا يُعطى قبل العمليات الجراحية الكبرى أو عند الشك في نزيف داخلي.
tags: [analgesic, nsaid, im_injection, iv_injection, er]
related_pearls: [triple_shot_ban]
---

## لماذا يُعد Ketorolac «سلاحاً ذا حدين»؟
- **أقوى مسكن غير مخدر (Non-opioid)** متاح في الطوارئ للألم الحاد الشديد (مثل المغص الكلوي وآلام ما بعد العمليات).
- **قاعدة الـ 5 أيام الحازمة:** إجمالي مدة العلاج بالحقن والأقراص معاً لا يجوز أن يتخطى **5 أيام** أبداً لارتفاع خطر النزيف المعوي والفشل الكلوي الحاد.
