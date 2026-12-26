---
id: potassium_citrate
type: drug
generic_name: Potassium Citrate
arabic_name: سترات البوتاسيوم (قلونة البول)
drug_class: Urology — Urinary Alkalinizer
search_aliases:
  - يوروسولفين
  - فوار املاح
  - قلونة البول
  - حصوة يوريك اسيد
  - سترات البوتاسيوم
  - uric acid stone
  - urosolvine
  - urolith
egyptian_brands:
  - name: Urosolvine
    arabic: يوروسولفين فوار (تحتوي سترات/بيكربونات)
    is_primary: true
  - name: K-Citrate / Urocit-K
    arabic: سترات البوتاسيوم (أقراص ممتدة المفعول)
  - name: Citron
    arabic: سيترون فوار
formulations:
  - form: sachet
    label: Effervescent Sachet (dissolved in glass of water)
    allowed_routes: [PO]
  - form: tablet
    label: Extended-Release Tablet 10 mEq (1080 mg)
    strength_mg: 1080
    allowed_routes: [PO]
dosing:
  adult:
    standard: 10–20 mEq PO 2–3 times daily with meals (or 1–2 effervescent sachets in water TID) targeting Urine pH 6.0–6.5.
  pediatric:
    allowed: true
    notes: يُستخدم في الأطفال المصابين بحصوات اليوريك أسيد تحت إشراف طب الكلى/المسالك (حوالي 1–2 mEq/kg/day مقسمة).
safety_flags:
  renal_impairment:
    status: contraindicated
    reason: خطر ارتفاع البوتاسيوم القاتل (Hyperkalemia) في القصور الكلوي أو انقطاع البول.
  peptic_ulcer:
    status: caution
    reason: أقراص سترات البوتاسيوم قد تسبب تهيجاً معوياً؛ يُؤخذ بعد الأكل ومع كوب ماء كبير.
  elderly:
    status: caution
    reason: راقب وظائف الكلى والبوتاسيوم خاصة إذا كان المريض يتناول ACEi/ARB أو مدرات حافظة للبوتاسيوم.
  asthma:
    status: safe
  pregnancy:
    status: safe
  glaucoma_bph:
    status: safe
  pediatric:
    status: safe
common_side_effects:
  - effect: Hyperkalemia (ارتفاع البوتاسيوم في مرضى الكلى)
    management: افحص وظائف الكلى (Creatinine) والبوتاسيوم قبل وبعد البدء.
  - effect: Mild GI upset / nausea
    management: يُؤخذ بعد الأكل ومذاباً في كوب ماء كامل.
tags: [urology, renal_stone, uric_acid, alkalinizer, outpatient]
---

## الهدف الإكلينيكي في حصوات اليوريك أسيد
- **المبدأ:** حصوات اليوريك أسيد تتكون في **البول الحامضي (`pH ≤ 5.5`)** حتى لو كان اليوريك أسيد في الدم طبيعياً!
- **العلاج الذهبي (Chemolyis):** رفع درجة حموضة البول (**Urine pH**) إلى **6.0–6.5** مع شرب سوائل غزيرة (2.5–3 لتر يومياً) قد **يُذيب حصوة اليوريك أسيد بالكامل** دون جراحة.
- **تحذير:** لا ترفع `Urine pH` فوق 7.0 لتجنّب ترسب حصوات فوسفات الكالسيوم.
