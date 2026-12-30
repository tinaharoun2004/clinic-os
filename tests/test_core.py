"""Offline unit and integrity test suite for Clinic OS v2.0."""

from __future__ import annotations

import gzip
import json
import zipfile
from pathlib import Path

import pytest

from clinic_core.build_bundle import compile_bundle
from clinic_core.graph_builder import build_clinical_graph
from clinic_core.market_enricher import canonicalize_active, detect_dosage_form
from clinic_core.normalizer import build_search_blob, normalize_text
from clinic_core.schema import (
    CORE_SAFETY_FLAG_KEYS,
    SAFETY_FLAG_KEYS,
    V2_SAFETY_FLAG_KEYS,
    collect_v2_warnings,
    validate_record,
)


def _sample_safety_flags(include_v2: bool = True, **overrides):
    keys = SAFETY_FLAG_KEYS if include_v2 else CORE_SAFETY_FLAG_KEYS
    flags = {key: {"status": "safe"} for key in keys}
    flags.update(overrides)
    return flags


def _sample_sources():
    return [
        {
            "reference": "WHO Hospital Care for Children / EDA Leaflet",
            "edition_or_year": "2nd Ed / 2026",
            "section_or_page": "Appendix 2",
            "verified_date": "2026-12-27",
        }
    ]


def _write_md(path: Path, frontmatter: str, body: str = "") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"---\n{frontmatter.strip()}\n---\n{body}\n", encoding="utf-8")


class TestNormalizer:
    def test_arabic_and_english_normalization(self):
        assert normalize_text("أدوية حساسية الصدر — فولتارين!") == "ادويه حساسيه الصدر فولتارين"
        assert normalize_text("إلتهاب رئوي ى ة آ أ إ") == "التهاب ريوي ي ه ا ا ا"
        assert normalize_text("  Voltaren 75mg/3ml  ") == "voltaren 75mg 3ml"
        assert normalize_text(None) == ""

    def test_build_search_blob_deduplicates(self):
        blob = build_search_blob(["Fevadol", "fevadol", ["فيفادول", "باراسيتامول"], {"x": "فيفادول"}])
        parts = blob.split(" | ")
        assert parts == ["fevadol", "فيفادول", "باراسيتامول"]

    def test_market_active_canonicalizer_and_dosage_forms(self):
        assert canonicalize_active("Tiemonium Methylsulphate") == "tiemonium methylsulfate"
        assert detect_dosage_form("Pulmicort 0.5mg Respules Nebulizer") == "Nebulizer / Inhaler / Spray"
        assert detect_dosage_form("Normal Saline 0.9% IV Infusion 500ml") == "IV Solution / Infusion"
        assert detect_dosage_form("Voltaren 75mg/3ml 3 Amp") == "Injection"


class TestSchemaValidation:
    def test_valid_v1_drug_remains_backward_compatible(self):
        rec = {
            "id": "paracetamol",
            "type": "drug",
            "generic_name": "Paracetamol",
            "arabic_name": "باراسيتامول",
            "drug_class": "Analgesic / Antipyretic",
            "egyptian_brands": [{"name": "Fevadol", "arabic": "فيفادول"}],
            "formulations": [
                {
                    "form": "syrup",
                    "label": "Syrup 160mg / 5ml",
                    "strength_mg": 160,
                    "volume_ml": 5,
                    "mg_per_ml": 32,
                    "allowed_routes": ["PO"],
                }
            ],
            "dosing": {
                "adult": {"standard": "500-1000 mg q6h (max 4g/day)"},
                "pediatric": {"allowed": True, "mg_per_kg_dose": 15},
            },
            "safety_flags": _sample_safety_flags(include_v2=False),
            "common_side_effects": [{"effect": "Hepatotoxicity in overdose"}],
        }
        assert validate_record(rec, "drugs/paracetamol.md", strict_v2=False) == []
        # Warnings flag missing v2 metadata without failing legacy files
        warnings = collect_v2_warnings(rec, "drugs/paracetamol.md")
        assert any("sources" in w for w in warnings)
        assert any("diabetes" in w for w in warnings)
        assert any("hypertension" in w for w in warnings)

        # In strict v2 mode, missing sources / diabetes / hypertension fail hard
        strict_errors = validate_record(rec, "drugs/paracetamol.md", strict_v2=True)
        assert any("sources" in e for e in strict_errors)
        assert any("diabetes" in e for e in strict_errors)
        assert any("hypertension" in e for e in strict_errors)

    def test_valid_v2_drug_passes_strict_mode(self):
        rec = {
            "id": "diclofenac",
            "type": "drug",
            "generic_name": "Diclofenac Sodium",
            "arabic_name": "ديكلوفيناك صوديوم",
            "drug_class": "NSAID",
            "mechanism_of_action": "Non-selective COX-1 and COX-2 inhibitor reducing prostaglandin synthesis.",
            "indications": ["Acute renal colic", "Osteoarthritis flare", "Post-operative pain"],
            "storage_guidelines": [{"note": "Store below 30C protected from light."}],
            "egyptian_brands": [{"name": "Voltaren", "arabic": "فولتارين", "is_primary": True}],
            "formulations": [
                {
                    "form": "ampoule",
                    "label": "Ampoule 75mg / 3ml",
                    "strength_mg": 75,
                    "volume_ml": 3,
                    "mg_per_ml": 25,
                    "allowed_routes": ["IM"],
                }
            ],
            "iv_compatibility": {"ns_09": False, "ringer": False, "notes": "Deep IM only."},
            "dosing": {
                "adult": {"standard": "75 mg IM q12h max 2 days", "max_daily_mg": 150, "max_duration_days": 2},
                "pediatric": {
                    "allowed": True,
                    "weight_age_bands": [
                        {
                            "min_weight_kg": 10,
                            "max_weight_kg": 40,
                            "min_age_months": 12,
                            "max_age_months": 144,
                            "dose_value": 1,
                            "dose_unit": "mg",
                            "rule": "mg/kg",
                        }
                    ],
                },
            },
            "default_prescription": {
                "dose_value": 50,
                "dose_unit": "mg",
                "frequency": 2,
                "period": 1,
                "period_unit": "d",
                "duration_value": 5,
                "duration_unit": "d",
                "route": "PO",
                "patient_instruction": "قرص بعد الأكل مرتين يومياً لمدة 5 أيام",
            },
            "safety_flags": _sample_safety_flags(
                include_v2=True,
                hypertension={"status": "caution", "reason": "NSAIDs raise BP and blunt antihypertensives."},
                diabetes={"status": "caution", "reason": "Higher baseline nephropathy risk with NSAIDs."},
            ),
            "common_side_effects": [{"effect": "GI irritation"}],
            "sources": _sample_sources(),
        }
        assert validate_record(rec, "drugs/diclofenac.md", strict_v2=True) == []

    def test_injectable_drug_requires_iv_compatibility(self):
        rec = {
            "id": "diclofenac",
            "type": "drug",
            "generic_name": "Diclofenac",
            "arabic_name": "ديكلوفيناك",
            "drug_class": "NSAID",
            "egyptian_brands": [{"name": "Voltaren"}],
            "formulations": [{"form": "ampoule", "label": "75mg / 3ml", "allowed_routes": ["IM"]}],
            "dosing": {"adult": {"standard": "75 mg IM"}, "pediatric": {"allowed": True}},
            "safety_flags": _sample_safety_flags(
                asthma={"status": "contraindicated", "reason": "Triggers bronchospasm"}
            ),
            "common_side_effects": [{"effect": "GI irritation"}],
        }
        errors = validate_record(rec, "drugs/diclofenac.md")
        assert any("iv_compatibility" in e for e in errors)

    def test_contraindicated_v2_flag_requires_reason(self):
        rec = {
            "id": "ketorolac",
            "type": "drug",
            "generic_name": "Ketorolac",
            "arabic_name": "كيتورولاك",
            "drug_class": "NSAID",
            "egyptian_brands": [{"name": "Ketolac"}],
            "formulations": [{"form": "tablet", "label": "10mg", "allowed_routes": ["PO"]}],
            "dosing": {"adult": {"standard": "10mg q6h"}, "pediatric": {"allowed": False}},
            "safety_flags": _sample_safety_flags(hypertension={"status": "contraindicated"}),
            "common_side_effects": [{"effect": "GI bleeding"}],
        }
        errors = validate_record(rec, "drugs/ketorolac.md")
        assert any("hypertension" in e and "requires a 'reason'" in e for e in errors)

    def test_dosage_instruction_requires_duration_unless_prn_or_chronic(self):
        rec = {
            "id": "osteoarthritis",
            "type": "disease",
            "title_en": "Knee Osteoarthritis",
            "title_ar": "خشونة الركبة",
            "definition": "Degenerative joint disease of articular cartilage.",
            "specialty": ["orthopedics", "internal_medicine"],
            "setting": ["outpatient"],
            "clinical_features": [
                {"group": "Typical", "features": ["Activity-related knee pain", "Morning stiffness < 30 min"]}
            ],
            "red_flags": ["Hot swollen joint with fever (rule out septic arthritis)"],
            "protocols": {
                "outpatient": [
                    {
                        "step_order": 1,
                        "line": "first_line",
                        "priority": "routine",
                        "drug_id": "paracetamol",
                        "dosage_instruction": {
                            "dose_value": 1000,
                            "dose_unit": "mg",
                            "frequency": 3,
                            "period": 1,
                            "period_unit": "d",
                        },
                    }
                ]
            },
            "sources": _sample_sources(),
        }
        errors = validate_record(rec, "diseases/osteoarthritis.md", strict_v2=True)
        assert any("without duration" in e for e in errors)

        # Adding as_needed: True makes it pass
        rec["protocols"]["outpatient"][0]["dosage_instruction"]["as_needed"] = True
        rec["protocols"]["outpatient"][0]["dosage_instruction"]["as_needed_for"] = "Knee pain"
        assert validate_record(rec, "diseases/osteoarthritis.md", strict_v2=True) == []

    def test_invalid_slug_rejected(self):
        rec = {"id": "Bad-ID!", "type": "pearl", "title_en": "X", "title_ar": "س", "summary": "S", "severity": "info"}
        errors = validate_record(rec)
        assert any("snake_case" in e for e in errors)

    def test_drug_guided_selector_taxonomy_validation(self):
        rec = {
            "id": "paracetamol",
            "type": "drug",
            "generic_name": "Paracetamol",
            "arabic_name": "باراسيتامول",
            "drug_class": "Analgesic",
            "category": "invalid_cat",
            "potency": "mega_strong",
            "egyptian_brands": [{"name": "Panadol"}],
            "formulations": [{"form": "tablet", "label": "500mg", "allowed_routes": ["PO"]}],
            "dosing": {"adult": {"standard": "1g q6h"}, "pediatric": {"allowed": True}},
            "safety_flags": _sample_safety_flags(include_v2=True),
            "common_side_effects": [{"effect": "Hepatotoxicity"}],
            "sources": _sample_sources(),
        }
        errs = validate_record(rec, "drugs/analgesics.yaml[0]", strict_v2=True)
        assert any("category" in e for e in errs)
        assert any("potency" in e for e in errs)

        rec["category"] = "analgesics"
        rec["subclass"] = "Non-NSAID"
        rec["potency"] = "weak"
        assert validate_record(rec, "drugs/analgesics.yaml[0]", strict_v2=True) == []

    def test_v2_safety_keys_include_diabetes_and_hypertension(self):
        assert "diabetes" in V2_SAFETY_FLAG_KEYS
        assert "hypertension" in V2_SAFETY_FLAG_KEYS
        assert len(SAFETY_FLAG_KEYS) == 9


class TestGraphMarketAndBundleCompiler:
    def _seed_mini_content(self, content_dir: Path) -> None:
        _write_md(
            content_dir / "drugs" / "paracetamol.md",
            """
id: paracetamol
type: drug
generic_name: Paracetamol (Acetaminophen)
arabic_name: باراسيتامول
drug_class: Analgesic / Antipyretic
mechanism_of_action: "Central COX inhibition lowering prostaglandin synthesis in CNS."
indications: ["Fever", "Mild-to-moderate pain", "Osteoarthritis analgesia"]
egyptian_brands:
  - name: Fevadol
    arabic: فيفادول
formulations:
  - form: syrup
    label: "Syrup 160mg / 5ml"
    strength_mg: 160
    volume_ml: 5
    mg_per_ml: 32
    allowed_routes: [PO]
dosing:
  adult:
    standard: "500-1000mg PO q6h"
  pediatric:
    allowed: true
    mg_per_kg_dose: 15
safety_flags:
  asthma: { status: safe }
  renal_impairment: { status: safe }
  peptic_ulcer: { status: safe }
  pregnancy: { status: safe }
  elderly: { status: safe }
  glaucoma_bph: { status: safe }
  pediatric: { status: safe }
  diabetes: { status: safe }
  hypertension: { status: safe }
common_side_effects:
  - effect: "Hepatotoxicity in overdose"
sources:
  - reference: "WHO Hospital Care for Children"
    edition_or_year: "2nd Ed"
    section_or_page: "Appendix 2"
    verified_date: "2026-12-27"
""",
            "Safe first-line antipyretic.",
        )

        _write_md(
            content_dir / "drugs" / "diclofenac.md",
            """
id: diclofenac
type: drug
generic_name: Diclofenac Sodium
arabic_name: ديكلوفيناك صوديوم
drug_class: NSAID
egyptian_brands:
  - name: Voltaren
    arabic: فولتارين
formulations:
  - form: ampoule
    label: "Ampoule 75mg / 3ml"
    strength_mg: 75
    volume_ml: 3
    mg_per_ml: 25
    allowed_routes: [IM]
    forbidden_routes:
      - route: IV_bolus
        severity: fatal
        reason: "No IV bolus"
iv_compatibility:
  ns_09: false
  ringer: false
  notes: "Deep IM only"
dosing:
  adult:
    standard: "75mg IM q12h"
    max_duration_days: 2
  pediatric:
    allowed: true
safety_flags:
  asthma:
    status: contraindicated
    reason: "Bronchospasm risk"
    safe_alternatives: [paracetamol]
  renal_impairment:
    status: contraindicated
    reason: "AKI risk"
    safe_alternatives: [paracetamol]
  peptic_ulcer:
    status: contraindicated
    reason: "GI bleed"
    safe_alternatives: [paracetamol]
  pregnancy:
    status: contraindicated
    reason: "Ductus closure"
    safe_alternatives: [paracetamol]
  elderly:
    status: caution
    reason: "Renal and GI risk"
    safe_alternatives: [paracetamol]
  glaucoma_bph: { status: safe }
  pediatric: { status: caution, reason: "Use weight-based dosing carefully" }
  diabetes: { status: caution, reason: "Nephropathy risk in diabetic patients." }
  hypertension: { status: caution, reason: "Elevates BP and reduces antihypertensive efficacy." }
common_side_effects:
  - effect: "Gastric irritation"
related_pearls: [triple_shot_ban]
sources:
  - reference: "MSF Essential Drugs"
    edition_or_year: "2026"
    verified_date: "2026-12-27"
""",
            "Avoid in asthma and AKI.",
        )

        _write_md(
            content_dir / "pearls" / "triple_shot_ban.md",
            """
id: triple_shot_ban
type: pearl
title_en: Ban on Triple Cold Injection
title_ar: خطورة الحقنة الثلاثية للبرد
severity: critical
summary: "Never administer antibiotic + dexamethasone + NSAID cocktail."
linked_drugs: [diclofenac]
""",
            "Refer to [[drug:diclofenac]].",
        )

        _write_md(
            content_dir / "diseases" / "osteoarthritis.md",
            """
id: osteoarthritis
type: disease
title_en: Osteoarthritis
title_ar: خشونة المفاصل والركبة
icd11: "FA01"
definition: "Chronic degenerative joint disorder characterized by articular cartilage breakdown."
specialty: [orthopedics, internal_medicine]
setting: [outpatient]
clinical_features:
  - group: Typical
    features: ["Use-related knee pain", "Brief morning stiffness < 30 min"]
red_flags: ["Acute hot swollen joint with fever (rule out septic arthritis)"]
treatment_plan:
  goals: ["Relieve pain", "Preserve mobility"]
  non_drug: ["Weight reduction", "Quadriceps strengthening exercises"]
  supportive_measures: ["Knee brace if unstable"]
surgical_treatment:
  indications: ["Refractory disabling pain with radiographic bone-on-bone narrowing"]
  procedures: ["Total knee arthroplasty (TKA)"]
do_not_prescribe:
  - drug_id: diclofenac
    reason: "Avoid systemic NSAIDs in elderly/HTN/CKD/PUD patients."
complications: ["Chronic mobility loss", "Joint deformity"]
prevention: ["Maintain healthy BMI", "Avoid deep squatting"]
protocols:
  outpatient:
    - step_order: 1
      line: first_line
      priority: routine
      drug_id: paracetamol
      dosage_instruction:
        dose_value: 1000
        dose_unit: mg
        frequency: 3
        period: 1
        period_unit: d
        as_needed: true
        as_needed_for: "Knee pain"
        patient_instruction: "قرصان (1000 مجم) عند اللزوم حتى 3 مرات يومياً"
      clinical_note: "First-line systemic analgesic when NSAIDs are contraindicated."
sources:
  - reference: "NICE Osteoarthritis Guideline"
    edition_or_year: "NG226"
    verified_date: "2026-12-27"
""",
        )

        _write_md(
            content_dir / "cases" / "oa_case_1.md",
            """
id: oa_case_1
type: case
subtype: clinical_case
title_en: 62yo Hypertensive Diabetic Female with Knee OA
title_ar: مريضة 62 سنة ضغط وسكر بخشونة ركبة
patient:
  age: "62 years"
  safety_flags: [hypertension, diabetes]
presentation: "Chronic bilateral knee pain worse on stairs"
assessment: "Symptomatic knee osteoarthritis with HTN and DM"
linked_diseases: [osteoarthritis]
prescription:
  - drug_id: paracetamol
    dose_note: "1000 mg PRN up to TID"
""",
        )

    def _seed_mini_catalog(self, catalog_dir: Path) -> None:
        catalog_dir.mkdir(parents=True, exist_ok=True)
        (catalog_dir / "disease_catalog.json").write_text(
            json.dumps(
                {
                    "meta": {"unique_condition_count": 2},
                    "conditions": [
                        {"name": "Osteoarthritis", "slug": "osteoarthritis", "status": "planned"},
                        {"name": "Acute Otitis Media", "slug": "acute_otitis_media", "status": "planned"},
                    ],
                }
            ),
            encoding="utf-8",
        )
        (catalog_dir / "active_ingredients_top100.json").write_text(
            json.dumps(
                {
                    "active_ingredients": [
                        {
                            "active_ingredient": "diclofenac sodium",
                            "egyptian_products_count": 110,
                            "available_forms": ["Injection", "Tablet / Capsule"],
                        },
                        {
                            "active_ingredient": "amoxicillin + clavulanic acid",
                            "egyptian_products_count": 122,
                            "available_forms": ["Tablet / Capsule"],
                        },
                    ]
                }
            ),
            encoding="utf-8",
        )
        market_payload = {
            "meta": {"snapshot_date": "2026-12-27"},
            "records": [
                [1, "voltaren 50mg 20 tab", "فولتارين 50 مجم", "diclofenac sodium", "Tablet / Capsule", "novartis", "48", "nsaid"],
                [2, "declophen 75mg 3 amp", "ديكلوفين 75 مجم", "diclofenac sodium", "Injection", "pharco", "24", "nsaid"],
                [3, "abimol 500mg 20 tab", "ابيمول 500 مجم", "paracetamol(acetaminophen)", "Tablet / Capsule", "gsk", "24", "analgesic"],
                [4, "panadol extra 24 tab", "بنادول اكسترا", "caffeine+paracetamol", "Tablet / Capsule", "gsk", "45", "analgesic"],
            ],
        }
        with gzip.open(catalog_dir / "eg_drugs_compact.json.gz", "wt", encoding="utf-8") as fh:
            json.dump(market_payload, fh, ensure_ascii=False)

    def test_v2_graph_market_enrichment_roadmap_and_bundle(self, tmp_path: Path):
        cdir = tmp_path / "content"
        catdir = tmp_path / "catalog"
        odir = tmp_path / "out"
        self._seed_mini_content(cdir)
        self._seed_mini_catalog(catdir)

        bundle, meta = compile_bundle(cdir, odir, catalog_dir=catdir, strict_v2=True)
        assert meta["schema_version"] == "2.3.0"
        assert meta["counts"]["drugs"] == 2
        assert meta["counts"]["diseases"] == 1
        assert meta["counts"]["market_drugs"] == 4
        assert meta["counts"]["roadmap_diseases_total"] == 2
        assert meta["counts"]["roadmap_diseases_ready"] == 1
        assert meta["v2_warnings_count"] == 0

        # Check do_not_prescribe backlink on diclofenac
        diclo_bl = bundle["drugs"]["diclofenac"]["backlinks"]
        assert any(d["id"] == "osteoarthritis" for d in diclo_bl["avoid_in_diseases"])

        # Check Egyptian market enrichment (single-ingredient matches only; excludes caffeine+paracetamol combo)
        diclo_mkt = bundle["drugs"]["diclofenac"]["market_alternatives"]
        assert diclo_mkt["total_count"] == 2
        assert diclo_mkt["items"][0]["name"] == "declophen 75mg 3 amp"  # sorted cheapest first

        para_mkt = bundle["drugs"]["paracetamol"]["market_alternatives"]
        assert para_mkt["total_count"] == 1
        assert para_mkt["items"][0]["name"] == "abimol 500mg 20 tab"

        # Check eg_market.json exported for IndexedDB
        market_file = odir / "eg_market.json"
        assert market_file.exists()
        market_json = json.loads(market_file.read_text(encoding="utf-8"))
        assert len(market_json["records"]) == 4
        assert market_json["active_to_drug_id"]["diclofenac sodium"] == "diclofenac"
        assert market_json["active_to_drug_id"]["paracetamol"] == "paracetamol"

        # Check roadmap auto-matching
        rm_diseases = {x["slug"]: x for x in bundle["roadmap"]["diseases"]}
        assert rm_diseases["osteoarthritis"]["status"] == "ready"
        assert rm_diseases["acute_otitis_media"]["status"] == "planned"

        rm_actives = {x["active_ingredient"]: x for x in bundle["roadmap"]["top_actives"]}
        assert rm_actives["diclofenac sodium"]["status"] == "ready"
        assert rm_actives["diclofenac sodium"]["linked_drug_id"] == "diclofenac"
        assert rm_actives["amoxicillin + clavulanic acid"]["status"] == "planned"

    def test_yaml_specialty_pack_supersedes_legacy_md_and_catches_pack_dups(self, tmp_path: Path):
        cdir = tmp_path / "content"
        catdir = tmp_path / "catalog"
        odir = tmp_path / "out"
        self._seed_mini_content(cdir)
        self._seed_mini_catalog(catdir)

        (cdir / "drugs" / "analgesics.yaml").write_text(
            """
pack_name: Analgesics Pack
pack_category: analgesics
records:
  - id: paracetamol
    type: drug
    generic_name: Paracetamol (Upgraded via Pack)
    arabic_name: باراسيتامول
    drug_class: Analgesic / Antipyretic
    subclass: Non-NSAID
    potency: weak
    egyptian_brands:
      - name: Panadol
        arabic: بنادول
    formulations:
      - form: tablet
        label: Tablet 500mg
        strength_mg: 500
        allowed_routes: [PO]
    dosing:
      adult:
        standard: "1000 mg PO q6h PRN"
      pediatric:
        allowed: true
        mg_per_kg_dose: 15
    safety_flags:
      asthma: { status: safe }
      renal_impairment: { status: safe }
      peptic_ulcer: { status: safe }
      pregnancy: { status: safe }
      elderly: { status: safe }
      glaucoma_bph: { status: safe }
      pediatric: { status: safe }
      diabetes: { status: safe }
      hypertension: { status: safe }
    common_side_effects:
      - effect: "Hepatotoxicity in overdose"
    sources:
      - reference: "WHO"
        edition_or_year: "2026"
        verified_date: "2026-12-27"
""",
            encoding="utf-8",
        )

        market_10 = {
            "meta": {"snapshot_date": "2026-12-27"},
            "records": [
                [1, "voltaren 50mg 20 tab", "فولتارين", "diclofenac sodium", "Tablet / Capsule", "novartis", "48", "nsaid", "analgesics", "acetic acid"],
                [2, "klavox 1gm 14 tab", "كلافوكس", "amoxicillin+clavulanic acid", "Tablet / Capsule", "spimaco", "75", "antibiotic", "antibiotics", "penicillin"],
            ],
        }
        with gzip.open(catdir / "eg_drugs_compact.json.gz", "wt", encoding="utf-8") as fh:
            json.dump(market_10, fh, ensure_ascii=False)

        bundle, meta = compile_bundle(cdir, odir, catalog_dir=catdir, strict_v2=True)
        assert meta["counts"]["drugs"] == 2
        assert bundle["drugs"]["paracetamol"]["generic_name"] == "Paracetamol (Upgraded via Pack)"
        assert bundle["drugs"]["paracetamol"]["category"] == "analgesics"
        assert bundle["drugs"]["paracetamol"]["potency"] == "weak"

        mkt_json = json.loads((odir / "eg_market.json").read_text(encoding="utf-8"))
        assert mkt_json["meta"]["family_counts"]["analgesics"] == 1
        assert mkt_json["meta"]["family_counts"]["antibiotics"] == 1
        assert mkt_json["records"][0][8] == "analgesics"

        (cdir / "drugs" / "dup_pack.yaml").write_text(
            """
records:
  - id: paracetamol
    type: drug
    generic_name: Dup
    arabic_name: مكرر
    drug_class: Analgesic
    egyptian_brands: [{ name: X }]
    formulations: [{ form: tablet, label: 500mg, allowed_routes: [PO] }]
    dosing: { adult: { standard: "500mg" }, pediatric: { allowed: true } }
    safety_flags:
      asthma: { status: safe }
      renal_impairment: { status: safe }
      peptic_ulcer: { status: safe }
      pregnancy: { status: safe }
      elderly: { status: safe }
      glaucoma_bph: { status: safe }
      pediatric: { status: safe }
    common_side_effects: [{ effect: "None" }]
""",
            encoding="utf-8",
        )
        _, dup_errors = build_clinical_graph(cdir)
        assert any("duplicate drug id 'paracetamol'" in e for e in dup_errors)

    def test_visual_atlas_zip_unpack_and_meta(self, tmp_path: Path):
        cdir = tmp_path / "content"
        catdir = tmp_path / "catalog"
        odir = tmp_path / "docs" / "data"
        self._seed_mini_content(cdir)
        self._seed_mini_catalog(catdir)

        atlas_zip = catdir / "visual_atlas_images.zip"
        with zipfile.ZipFile(atlas_zip, "w") as zf:
            zf.writestr(
                "visual_atlas.json",
                json.dumps({
                    "meta": {"total_unique_images": 1},
                    "items": [{"id": "atlas_001", "file": "atlas_001.webp", "title": "Test Box", "families": ["analgesics"]}],
                }),
            )
            zf.writestr("images/atlas_001.webp", b"RIFFxxxxWEBP")

        _, meta = compile_bundle(cdir, odir, catalog_dir=catdir, strict_v2=True)
        assert meta["counts"]["atlas_images"] == 1
        assert (odir / "visual_atlas.json").exists()
        assert (tmp_path / "docs" / "img" / "atlas" / "atlas_001.webp").read_bytes() == b"RIFFxxxxWEBP"


    def test_sa_stg_diseases_unpack_and_meta(self, tmp_path: Path):
        cdir = tmp_path / "content"
        catdir = tmp_path / "catalog"
        odir = tmp_path / "docs" / "data"
        self._seed_mini_content(cdir)
        self._seed_mini_catalog(catdir)

        mini_stg = {
            "meta": {
                "source": "South Africa NDoH STG/EML Test",
                "built_at": "2026-12-30",
            },
            "records": [
                {
                    "id": "sa_phc_17_1_1",
                    "pub": "phc",
                    "code": "17.1.1",
                    "chapter_num": 17,
                    "chapter_name": "Respiratory Conditions",
                    "specialty": "respiratory",
                    "is_hiv_tb": False,
                    "title": "Acute Exacerbation of Asthma",
                    "icd10": "J45",
                    "sections": {"description": "Acute asthma.", "medicine_treatment": "Salbutamol"},
                    "meds": [{"drug": "Salbutamol", "dose": "5mg", "route": "Nebulised"}],
                },
                {
                    "id": "sa_adult_2_8_2",
                    "pub": "adult",
                    "code": "2.8.2",
                    "chapter_num": 2,
                    "chapter_name": "Blood and Blood Forming Organs",
                    "specialty": "hematology_nutrition",
                    "is_hiv_tb": False,
                    "title": "Venous Thrombo-Embolism - Acute Treatment",
                    "icd10": "I82",
                    "sections": {"medicine_treatment": "Rivaroxaban 15mg BD"},
                    "meds": [{"drug": "Rivaroxaban", "dose": "15mg", "route": "Oral"}],
                },
                {
                    "id": "sa_phc_11_1",
                    "pub": "phc",
                    "code": "11.1",
                    "chapter_num": 11,
                    "chapter_name": "HIV and AIDS",
                    "specialty": "hiv_tb",
                    "is_hiv_tb": True,
                    "title": "Antiretroviral Therapy",
                    "icd10": "B20",
                    "sections": {"description": "ART regimen"},
                    "meds": [],
                },
            ],
        }
        with gzip.open(catdir / "sa_stg_diseases.json.gz", "wt", encoding="utf-8") as fh:
            json.dump(mini_stg, fh, ensure_ascii=False)

        _, meta = compile_bundle(cdir, odir, catalog_dir=catdir, strict_v2=True)
        assert meta["schema_version"] == "2.3.0"
        assert meta["counts"]["stg_diseases"] == 3
        assert meta["counts"]["stg_general_diseases"] == 2
        assert meta["stg"]["total_conditions"] == 3
        assert meta["stg"]["general_conditions"] == 2
        assert meta["stg"]["hiv_tb_conditions"] == 1
        assert meta["stg"]["by_level"] == {"phc": 1, "adult": 1, "paed": 0}
        assert len(meta["stg"]["stg_hash"]) == 12
        stg_out = odir / "sa_stg_diseases.json"
        assert stg_out.exists()
        parsed_out = json.loads(stg_out.read_text(encoding="utf-8"))
        assert len(parsed_out["records"]) == 3

    def test_broken_do_not_prescribe_drug_fails_build(self, tmp_path: Path):
        cdir = tmp_path / "content"
        self._seed_mini_content(cdir)
        _write_md(
            cdir / "diseases" / "broken.md",
            """
id: broken_protocol
type: disease
title_en: Broken
title_ar: بروتوكول مكسور
specialty: [er]
setting: [er]
clinical_picture: ["Test"]
red_flags: ["Test"]
do_not_prescribe:
  - drug_id: nonexistent_drug
    reason: "Should fail reference check"
protocols:
  er:
    - action: "Supportive care"
""",
        )
        _, errors = build_clinical_graph(cdir)
        assert any("nonexistent_drug" in e for e in errors)


def test_live_repository_content_integrity():
    """Validate the real content/ tree once medical files are added."""
    content_dir = Path("content")
    catalog_dir = Path("catalog")
    content_files = (list(content_dir.glob("*/*.md")) + list(content_dir.glob("*/*.yaml")) + list(content_dir.glob("*/*.yml"))) if content_dir.exists() else []
    if not content_files:
        pytest.skip("No content/*.md files added yet.")

    graph, errors = build_clinical_graph(
        content_dir,
        catalog_dir=catalog_dir if catalog_dir.exists() else None,
        strict_v2=False,
    )
    assert errors == [], "Content validation errors:\n" + "\n".join(errors)
    assert len(graph["drugs"]) > 0
    assert len(graph["search_index"]) > 0
    if (catalog_dir / "sa_stg_diseases.json.gz").exists():
        with gzip.open(catalog_dir / "sa_stg_diseases.json.gz", "rt", encoding="utf-8") as fh:
            stg_live = json.load(fh)
        assert isinstance(stg_live.get("records"), list)
        assert len(stg_live["records"]) >= 1000

