---
id: hypertensive_urgency
type: disease
title_en: Hypertensive Urgency vs Hypertensive Emergency
title_ar: ارتفاع ضغط الدم الطارئ (Urgency مقابل Emergency)
specialty: [emergency, cardiology, internal_medicine]
setting: [er, outpatient]
search_aliases:
  - ضغط عالي
  - ارتفاع الضغط
  - hypertensive crisis
  - hypertensive emergency
  - norvasc
  - طوارئ ضغط
clinical_picture:
  - Severe BP elevation ≥ 180/120 mmHg
  - "Urgency: NO acute target-organ damage (patient may have mild headache, anxiety, or be asymptomatic)"
  - "Emergency: ACUTE target-organ damage (chest pain/ACS, pulmonary edema, stroke/focal deficit, encephalopathy, aortic dissection, or acute AKI)"
red_flags:
  - Chest pain / dyspnea / pulmonary edema (ACS or Acute Heart Failure) → Emergency (IV therapy)
  - "Focal neurological deficit, severe confusion, seizure, or papilledema (Stroke / Hypertensive Encephalopathy)"
  - Tearing chest-to-back pain or asymmetric pulses (Aortic Dissection)
  - Pregnancy ≥ 20 weeks with severe BP (Severe Preeclampsia / Eclampsia)
diagnosis:
  clinical_clues:
    - "Re-check BP in BOTH arms after 15–30 minutes of quiet rest — many ER spikes drop significantly with rest & pain/anxiety control"
    - Always ask about missed chronic BP medications or recent NSAID / decongestant use
  ddx:
    - Pain / Anxiety-induced Reactive Hypertension
    - Medication Non-adherence
    - Hypertensive Emergency (Acute Target-Organ Damage)
    - White-Coat Hypertension
investigations:
  - test: "Focused Clinical Exam (Neuro, Fundus, Chest, Pulses) + ECG"
    interpretation: الفصل الحاسم بين Urgency و Emergency يعتمد على استبعاد تلف الأعضاء الحاد.
  - test: "Basic Labs (Creatinine, Electrolytes, Urine Dipstick, ± Troponin if chest pain)"
    interpretation: تُطلب عند الشك في تأثر الكلى أو القلب أو عند استمرار الارتفاع الشديد.
protocols:
  er:
    - step_order: 1
      role: "Rule Out Emergency & Quiet Rest (15–30 min)"
      action: "استبعد علامات الخطر (ألم صدر، ضيق نفس، أعراض عصبية) وأعد قياس الضغط بعد 15–30 دقيقة من الهدوء — تجنّب الخفض الحاد السريع (خطر جلطة المخ!)."
    - step_order: 2
      role: Gradual Oral Control (Urgency ONLY)
      drug_id: amlodipine
      preferred_brand: Norvasc 5mg / 10mg
      clinical_note: مناسب في Hypertensive Urgency لخفض الضغط تدريجياً على مدار 24–48 ساعة (ولا يُستخدم للـ Emergency لبطء مفعوله). أعد تشغيل أدوية المريض المزمنة أو عدّلها.
  outpatient:
    - step_order: 1
      role: "Maintenance Oral CCB & Close Follow-up"
      drug_id: amlodipine
      preferred_brand: Norvasc 5mg
      clinical_note: "5 مجم مرة يومياً (2.5 مجم للمسنين) مع متابعة الضغط خلال 48–72 ساعة. لو ظهر تورم قدمين لاحقاً: قلّل الجرعة أو أضف ACEi/ARB ولا تعالجه بمدر بول."
tags: [cardio, hypertension, er, outpatient]
---

## القاعدة الذهبية في طوارئ الضغط
- **عالج المريض لا الرقم:** في **Hypertensive Urgency** ممنوع محاولة إنزال الضغط إلى `120/80` في الطوارئ خلال ساعة (مثل استخدام كبسول نيفيديبين تحت اللسان الممنوع عالمياً) لأن الهبوط المفاجئ يسبب نقص تروية للمخ والكلى والقلب (`Watershed Stroke / MI`).
- الهدف في الـ Urgency هو خفض تدريجي لا يتجاوز **25% خلال أول 24 ساعة** باستخدام أدوية فموية مثل [[drug:amlodipine]] أو استئناف العلاج المزمن والمتابعة القريبة.
