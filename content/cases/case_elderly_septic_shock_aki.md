---
id: case_elderly_septic_shock_aki
type: case
subtype: clinical_case
title_en: "80yo DM/HTN Patient: Hypotension + Prerenal AKI + High CRP"
title_ar: مريض مسن 80 سنة (ضغط وسكر) — هبوط ضغط مع صدمة تسممية وقصور كلوي حاد
search_aliases:
  - مسن 80 سنة
  - هبوط ضغط
  - تروبونين
  - كرياتينين 2.15
  - صدمة تسممية
  - septic shock
  - aki
patient:
  age: 80 years
  setting: Emergency Room (ER → ICU)
  safety_flags: [elderly, renal_impairment]
presentation:
  - 80-year-old patient with history of Hypertension and Diabetes Mellitus presenting with hypotension
  - Labs reviewed after age correction showing acute renal impairment and systemic inflammation
  - Normal Troponin effectively rules out acute myocardial infarction as primary driver of shock
labs:
  - name: Serum Creatinine
    value: 2.15 mg/dL
    note: مرتفع — قصور كلوي حاد (Prerenal AKI)
  - name: Blood Urea
    value: 62 mg/dL
    note: مرتفع متماشياً مع نقص التروية الكلوية
  - name: CRP
    value: 31.8 mg/L
    note: مرتفع — يدل على عدوى/التهاب نشط
  - name: Troponin
    value: 6.0 (Normal)
    note: طبيعي — استبعد جلطة القلب كسبب رئيسي لهبوط الضغط
assessment: "Septic Shock complicated by Prerenal Acute Kidney Injury (AKI) in a high-risk elderly diabetic/hypertensive patient — requires immediate ER resuscitation & ICU admission."
linked_diseases: [septic_shock_aki]
prescription:
  - drug_id: ceftriaxone
    brand: Xoraxon / Broad-spectrum IV Antibiotic
    dose_note: 2 g IV فوراً بعد سحب المزارع (أو مضاد أوسع حسب البؤرة؛ آمن في AKI وممنوع خلطه مع الرنجر).
    rationale: التغطية المضادة للبكتيريا خلال الساعة الذهبية الأولى للـ Sepsis.
  - drug_id: norepinephrine
    brand: Levophed (Syringe Pump)
    dose_note: البدء بالتنقيط المستمر لهدف MAP ≥ 65 mmHg إذا لم يرتفع الضغط بعد جرعات المحلول الحذرة.
    rationale: الرافع الأول للضغط في الصدمة التسممية؛ يمنع إغراق المريض المسن بسوائل زائدة.
tags:
  - er
  - icu
  - elderly
  - sepsis
  - shock
  - aki
  - diabetes
  - hypertension
---

## خطوات الطوارئ المنظّمة لهذه الحالة
1. **إيقاف أدوية الضغط ومدرات البول** فوراً (وتجنّب الـ NSAIDs وأي دواء يخفض الضغط مثل [[drug:amlodipine]] أو [[drug:metamizole]]).
2. **قياس سكر عشوائي (RBS)** فوراً لمريض السكر.
3. **إعطاء محلول ملح 0.9% بحذر شديد (`250–500 ml`)** مع سماع الصدر بعد كل دفعة لمنع الارتشاح الرئوي.
4. **البحث عن بؤرة العدوى:** تحليل بول، أشعة صدر (`CXR`)، وفحص دقيق للقدم السكري.
5. **المضاد الحيوي الوريدي واسع المجال فوراً** + **[[drug:norepinephrine]]** لو لم يرتفع الضغط + **حجز رعاية مركزة (`ICU`)**.
