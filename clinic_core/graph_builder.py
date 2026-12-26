"""Markdown+YAML loader, referential integrity checker, and bidirectional graph builder."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import yaml

from .normalizer import build_search_blob
from .schema import validate_record

FRONTMATTER_RE = re.compile(r"^---\s*\n(.*?)\n---\s*(?:\n(.*))?$", re.DOTALL)
WIKILINK_RE = re.compile(r"\[\[(drug|disease|case|pearl):([a-z0-9_]+)(?:\|[^\]]+)?\]\]")

FOLDER_TO_TYPE = {
    "drugs": "drug",
    "diseases": "disease",
    "cases": "case",
    "pearls": "pearl",
}


def parse_markdown_file(path: Path) -> tuple[dict[str, Any], str]:
    """Parse YAML frontmatter and Markdown body from a content file."""
    raw = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
    match = FRONTMATTER_RE.match(raw)
    if not match:
        raise ValueError(f"{path}: missing valid YAML frontmatter delimited by '---'.")
    fm_text, body = match.group(1), (match.group(2) or "").strip()
    data = yaml.safe_load(fm_text)
    if not isinstance(data, dict):
        raise ValueError(f"{path}: frontmatter must parse into a YAML mapping.")
    return data, body


def load_content_tree(content_dir: Path) -> tuple[dict[str, dict[str, dict[str, Any]]], list[str]]:
    """Load and validate all content records grouped by bucket ('drugs', 'diseases', 'cases', 'pearls')."""
    buckets: dict[str, dict[str, dict[str, Any]]] = {
        "drugs": {},
        "diseases": {},
        "cases": {},
        "pearls": {},
    }
    errors: list[str] = []

    if not content_dir.exists():
        return buckets, [f"Content directory not found: {content_dir}"]

    for folder, expected_type in FOLDER_TO_TYPE.items():
        sub = content_dir / folder
        if not sub.exists():
            continue
        for md_path in sorted(sub.glob("*.md")):
            if md_path.name.startswith("_") or md_path.name.lower() == "readme.md":
                continue
            rel = str(md_path.relative_to(content_dir))
            try:
                record, body = parse_markdown_file(md_path)
            except Exception as exc:
                errors.append(f"{rel}: failed to parse frontmatter ({exc}).")
                continue

            if record.get("type") != expected_type:
                errors.append(
                    f"{rel}: located in '{folder}/' so type must be '{expected_type}' "
                    f"(got {record.get('type')!r})."
                )

            schema_errors = validate_record(record, source=rel)
            errors.extend(schema_errors)

            rec_id = record.get("id")
            if isinstance(rec_id, str) and rec_id:
                if rec_id in buckets[folder]:
                    errors.append(f"{rel}: duplicate {expected_type} id '{rec_id}'.")
                else:
                    record = dict(record)
                    record["body_md"] = body
                    record["source_file"] = rel
                    buckets[folder][rec_id] = record

    return buckets, errors


def _add_unique(target_list: list[dict[str, Any]], item: dict[str, Any]) -> None:
    key = (item.get("id"), item.get("context", ""))
    for existing in target_list:
        if (existing.get("id"), existing.get("context", "")) == key:
            return
    target_list.append(item)


def build_clinical_graph(content_dir: Path) -> tuple[dict[str, Any], list[str]]:
    """Load records, verify all cross-links, attach backlinks, and build search index."""
    buckets, errors = load_content_tree(content_dir)

    drugs = buckets["drugs"]
    diseases = buckets["diseases"]
    cases = buckets["cases"]
    pearls = buckets["pearls"]

    type_to_store = {
        "drug": drugs,
        "disease": diseases,
        "case": cases,
        "pearl": pearls,
    }

    # Initialize backlinks structures
    for d in drugs.values():
        d["backlinks"] = {
            "diseases": [],
            "cases": [],
            "pearls": [],
            "alternative_for": [],
        }
    for dis in diseases.values():
        dis["backlinks"] = {"cases": [], "pearls": []}
    for p in pearls.values():
        p["backlinks"] = {"drugs": [], "diseases": [], "cases": []}

    def _check_ref(ref_type: str, ref_id: str, owner: str, field: str) -> bool:
        if ref_id not in type_to_store[ref_type]:
            errors.append(
                f"{owner}: broken {ref_type} reference '{ref_id}' in '{field}'."
            )
            return False
        return True

    # 1. Drug -> safe_alternatives & related_pearls
    for drug_id, drug in drugs.items():
        src = drug["source_file"]
        for flag_key, flag_info in (drug.get("safety_flags") or {}).items():
            for alt_id in flag_info.get("safe_alternatives") or []:
                if _check_ref("drug", alt_id, src, f"safety_flags.{flag_key}.safe_alternatives"):
                    _add_unique(
                        drugs[alt_id]["backlinks"]["alternative_for"],
                        {
                            "id": drug_id,
                            "title_en": drug["generic_name"],
                            "title_ar": drug["arabic_name"],
                            "context": flag_key,
                        },
                    )
        for pearl_id in drug.get("related_pearls") or []:
            if _check_ref("pearl", pearl_id, src, "related_pearls"):
                _add_unique(
                    pearls[pearl_id]["backlinks"]["drugs"],
                    {
                        "id": drug_id,
                        "title_en": drug["generic_name"],
                        "title_ar": drug["arabic_name"],
                        "context": "related_pearl",
                    },
                )
                _add_unique(
                    drug["backlinks"]["pearls"],
                    {
                        "id": pearl_id,
                        "title_en": pearls[pearl_id]["title_en"],
                        "title_ar": pearls[pearl_id]["title_ar"],
                        "context": pearls[pearl_id]["severity"],
                    },
                )

    # 2. Disease -> protocols (ER / Outpatient) & related_pearls
    for dis_id, dis in diseases.items():
        src = dis["source_file"]
        protocols = dis.get("protocols") or {}
        for setting_key in ("er", "outpatient"):
            for step in protocols.get(setting_key) or []:
                drug_id = step.get("drug_id")
                if drug_id and _check_ref("drug", drug_id, src, f"protocols.{setting_key}"):
                    _add_unique(
                        drugs[drug_id]["backlinks"]["diseases"],
                        {
                            "id": dis_id,
                            "title_en": dis["title_en"],
                            "title_ar": dis["title_ar"],
                            "context": setting_key,
                        },
                    )
        for pearl_id in dis.get("related_pearls") or []:
            if _check_ref("pearl", pearl_id, src, "related_pearls"):
                _add_unique(
                    pearls[pearl_id]["backlinks"]["diseases"],
                    {
                        "id": dis_id,
                        "title_en": dis["title_en"],
                        "title_ar": dis["title_ar"],
                        "context": "related_pearl",
                    },
                )
                _add_unique(
                    dis["backlinks"]["pearls"],
                    {
                        "id": pearl_id,
                        "title_en": pearls[pearl_id]["title_en"],
                        "title_ar": pearls[pearl_id]["title_ar"],
                        "context": pearls[pearl_id]["severity"],
                    },
                )

    # 3. Case -> prescription, linked_drugs, linked_diseases, related_pearls
    for case_id, case in cases.items():
        src = case["source_file"]
        case_drug_ids: list[str] = []
        for item in case.get("prescription") or []:
            if item.get("drug_id"):
                case_drug_ids.append(item["drug_id"])
        for extra_id in case.get("linked_drugs") or []:
            case_drug_ids.append(extra_id)

        for drug_id in case_drug_ids:
            if _check_ref("drug", drug_id, src, "prescription/linked_drugs"):
                _add_unique(
                    drugs[drug_id]["backlinks"]["cases"],
                    {
                        "id": case_id,
                        "title_en": case["title_en"],
                        "title_ar": case["title_ar"],
                        "context": case["subtype"],
                    },
                )

        for dis_id in case.get("linked_diseases") or []:
            if _check_ref("disease", dis_id, src, "linked_diseases"):
                _add_unique(
                    diseases[dis_id]["backlinks"]["cases"],
                    {
                        "id": case_id,
                        "title_en": case["title_en"],
                        "title_ar": case["title_ar"],
                        "context": case["subtype"],
                    },
                )

        for pearl_id in case.get("related_pearls") or []:
            if _check_ref("pearl", pearl_id, src, "related_pearls"):
                _add_unique(
                    pearls[pearl_id]["backlinks"]["cases"],
                    {
                        "id": case_id,
                        "title_en": case["title_en"],
                        "title_ar": case["title_ar"],
                        "context": case["subtype"],
                    },
                )

    # 4. Pearl -> linked_drugs & linked_diseases
    for pearl_id, pearl in pearls.items():
        src = pearl["source_file"]
        for drug_id in pearl.get("linked_drugs") or []:
            if _check_ref("drug", drug_id, src, "linked_drugs"):
                _add_unique(
                    drugs[drug_id]["backlinks"]["pearls"],
                    {
                        "id": pearl_id,
                        "title_en": pearl["title_en"],
                        "title_ar": pearl["title_ar"],
                        "context": pearl["severity"],
                    },
                )
                _add_unique(
                    pearl["backlinks"]["drugs"],
                    {
                        "id": drug_id,
                        "title_en": drugs[drug_id]["generic_name"],
                        "title_ar": drugs[drug_id]["arabic_name"],
                        "context": "linked_drug",
                    },
                )
        for dis_id in pearl.get("linked_diseases") or []:
            if _check_ref("disease", dis_id, src, "linked_diseases"):
                _add_unique(
                    diseases[dis_id]["backlinks"]["pearls"],
                    {
                        "id": pearl_id,
                        "title_en": pearl["title_en"],
                        "title_ar": pearl["title_ar"],
                        "context": pearl["severity"],
                    },
                )
                _add_unique(
                    pearl["backlinks"]["diseases"],
                    {
                        "id": dis_id,
                        "title_en": diseases[dis_id]["title_en"],
                        "title_ar": diseases[dis_id]["title_ar"],
                        "context": "linked_disease",
                    },
                )

    # 5. Inline wikilinks [[type:id]] in Markdown bodies
    for bucket in (drugs, diseases, cases, pearls):
        for rec in bucket.values():
            body = rec.get("body_md") or ""
            for ref_type, ref_id in WIKILINK_RE.findall(body):
                _check_ref(ref_type, ref_id, rec["source_file"], "body_md wikilink")

    # 6. Build normalized search index
    search_index: list[dict[str, Any]] = []

    for drug_id, d in sorted(drugs.items()):
        brand_names = [b.get("name", "") for b in d.get("egyptian_brands") or []]
        brand_ar = [b.get("arabic", "") for b in d.get("egyptian_brands") or []]
        primary_brands = ", ".join(brand_names[:3])
        search_index.append(
            {
                "id": drug_id,
                "type": "drug",
                "title": d["generic_name"],
                "subtitle": f"{primary_brands} — {d['drug_class']}",
                "arabic": d["arabic_name"],
                "tags": d.get("tags") or [],
                "search_blob": build_search_blob(
                    [
                        drug_id,
                        d["generic_name"],
                        d["arabic_name"],
                        d["drug_class"],
                        brand_names,
                        brand_ar,
                        d.get("search_aliases"),
                        d.get("tags"),
                        [f.get("label") for f in d.get("formulations") or []],
                    ]
                ),
            }
        )

    for dis_id, dis in sorted(diseases.items()):
        search_index.append(
            {
                "id": dis_id,
                "type": "disease",
                "title": dis["title_en"],
                "subtitle": " • ".join(dis.get("specialty") or []),
                "arabic": dis["title_ar"],
                "tags": dis.get("tags") or [],
                "search_blob": build_search_blob(
                    [
                        dis_id,
                        dis["title_en"],
                        dis["title_ar"],
                        dis.get("specialty"),
                        dis.get("setting"),
                        dis.get("search_aliases"),
                        dis.get("clinical_picture"),
                        dis.get("tags"),
                    ]
                ),
            }
        )

    for case_id, c in sorted(cases.items()):
        search_index.append(
            {
                "id": case_id,
                "type": "case",
                "subtype": c["subtype"],
                "title": c["title_en"],
                "subtitle": c["assessment"],
                "arabic": c["title_ar"],
                "tags": c.get("tags") or [],
                "search_blob": build_search_blob(
                    [
                        case_id,
                        c["title_en"],
                        c["title_ar"],
                        c["assessment"],
                        c.get("presentation"),
                        c.get("search_aliases"),
                        c.get("tags"),
                    ]
                ),
            }
        )

    for pearl_id, p in sorted(pearls.items()):
        search_index.append(
            {
                "id": pearl_id,
                "type": "pearl",
                "severity": p["severity"],
                "title": p["title_en"],
                "subtitle": p["summary"],
                "arabic": p["title_ar"],
                "tags": p.get("tags") or [],
                "search_blob": build_search_blob(
                    [
                        pearl_id,
                        p["title_en"],
                        p["title_ar"],
                        p["summary"],
                        p.get("search_aliases"),
                        p.get("tags"),
                    ]
                ),
            }
        )

    graph = {
        "drugs": dict(sorted(drugs.items())),
        "diseases": dict(sorted(diseases.items())),
        "cases": dict(sorted(cases.items())),
        "pearls": dict(sorted(pearls.items())),
        "search_index": search_index,
    }
    return graph, errors
