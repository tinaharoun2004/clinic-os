---
id: ceftriaxone
type: drug
generic_name: Ceftriaxone Sodium
arabic_name: سيفترياكسون صوديوم
drug_class: Antibiotic — 3rd-Generation Cephalosporin
search_aliases:
  - سيفترياكسون
  - زوراكسون
  - روسيفين
  - سيفاكسون
  - مضاد حيوي وريدي
  - rocephin
  - xoraxon
egyptian_brands:
  - name: Xoraxon
    arabic: زوراكسون
    is_primary: true
  - name: Ceftriaxone EIPICO
    arabic: سيفترياكسون إيبيكو
  - name: Rocephin
    arabic: روسيفين
  - name: Cefaxone
    arabic: سيفاكسون
formulations:
  - form: vial_iv
    label: IV Vial 1000mg (1gm) / 10ml
    strength_mg: 1000
    volume_ml: 10
    mg_per_ml: 100
    allowed_routes: [IV_slow, IV_infusion]
    forbidden_routes:
      - route: IV_with_calcium_or_ringer
        severity: fatal
        reason: ممنوع خلطه أو إعطاؤه في نفس الخط مع محلول الرنجر (Ringer) أو أي محلول يحتوي كالسيوم — يسبب ترسّباً قاتلاً في الرئة والكلى.
  - form: vial_im
    label: IM Vial 1000mg (with Lidocaine solvent)
    strength_mg: 1000
    volume_ml: 3.5
    allowed_routes: [IM]
    forbidden_routes:
      - route: IV_lidocaine_vial
        severity: fatal
        reason: "أمبول العضل المُذاب في ليدوكايين ممنوع حقنه بالوريد نهائياً!"
iv_compatibility:
  ns_09: true
  ringer: false
  notes: "متوافق مع محلول الملح 0.9% والجلوكوز 5% فقط (Slow IV over 3–5 min أو Infusion في 50–100 مللي ملح). ممنوع تماماً مع الرنجر (Ringer) لوجود الكالسيوم!"
dosing:
  adult:
    standard: "1–2 g IV/IM once daily (Sepsis / Meningitis: 2 g IV q12–24h; no renal adjustment required in isolated AKI)."
    max_daily_mg: 4000
  pediatric:
    allowed: true
    mg_per_kg_day_min: 50
    mg_per_kg_day_max: 75
    divided_doses: 1
    max_daily_mg: 2000
    notes: 50–75 مجم/كجم/اليوم (حتى 100 مجم/كجم في التهاب السحايا). ممنوع في حديثي الولادة (<28 يوماً) المصابين بالصفراء أو الذين يتلقون محاليل كالسيوم.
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
    status: safe
  glaucoma_bph:
    status: safe
  pediatric:
    status: caution
    reason: آمن للأطفال فوق شهر، لكنه ممنوع في حديثي الولادة المصابين بفرط البيليروبين أو مع الكالسيوم الوريدي.
common_side_effects:
  - effect: Anaphylaxis / Beta-lactam hypersensitivity (حساسية مفرطة)
    management: اسأل عن تاريخ حساسية البنسلين/السيفالوسبورين وجهّز الأدرينالين في الطوارئ.
  - effect: Biliary sludging / diarrhea (C. difficile)
    management: الالتزام بأقصر مدة علاجية فعالة ومراجعة المزارع (De-escalation).
tags: [antibiotic, cephalosporin, sepsis, iv_injection, er, icu]
---

## نقاط ذهبية في الطوارئ والصدمة التسممية
- **ميزة كبرى في مرضى القصور الكلوي الحاد (`AKI`):** يُفرَز عن طريق الكبد والكلى معاً، لذا **لا يحتاج تعديل جرعة في القصور الكلوي المنفرد** (مثالي للبدء السريع في طوارئ الـ Sepsis + AKI).
- **قاعدة الرنجر القاتلة:** لا تخلط `Ceftriaxone` مع **Ringer's Lactate** أبداً؛ اغسل الكانيولا بمحلول ملح `NS 0.9%` قبله وبعده.
- في الصدمة التسممية الشديدة أو الاشتباه في `Pseudomonas / MRSA` (مثل مريض مستشفى أو قدم سكري متقدمة)، يُصعّد لمضاد أوسع (مثل `Piperacillin-Tazobactam` أو `Meropenem` ± `Vancomycin`) بعد سحب مزارع الدم.
