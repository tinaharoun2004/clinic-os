"""Markdown+YAML loader, referential integrity checker, roadmap builder, and graph builder."""

from __future__ import annotations

import datetime
import json
import re
from pathlib import Path
from typing import Any

import yaml

from .market_enricher import (
    canonicalize_active,
    enrich_drugs_with_market,
    load_eg_market_records,
)
from .normalizer import build_search_blob, normalize_text
from .schema import VALID_PROTOCOL_BUCKETS, collect_v2_warnings, validate_record

FRONTMATTER_RE = re.compile(r"^---\s*\n(.*?)\n---\s*(?:\n(.*))?$", re.DOTALL)
WIKILINK_RE = re.compile(r"\[\[(drug|disease|case|pearl):([a-z0-9_]+)(?:\|[^\]]+)?\]\]")

FOLDER_TO_TYPE = {
    "drugs": "drug",
    "diseases": "disease",
    "cases": "case",
    "pearls": "pearl",
}


def _normalize_yaml_scalars(obj: Any) -> Any:
    """Recursively convert PyYAML auto-parsed date/datetime scalars to JSON-safe ISO strings."""
    if isinstance(obj, datetime.datetime):
        return obj.date().isoformat()
    if isinstance(obj, datetime.date):
        return obj.isoformat()
    if isinstance(obj, dict):
        return {k: _normalize_yaml_scalars(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_normalize_yaml_scalars(v) for v in obj]
    return obj


def parse_markdown_file(path: Path) -> tuple[dict[str, Any], str]:
    """Parse YAML frontmatter and Markdown body from a single-record .md file."""
    raw = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
    match = FRONTMATTER_RE.match(raw)
    if not match:
        raise ValueError(f"{path}: missing valid YAML frontmatter delimited by '---'.")
    fm_text, body = match.group(1), (match.group(2) or "").strip()
    data = _normalize_yaml_scalars(yaml.safe_load(fm_text))
    if not isinstance(data, dict):
        raise ValueError(f"{path}: frontmatter must parse into a YAML mapping.")
    return data, body


def parse_yaml_pack_file(path: Path) -> list[tuple[dict[str, Any], str]]:
    """Parse a multi-record specialty pack (.yaml/.yml) returning (record_dict, body_md) pairs."""
    raw = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
    data = _normalize_yaml_scalars(yaml.safe_load(raw))
    if data is None:
        return []
    if isinstance(data, dict) and isinstance(data.get("records"), list):
        items = data["records"]
        pack_category = data.get("pack_category")
    elif isinstance(data, list):
        items = data
        pack_category = None
    else:
        raise ValueError(
            f"{path}: YAML pack must be a list of records or a mapping with a 'records' list."
        )

    parsed: list[tuple[dict[str, Any], str]] = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            raise ValueError(f"{path}: records[{idx}] must be a YAML mapping/object.")
        rec = dict(item)
        if pack_category and "category" not in rec:
            rec["category"] = pack_category
        body = str(rec.pop("body_md", "") or "").strip()
        parsed.append((rec, body))
    return parsed


def load_content_tree(
    content_dir: Path,
    strict_v2: bool = False,
) -> tuple[dict[str, dict[str, dict[str, Any]]], list[str], list[str]]:
    """Load and validate all .md files and multi-record specialty .yaml/.yml packs."""
    buckets: dict[str, dict[str, dict[str, Any]]] = {
        "drugs": {},
        "diseases": {},
        "cases": {},
        "pearls": {},
    }
    errors: list[str] = []
    warnings: list[str] = []

    if not content_dir.exists():
        return buckets, [f"Content directory not found: {content_dir}"], warnings

    for folder, expected_type in FOLDER_TO_TYPE.items():
        sub = content_dir / folder
        if not sub.exists():
            continue

        # 1. Load specialty YAML packs FIRST (authoritative v2 packs supersede legacy .md with same id)
        pack_ids: set[str] = set()
        yaml_paths = sorted(list(sub.glob("*.yaml")) + list(sub.glob("*.yml")))
        for yml_path in yaml_paths:
            if yml_path.name.startswith("_"):
                continue
            rel = str(yml_path.relative_to(content_dir))
            try:
                pack_items = parse_yaml_pack_file(yml_path)
            except Exception as exc:
                errors.append(f"{rel}: failed to parse YAML pack ({exc}).")
                continue

            for idx, (record, body) in enumerate(pack_items):
                rec_src = f"{rel}[{idx}]"
                if record.get("type") is None:
                    record["type"] = expected_type
                if record.get("type") != expected_type:
                    errors.append(
                        f"{rec_src}: located in '{folder}/' so type must be '{expected_type}' "
                        f"(got {record.get('type')!r})."
                    )

                schema_errors = validate_record(record, source=rec_src, strict_v2=strict_v2)
                errors.extend(schema_errors)
                warnings.extend(collect_v2_warnings(record, source=rec_src))

                rec_id = record.get("id")
                if isinstance(rec_id, str) and rec_id:
                    if rec_id in pack_ids:
                        errors.append(f"{rec_src}: duplicate {expected_type} id '{rec_id}' in YAML packs.")
                    else:
                        pack_ids.add(rec_id)
                        record = dict(record)
                        record["body_md"] = body
                        record["source_file"] = rec_src
                        buckets[folder][rec_id] = record

        # 2. Load legacy individual .md files (skip cleanly if already upgraded in a YAML pack)
        md_ids: set[str] = set()
        for md_path in sorted(sub.glob("*.md")):
            if md_path.name.startswith("_") or md_path.name.lower() == "readme.md":
                continue
            rel = str(md_path.relative_to(content_dir))
            try:
                record, body = parse_markdown_file(md_path)
            except Exception as exc:
                errors.append(f"{rel}: failed to parse frontmatter ({exc}).")
                continue

            rec_id = record.get("id")
            if isinstance(rec_id, str) and rec_id in pack_ids:
                continue

            if record.get("type") != expected_type:
                errors.append(
                    f"{rel}: located in '{folder}/' so type must be '{expected_type}' "
                    f"(got {record.get('type')!r})."
                )

            schema_errors = validate_record(record, source=rel, strict_v2=strict_v2)
            errors.extend(schema_errors)
            warnings.extend(collect_v2_warnings(record, source=rel))

            if isinstance(rec_id, str) and rec_id:
                if rec_id in md_ids or rec_id in buckets[folder]:
                    errors.append(f"{rel}: duplicate {expected_type} id '{rec_id}'.")
                else:
                    md_ids.add(rec_id)
                    record = dict(record)
                    record["body_md"] = body
                    record["source_file"] = rel
                    buckets[folder][rec_id] = record

    return buckets, errors, warnings


def _add_unique(target_list: list[dict[str, Any]], item: dict[str, Any]) -> None:
    key = (item.get("id"), item.get("context", ""))
    for existing in target_list:
        if (existing.get("id"), existing.get("context", "")) == key:
            return
    target_list.append(item)


def _build_roadmap(
    catalog_dir: Path | None,
    diseases: dict[str, dict[str, Any]],
    drugs: dict[str, dict[str, Any]],
    active_to_drug_id: dict[str, str],
) -> dict[str, Any]:
    """Build coverage roadmap from catalog/disease_catalog.json and active_ingredients_top100.json."""
    roadmap: dict[str, Any] = {
        "diseases": [],
        "top_actives": [],
        "stats": {
            "diseases_ready": 0,
            "diseases_total": 0,
            "actives_ready": 0,
            "actives_total": 0,
        },
    }
    if catalog_dir is None or not catalog_dir.exists():
        return roadmap

    # 1. Disease catalog (249 conditions)
    dis_cat_path = catalog_dir / "disease_catalog.json"
    if dis_cat_path.exists():
        raw_dis = json.loads(dis_cat_path.read_text(encoding="utf-8"))
        conditions = raw_dis.get("conditions") if isinstance(raw_dis, dict) else []

        # Build matcher for currently authored diseases
        authored_matchers: list[tuple[str, str]] = []
        for did, dis in diseases.items():
            blob = normalize_text(
                " ".join(
                    [
                        did.replace("_", " "),
                        str(dis.get("title_en") or ""),
                        " ".join(str(a) for a in (dis.get("search_aliases") or [])),
                    ]
                )
            )
            authored_matchers.append((did, blob))

        ready_cnt = 0
        for item in conditions or []:
            if not isinstance(item, dict):
                continue
            cname = str(item.get("name") or "").strip()
            cslug = str(item.get("slug") or "").strip()
            if not cname:
                continue
            norm_cname = normalize_text(cname)
            linked_id: str | None = None
            if cslug in diseases:
                linked_id = cslug
            else:
                for did, blob in authored_matchers:
                    if norm_cname and (norm_cname in blob or did.replace("_", " ") == norm_cname):
                        linked_id = did
                        break

            status = "ready" if linked_id else "planned"
            if status == "ready":
                ready_cnt += 1
            roadmap["diseases"].append(
                {
                    "name": cname,
                    "slug": cslug,
                    "status": status,
                    "linked_disease_id": linked_id,
                }
            )
        roadmap["stats"]["diseases_ready"] = ready_cnt
        roadmap["stats"]["diseases_total"] = len(roadmap["diseases"])

    # 2. Top 100 active ingredients catalog
    top_act_path = catalog_dir / "active_ingredients_top100.json"
    if top_act_path.exists():
        raw_act = json.loads(top_act_path.read_text(encoding="utf-8"))
        actives = raw_act.get("active_ingredients") if isinstance(raw_act, dict) else []

        drug_key_map = dict(active_to_drug_id)
        for drug_id, d in drugs.items():
            drug_key_map.setdefault(canonicalize_active(drug_id.replace("_", " ")), drug_id)
            drug_key_map.setdefault(canonicalize_active(str(d.get("generic_name") or "")), drug_id)

        act_ready = 0
        for item in actives or []:
            if not isinstance(item, dict):
                continue
            act_name = str(item.get("active_ingredient") or "").strip()
            if not act_name:
                continue
            canon = canonicalize_active(act_name)
            linked_drug = drug_key_map.get(canon)
            if not linked_drug:
                # Fallback token match for salt variants like "diclofenac sodium" -> "diclofenac"
                first_tok = canon.split()[0] if canon else ""
                if first_tok and first_tok in drug_key_map and "+" not in act_name:
                    linked_drug = drug_key_map[first_tok]
            status = "ready" if linked_drug else "planned"
            if status == "ready":
                act_ready += 1
            roadmap["top_actives"].append(
                {
                    "active_ingredient": act_name,
                    "egyptian_products_count": item.get("egyptian_products_count", 0),
                    "available_forms": item.get("available_forms") or [],
                    "status": status,
                    "linked_drug_id": linked_drug,
                }
            )
        roadmap["stats"]["actives_ready"] = act_ready
        roadmap["stats"]["actives_total"] = len(roadmap["top_actives"])

    return roadmap


def build_clinical_graph(
    content_dir: Path,
    catalog_dir: Path | None = None,
    strict_v2: bool = False,
) -> tuple[dict[str, Any], list[str]]:
    """Load records, verify all cross-links, enrich with market data, attach backlinks & roadmap."""
    buckets, errors, warnings = load_content_tree(content_dir, strict_v2=strict_v2)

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
            "avoid_in_diseases": [],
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
            if not isinstance(flag_info, dict):
                continue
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

    # 2. Disease -> protocols (ER / Outpatient / Intake / Progress), do_not_prescribe & related_pearls
    for dis_id, dis in diseases.items():
        src = dis["source_file"]
        protocols = dis.get("protocols") or {}
        for setting_key in VALID_PROTOCOL_BUCKETS:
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
        for dnp in dis.get("do_not_prescribe") or []:
            if isinstance(dnp, dict) and dnp.get("drug_id"):
                drug_id = dnp["drug_id"]
                if _check_ref("drug", drug_id, src, "do_not_prescribe"):
                    _add_unique(
                        drugs[drug_id]["backlinks"]["avoid_in_diseases"],
                        {
                            "id": dis_id,
                            "title_en": dis["title_en"],
                            "title_ar": dis["title_ar"],
                            "context": dnp.get("reason", "do_not_prescribe"),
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

    # 6. Enrich clinical drugs with Egyptian Market alternatives (eg-drugs, CC BY 4.0)
    market_records, market_meta = load_eg_market_records(catalog_dir)
    active_to_drug_id = enrich_drugs_with_market(drugs, market_records, market_meta)

    # 7. Build Roadmap from catalog/disease_catalog.json & active_ingredients_top100.json
    roadmap = _build_roadmap(catalog_dir, diseases, drugs, active_to_drug_id)

    # 8. Build normalized bilingual search index
    search_index: list[dict[str, Any]] = []

    for drug_id, d in sorted(drugs.items()):
        brand_names = [b.get("name", "") for b in d.get("egyptian_brands") or []]
        brand_ar = [b.get("arabic", "") for b in d.get("egyptian_brands") or []]
        market_items = (d.get("market_alternatives") or {}).get("items") or []
        market_names = [m.get("name", "") for m in market_items[:15]]
        market_ar = [m.get("arabic", "") for m in market_items[:15]]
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
                        d.get("category"),
                        d.get("subclass"),
                        d.get("potency"),
                        d.get("mechanism_of_action"),
                        d.get("indications"),
                        brand_names,
                        brand_ar,
                        market_names,
                        market_ar,
                        d.get("search_aliases"),
                        d.get("tags"),
                        [f.get("label") for f in d.get("formulations") or []],
                        [f.get("form") for f in d.get("formulations") or []],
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
                        dis.get("icd11"),
                        dis.get("definition"),
                        dis.get("specialty"),
                        dis.get("setting"),
                        dis.get("search_aliases"),
                        dis.get("clinical_picture"),
                        dis.get("clinical_features"),
                        dis.get("treatment_plan"),
                        dis.get("surgical_treatment"),
                        dis.get("complications"),
                        dis.get("prevention"),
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
        "roadmap": roadmap,
        "search_index": search_index,
        "v2_warnings": warnings,
        "_market_internal": {
            "records": market_records,
            "meta": market_meta,
            "active_to_drug_id": active_to_drug_id,
        },
    }
    return graph, errors
