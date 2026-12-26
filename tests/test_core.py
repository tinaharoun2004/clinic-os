"""Offline unit and integrity test suite for Clinic OS."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clinic_core.build_bundle import compile_bundle
from clinic_core.graph_builder import build_clinical_graph
from clinic_core.normalizer import build_search_blob, normalize_text
from clinic_core.schema import SAFETY_FLAG_KEYS, validate_record


def _sample_safety_flags(**overrides):
    flags = {key: {"status": "safe"} for key in SAFETY_FLAG_KEYS}
    flags.update(overrides)
    return flags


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


class TestSchemaValidation:
    def test_valid_drug_passes(self):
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
            "safety_flags": _sample_safety_flags(),
            "common_side_effects": [{"effect": "Hepatotoxicity in overdose"}],
        }
        assert validate_record(rec, "drugs/paracetamol.md") == []

    def test_injectable_drug_requires_iv_compatibility(self):
        rec = {
            "id": "diclofenac",
            "type": "drug",
            "generic_name": "Diclofenac",
            "arabic_name": "ديكلوفيناك",
            "drug_class": "NSAID",
            "egyptian_brands": [{"name": "Voltaren"}],
            "formulations": [
                {
                    "form": "ampoule",
                    "label": "75mg / 3ml",
                    "allowed_routes": ["IM"],
                }
            ],
            "dosing": {
                "adult": {"standard": "75 mg IM"},
                "pediatric": {"allowed": True},
            },
            "safety_flags": _sample_safety_flags(
                asthma={"status": "contraindicated", "reason": "Triggers bronchospasm"}
            ),
            "common_side_effects": [{"effect": "GI irritation"}],
        }
        errors = validate_record(rec, "drugs/diclofenac.md")
        assert any("iv_compatibility" in e for e in errors)

    def test_contraindicated_flag_requires_reason(self):
        rec = {
            "id": "ketorolac",
            "type": "drug",
            "generic_name": "Ketorolac",
            "arabic_name": "كيتورولاك",
            "drug_class": "NSAID",
            "egyptian_brands": [{"name": "Ketolac"}],
            "formulations": [{"form": "tablet", "label": "10mg", "allowed_routes": ["PO"]}],
            "dosing": {"adult": {"standard": "10mg q6h"}, "pediatric": {"allowed": False}},
            "safety_flags": _sample_safety_flags(asthma={"status": "contraindicated"}),
            "common_side_effects": [{"effect": "GI bleeding"}],
        }
        errors = validate_record(rec, "drugs/ketorolac.md")
        assert any("requires a 'reason'" in e for e in errors)

    def test_invalid_slug_rejected(self):
        rec = {"id": "Bad-ID!", "type": "pearl", "title_en": "X", "title_ar": "س", "summary": "S", "severity": "info"}
        errors = validate_record(rec)
        assert any("snake_case" in e for e in errors)


class TestGraphAndBundleCompiler:
    def _seed_mini_content(self, content_dir: Path) -> None:
        _write_md(
            content_dir / "drugs" / "paracetamol.md",
            """
id: paracetamol
type: drug
generic_name: Paracetamol
arabic_name: باراسيتامول
drug_class: Analgesic / Antipyretic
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
common_side_effects:
  - effect: "Hepatotoxicity in overdose"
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
common_side_effects:
  - effect: "Gastric irritation"
related_pearls: [triple_shot_ban]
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
            content_dir / "diseases" / "febrile_asthma.md",
            """
id: febrile_asthma
type: disease
title_en: Fever in Asthmatic Child
title_ar: الحرارة في طفل حساسية الصدر
specialty: [pediatrics]
setting: [outpatient]
clinical_picture: ["Fever with wheezing or asthma history"]
red_flags: ["SpO2 < 92%"]
protocols:
  er: []
  outpatient:
    - step_order: 1
      drug_id: paracetamol
      clinical_note: "15 mg/kg/dose q6-8h PRN"
""",
        )

        _write_md(
            content_dir / "cases" / "peds_case_1.md",
            """
id: peds_case_1
type: case
subtype: clinical_case
title_en: 10y Asthmatic Child with Fever
title_ar: طفل 10 سنوات حساسية صدر وحرارة
presentation: "Dry cough + fever 39C"
assessment: "Likely atypical pneumonia"
linked_diseases: [febrile_asthma]
prescription:
  - drug_id: paracetamol
    dose_note: "450mg (14ml) q6-8h PRN"
""",
        )

    def test_bidirectional_backlinks_and_bundle_compile(self, tmp_path: Path):
        cdir = tmp_path / "content"
        odir = tmp_path / "out"
        self._seed_mini_content(cdir)

        bundle, meta = compile_bundle(cdir, odir)
        assert meta["counts"]["drugs"] == 2
        assert meta["counts"]["diseases"] == 1
        assert meta["counts"]["cases"] == 1
        assert meta["counts"]["pearls"] == 1

        para_links = bundle["drugs"]["paracetamol"]["backlinks"]
        assert any(d["id"] == "febrile_asthma" for d in para_links["diseases"])
        assert any(c["id"] == "peds_case_1" for c in para_links["cases"])
        assert any(a["id"] == "diclofenac" for a in para_links["alternative_for"])

        diclo_links = bundle["drugs"]["diclofenac"]["backlinks"]
        assert any(p["id"] == "triple_shot_ban" for p in diclo_links["pearls"])

        bundle_file = odir / "clinic_bundle.json"
        meta_file = odir / "meta.json"
        assert bundle_file.exists() and meta_file.exists()
        loaded = json.loads(bundle_file.read_text(encoding="utf-8"))
        assert loaded["meta"]["bundle_hash"] == meta["bundle_hash"]

    def test_broken_drug_reference_fails_build(self, tmp_path: Path):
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
protocols:
  er:
    - drug_id: nonexistent_drug
  outpatient: []
""",
        )
        _, errors = build_clinical_graph(cdir)
        assert any("nonexistent_drug" in e for e in errors)


def test_live_repository_content_integrity():
    """Validate the real content/ tree once medical files are added."""
    content_dir = Path("content")
    md_files = list(content_dir.glob("*/*.md")) if content_dir.exists() else []
    if not md_files:
        pytest.skip("No content/*.md files added yet — will activate automatically in Phase 4.")

    graph, errors = build_clinical_graph(content_dir)
    assert errors == [], "Content validation errors:\n" + "\n".join(errors)
    assert len(graph["drugs"]) > 0
    assert len(graph["search_index"]) > 0
