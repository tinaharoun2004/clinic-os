---
id: salbutamol
type: drug
generic_name: Salbutamol (Albuterol)
arabic_name: سالبوتامول (موسع شعب سريع)
drug_class: Respiratory — Short-Acting Beta-2 Agonist (SABA)
search_aliases:
  - فنتولين
  - فينتولين
  - فاركولين
  - موسع شعب
  - بخاخة
  - جلسة بخار
  - ventolin
  - farcolin
  - albuterol
egyptian_brands:
  - name: Ventolin
    arabic: فنتولين (بخاخة / محلول استنشاق)
    is_primary: true
  - name: Farcolin
    arabic: فاركولين (محلول استنشاق للجلسات)
  - name: Salbovent
    arabic: سالبوفنت
formulations:
  - form: inhaler
    label: MDI Inhaler 100 mcg / puff (Ventolin)
    allowed_routes: [Inhalation]
  - form: nebulizer
    label: Nebulizer Solution 5mg / ml (Farcolin / Ventolin Respirator)
    strength_mg: 5
    volume_ml: 1
    mg_per_ml: 5
    allowed_routes: [Nebulization]
dosing:
  adult:
    standard: "Inhaler: 2 puffs q4–6h PRN (ER acute attack: 4–8 puffs via spacer q20min × 3). Nebulizer: 2.5–5 mg (0.5–1 ml of 5mg/ml solution) in 3 ml NS 0.9%."
  pediatric:
    allowed: true
    notes: "البخاخة مع Spacer: بختان كل 6–8 ساعات عند اللزوم (في النوبة الحادة: 2–4 بخات كل 20 دقيقة). جلسة البخار (Farcolin): 0.15 مجم/كجم (حد أدنى 1.25–2.5 مجم) مخففاً في 2–3 مللي محلول ملح."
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
    reason: راقب تسارع ضربات القلب والرعشة خاصة في مرضى قصور الشريان التاجي أو اضطراب النظم.
  glaucoma_bph:
    status: safe
  pediatric:
    status: safe
common_side_effects:
  - effect: "Tachycardia & fine hand tremor (تسارع النبض ورعشة خفيفة)"
    management: عرض متوقع ومؤقت؛ قلّل التكرار بمجرد استقرار التشنج الشعبي.
  - effect: Hypokalemia with repeated high-dose nebulization (نقص البوتاسيوم)
    management: راقب مستوى البوتاسيوم عند تكرار جلسات البخار في الطوارئ.
tags:
  - respiratory
  - saba
  - asthma
  - bronchodilator
  - pediatrics
  - er
  - outpatient
---

## قاعدة الترتيب الإكلينيكي الذهبية
- عند الجمع بين موسع الشعب (`Ventolin`) والكورتيزون الاستنشاقي (`Pulmicort` — راجع [[drug:budesonide]]):
  - **أعطِ `Ventolin` أولاً** لفتح الشعب الهوائية.
  - **انتظر 10–15 دقيقة** ثم أعطِ جلسة أو بخة `Pulmicort` ليصل الكورتيزون بعمق للشعب المفتوحة.
- **الأطفال:** استخدم البخاخة دائماً مع **Spacer (قمع الاستنشاق)** لضمان وصول الدواء للرئة بدل الفم.
