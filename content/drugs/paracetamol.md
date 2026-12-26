---
id: paracetamol
type: drug
generic_name: Paracetamol (Acetaminophen)
arabic_name: باراسيتامول (أسيتامينوفين)
drug_class: Analgesic / Antipyretic
search_aliases:
  - acetaminophen
  - فيفادول
  - بنادول
  - سيتال
  - ابيمول
  - بارامول
  - بيرفالجان
  - خافض حرارة
egyptian_brands:
  - name: Fevadol
    arabic: فيفادول
    is_primary: true
  - name: Panadol
    arabic: بنادول
  - name: Cetal
    arabic: سيتال
  - name: Abimol
    arabic: أبيمول
  - name: Paramol
    arabic: بارامول
  - name: Perfalgan
    arabic: بيرفالجان (محلول وريدي)
formulations:
  - form: syrup
    label: Syrup 160mg / 5ml (Fevadol)
    strength_mg: 160
    volume_ml: 5
    mg_per_ml: 32
    allowed_routes: [PO]
  - form: syrup
    label: Syrup 250mg / 5ml (Cetal / Paramol)
    strength_mg: 250
    volume_ml: 5
    mg_per_ml: 50
    allowed_routes: [PO]
  - form: tablet
    label: Tablet 500mg / 1000mg
    strength_mg: 500
    allowed_routes: [PO]
  - form: suppository
    label: Suppository 125mg / 250mg / 300mg
    allowed_routes: [PR]
  - form: infusion
    label: IV Infusion Vial 1000mg / 100ml (Perfalgan)
    strength_mg: 1000
    volume_ml: 100
    mg_per_ml: 10
    allowed_routes: [IV_infusion]
iv_compatibility:
  ns_09: true
  ringer: true
  notes: محلول وريدي جاهز (1000mg/100ml) يُعطى بالتنقيط خلال 15 دقيقة (IV Infusion over 15 min).
dosing:
  adult:
    standard: 500–1000 mg PO/IV every 6–8 hours PRN (Max 4000 mg/day; max 2000–3000 mg/day in liver disease or frail elderly).
    max_daily_mg: 4000
  pediatric:
    allowed: true
    mg_per_kg_dose: 15
    max_single_mg: 1000
    max_daily_mg: 4000
    notes: "15 مجم/كجم/جرعة كل 6–8 ساعات عند اللزوم (الحد الأقصى 60–75 مجم/كجم/اليوم). مثال لطفل 30 كجم: 450 مجم = 14 مللي من فيفادول 160 مجم/5 مللي."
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
    status: safe
common_side_effects:
  - effect: Hepatotoxicity (سمية كبدية عند تجاوز الجرعة القصوى)
    management: التأكد من عدم تكرار المادة الفعالة تحت أسماء تجارية مختلفة؛ الترياق في التسمم هو N-Acetylcysteine (NAC).
tags: [analgesic, antipyretic, pediatrics, er, outpatient, safe_first_line]
related_pearls: [mg_to_ml_rule]
---

## تنبيهات إكلينيكية مهمة في السوق المصري
- **خطر ازدواجية الجرعة:** نبّه الأهل دائماً أن **Fevadol و Cetal و Panadol و Abimol و Paramol** كلها نفس المادة الفعالة (باراسيتامول) — ممنوع الجمع بين اثنين منها في نفس التوقيت.
- **الخط الأول الآمن:** الخيار المفضّل لمرضى الربو وحساسية الصدر، القصور الكلوي (AKI/CKD)، قرحة المعدة، الحمل، وكبار السن.
- في مرضى تليف الكبد أو نقص الوزن الشديد (<50 كجم)، يُخفّض الحد الأقصى اليومي إلى `2000 mg/day`.
