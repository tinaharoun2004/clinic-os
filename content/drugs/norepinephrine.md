---
id: norepinephrine
type: drug
generic_name: Norepinephrine (Noradrenaline)
arabic_name: نورإبينفرين (نورأدرينالين — رافع للضغط)
drug_class: "Cardio / ICU — First-Line Vasopressor (Alpha-1 > Beta-1)"
search_aliases:
  - ليفوفيد
  - نورأدرينالين
  - نورادرينالين
  - رافع ضغط
  - صدمة تسممية
  - levophed
  - noradrenaline
  - vasopressor
egyptian_brands:
  - name: Levophed
    arabic: ليفوفيد
    is_primary: true
  - name: Noradrenaline
    arabic: نورأدرينالين أمبول
formulations:
  - form: ampoule
    label: Ampoule 4mg / 4ml (1mg/ml)
    strength_mg: 4
    volume_ml: 4
    mg_per_ml: 1
    allowed_routes: [IV_infusion]
    forbidden_routes:
      - route: IV_bolus
        severity: fatal
        reason: ممنوع الحقن الوريدي المباشر (IV Bolus) أو العضل — يُعطى فقط بالتنقيط المستمر المضبوط (Syringe Pump) مع مراقبة الضغط والـ ECG.
iv_compatibility:
  ns_09: true
  ringer: false
  notes: "يُخفف ويفضّل في D5W (جلوكوز 5%) أو NS 0.9% عبر سرنجة آلية (Syringe Pump) في خط مركزي (Central Line) — أو كانيولا طرفية كبيرة مؤقتاً أثناء النقل للرعاية مع فحص مكان الحقن باستمرار لتفادي النخر (Extravasation)."
dosing:
  adult:
    standard: Start 0.05–0.1 mcg/kg/min IV infusion via pump; titrate every 2–5 min to target MAP ≥ 65 mmHg (typical range 0.05–1.0 mcg/kg/min).
  pediatric:
    allowed: true
    notes: 0.05–0.1 mcg/kg/min بالتنقيط المستمر في الرعاية المركزة للأطفال (PICU) وتُعاير حتى استقرار الضغط.
safety_flags:
  asthma:
    status: safe
  renal_impairment:
    status: safe
  peptic_ulcer:
    status: safe
  pregnancy:
    status: caution
    reason: يُستخدم لإنقاذ حياة الأم في الصدمة الشديدة رغم احتمالية تقليل التروية المشيمية.
  elderly:
    status: caution
    reason: راقب تروية الأطراف والـ ECG وتجنّب ارتفاع الضغط المفرط؛ استهدف MAP ≥ 65 mmHg.
  glaucoma_bph:
    status: safe
  pediatric:
    status: caution
    reason: يُستخدم في بيئة رعاية مركزة (PICU) بمضخة معايرة دقيقة فقط.
common_side_effects:
  - effect: "Extravasation & local tissue necrosis (تسرّب ونخر الأنسجة)"
    management: استخدم Central Line بأسرع وقت؛ إذا حدث تسرّب أوقف الحقن فوراً واسحب من الكانيولا واحقن Phentolamine موضعياً إن توفر.
  - effect: "Arrhythmias & peripheral ischemia (اضطراب نظم القلب وبرودة الأطراف)"
    management: مراقبة ECG مستمرة وتعويض السوائل الناقصة بالتوازي.
tags: [cardio, vasopressor, sepsis, shock, er, icu]
---

## الخط الأول في الصدمة التسممية (`Septic Shock`)
- **متى نبدأه؟** إذا استمر هبوط الضغط (`MAP < 65 mmHg`) رغم إعطاء السوائل الوريدية المناسبة (أو مبكراً في مريض مسن لا يتحمل سوائل كثيرة خشية ارتشاح الرئة).
- **تحضير عملي شائع في مصر (Syringe Pump):**
  - `4 mg` (أمبول واحد) في `50 ml D5W` ← التركيز **`80 mcg/ml`**.
  - لا يُعطى أبداً كـ IV Bolus، ولا يُوقف فجأة (يُسحب بالتدريج عند استقرار الضغط).
