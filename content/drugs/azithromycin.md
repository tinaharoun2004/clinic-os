---
id: azithromycin
type: drug
generic_name: Azithromycin
arabic_name: أزيثرومايسين
drug_class: Antibiotic — Macrolide
search_aliases:
  - زيثروكان
  - زيثروماكس
  - زيسروسين
  - أزوروليد
  - ماكروليد
  - مضاد حيوي 3 ايام
  - zithrokan
  - zithromax
egyptian_brands:
  - name: Zithrokan
    arabic: زيثروكان
    is_primary: true
  - name: Zithromax
    arabic: زيثروماكس
  - name: Xithrone
    arabic: زيثروون
  - name: Azrolid
    arabic: أزوروليد
formulations:
  - form: syrup
    label: Suspension 200mg / 5ml (Zithrokan)
    strength_mg: 200
    volume_ml: 5
    mg_per_ml: 40
    allowed_routes: [PO]
  - form: syrup
    label: Suspension 100mg / 5ml (Pediatric lower conc.)
    strength_mg: 100
    volume_ml: 5
    mg_per_ml: 20
    allowed_routes: [PO]
  - form: capsule
    label: Capsule / Tablet 500mg
    strength_mg: 500
    allowed_routes: [PO]
dosing:
  adult:
    standard: "500 mg PO once daily for 3 days (or 500 mg Day 1, then 250 mg OD Days 2–5) on an empty stomach."
    max_daily_mg: 500
    max_duration_days: 5
  pediatric:
    allowed: true
    mg_per_kg_dose: 10
    max_single_mg: 500
    max_daily_mg: 500
    notes: "10 مجم/كجم مرة واحدة يومياً لمدة 3 أيام على معدة فارغة (ساعة قبل الأكل أو ساعتين بعده). مثال لطفل 30 كجم: 300 مجم = 7.5 مللي من زيثروكان 200 مجم/5 مللي."
safety_flags:
  asthma:
    status: safe
  renal_impairment:
    status: safe
  peptic_ulcer:
    status: safe
  pregnancy:
    status: safe
  elderly:
    status: caution
    reason: راقب تداخلات إطالة موجة QT في مرضى القلب أو من يتناولون أدوية منظمة للضربات.
  glaucoma_bph:
    status: safe
  pediatric:
    status: safe
common_side_effects:
  - effect: GI upset / mild diarrhea or abdominal cramps (اضطراب معدة أو إسهال خفيف)
    management: إذا سبب مغصاً شديداً على معدة فارغة يمكن تناوله مع وجبة خفيفة غير دسمة.
  - effect: QT prolongation (إطالة فترة QT — نادر)
    management: تجنّبه في مرضى Long QT syndrome أو مع نقص البوتاسيوم والمغنيسيوم غير المصحّح.
tags: [antibiotic, macrolide, respiratory, pediatrics, atypical_pneumonia, outpatient]
---

## الاستخدام الإكلينيكي المميز
- **الخيار الأول في الالتهاب الرئوي اللانمطي للأطفال (`Atypical Pneumonia / Mycoplasma`)** — كحة جافة مطوّلة مع حرارة وتاريخ حساسية صدر.
- **قاعدة العيادة الخارجية:** لا تدمج مضادين حيويين معاً في حالة مستقرة بالعيادة الخارجية؛ استهدف البكتيريا المرجّحة بدقة (`Targeted Therapy`).
- يُعطى **مرة واحدة يومياً لمدة 3 أيام على معدة فارغة** لرفع الامتصاص والالتزام العلاجي.
