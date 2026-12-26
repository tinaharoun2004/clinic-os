---
id: tiemonium
type: drug
generic_name: Tiemonium Methylsulfate
arabic_name: تيمونيوم ميثيل سلفات
drug_class: "Antispasmodic (Anticholinergic / GI & Renal Colic)"
search_aliases:
  - سبازموفري
  - فيسيرالجين
  - فيسرالجين
  - مضاد تقلصات
  - مغص
  - visceralgine
  - spasmofree
egyptian_brands:
  - name: Spasmofree
    arabic: سبازموفري
    is_primary: true
  - name: Visceralgine
    arabic: فيسيرالجين
    salt_note: Direct original equivalent
  - name: Timogen
    arabic: تيموجين
formulations:
  - form: ampoule
    label: Ampoule 5mg / 2ml
    strength_mg: 5
    volume_ml: 2
    mg_per_ml: 2.5
    allowed_routes: [IM, IV_slow, IV_infusion]
  - form: tablet
    label: Tablet 50mg
    strength_mg: 50
    allowed_routes: [PO]
  - form: syrup
    label: Syrup 10mg / 5ml
    strength_mg: 10
    volume_ml: 5
    mg_per_ml: 2
    allowed_routes: [PO]
  - form: suppository
    label: Suppository 20mg
    strength_mg: 20
    allowed_routes: [PR]
iv_compatibility:
  ns_09: true
  ringer: true
  notes: "يُعطى عضل أو وريد ببطء (Slow IV) أو بالتنقيط في محلول ملح 0.9% أو رنجر (متوافق مع الاثنين)."
dosing:
  adult:
    standard: "Ampoule: 5 mg (1 ampoule) IM or Slow IV, up to 3 ampoules/day. Tablets: 50 mg PO 1 tab 2–3 times daily (up to 6 tabs/day)."
    max_daily_mg: 300
  pediatric:
    allowed: true
    mg_per_kg_day_min: 3
    mg_per_kg_day_max: 6
    divided_doses: 3
    notes: "الشراب (10 مجم/5 مللي): 3–6 مجم/كجم/اليوم مقسمة على 3 جرعات (حوالي 1.5–3 مللي/كجم/اليوم)."
safety_flags:
  glaucoma_bph:
    status: contraindicated
    reason: ممنوع تماماً في الجلوكوما ضيقة الزاوية (Glaucoma)، تضخم البروستاتا مع احتباس البول (BPH)، والوهن العضلي الوبيل (Myasthenia Gravis).
  elderly:
    status: caution
    reason: اسأل أولاً عن تضخم البروستاتا، المياه الزرقاء، وتسارع ضربات القلب قبل الإعطاء.
  pregnancy:
    status: caution
    reason: يُستخدم عند الضرورة الإكلينيكية فقط (تقييم الفائدة مقابل المخاطرة).
  asthma:
    status: safe
  renal_impairment:
    status: safe
  peptic_ulcer:
    status: safe
  pediatric:
    status: safe
common_side_effects:
  - effect: "Dry mouth, blurred vision, mild tachycardia (أعراض مضادة للكولين)"
    management: تُخفف بإعطاء الحقنة الوريدية ببطء شديد وتجنبها في مرضى التسرّع القلبي.
  - effect: Urinary retention in BPH (احتباس البول)
    management: تأكد من عدم وجود تضخم بروستاتا لدى الرجال كبار السن.
tags:
  - antispasmodic
  - gi
  - renal_colic
  - im_injection
  - iv_injection
  - er
  - outpatient
related_pearls: [mg_to_ml_rule]
---

## الاستخدام الإكلينيكي الأساسي
- **البديل المصري المباشر لـ Visceralgine** لعلاج المغص الكلوي، المغص المراري، وتقلصات القولون والجهاز الهضمي.
- **ميزة كبرى في الطوارئ:** آمن لمرضى الربو وقرحة المعدة والقصور الكلوي (عكس الـ NSAIDs)، بشرط استبعاد **الجلوكوما وتضخم البروستاتا والوهن العضلي**.
