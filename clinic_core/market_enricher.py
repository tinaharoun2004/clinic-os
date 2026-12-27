"""Egyptian Drug Market (eg-drugs, CC BY 4.0) enricher and IndexedDB bundle exporter."""

from __future__ import annotations

import gzip
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from .normalizer import normalize_text

EG_DRUGS_ATTRIBUTION = (
    "Egyptian Drug Database (eg-drugs) by Mahmoud Mohamed (CC BY 4.0) — "
    "https://github.com/mahmoudfalous/eg-drugs"
)

FORM_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "IV Solution / Infusion",
        re.compile(
            r"\b(i\.?v\.?\s*(inf|sol|fluid|bag|bottle)|infusion|saline|ringer|dextrose|glucose\s*\d|mannitol|perfusion)|محلول\s*(وريد|ملح|رنجر|جلوكوز)",
            re.IGNORECASE,
        ),
    ),
    (
        "Nebulizer / Inhaler / Spray",
        re.compile(
            r"\b(inhal|nebul|respule|spray|puff|aerosol|turbuhaler|diskus|handihaler|evohaler|autohaler|nasal\s*spray|mdi)|بخاخ|استنشاق|نيبولايزر|جلسات",
            re.IGNORECASE,
        ),
    ),
    (
        "Injection",
        re.compile(
            r"\b(amp|vial|inj|i\.?m\.?|i\.?v\.?|s\.?c\.?|prefilled|syringe|pen|cartridge)|امبول|أمبول|فيال|حقن|سرنجة|قلم",
            re.IGNORECASE,
        ),
    ),
    (
        "Syrup / Oral Solution",
        re.compile(
            r"\b(syr|susp|oral\s*sol|elixir|oral\s*drops|drops|sachet|powder\s*for\s*oral)|شراب|معلق|نقط|أكياس|اكياس|فوار",
            re.IGNORECASE,
        ),
    ),
    (
        "Tablet / Capsule",
        re.compile(
            r"\b(tab|cap|caplet|lozenge|pill|chewable|effervescent|f\.?c\.?t|s\.?r\.?|x\.?r\.?|m\.?r\.?)|قرص|أقراص|اقراص|كبسول",
            re.IGNORECASE,
        ),
    ),
    (
        "Drops (Eye / Ear / Nasal)",
        re.compile(
            r"\b(eye\s*drop|ear\s*drop|nasal\s*drop|ophthalmic|otic)|قطرة|قطره|نقط\s*(للعين|للانف|للأذن)",
            re.IGNORECASE,
        ),
    ),
    (
        "Topical",
        re.compile(
            r"\b(cream|oint|gel|lotion|shampoo|soap|wash|foam|patch|emulsion|topical)|كريم|مرهم|جل|لوشن|شامبو|غسول|لاصقة",
            re.IGNORECASE,
        ),
    ),
    (
        "Suppository / Enema",
        re.compile(
            r"\b(supp|ovule|pessary|enema|vaginal|rectal)|لبوس|تحاميل|حقنة\s*شرجية",
            re.IGNORECASE,
        ),
    ),
]

SALT_WORDS = {
    "sodium",
    "potassium",
    "calcium",
    "hydrochloride",
    "hcl",
    "besylate",
    "besilate",
    "tromethamine",
    "trometamol",
    "fumarate",
    "maleate",
    "tartrate",
    "citrate",
    "phosphate",
    "acetate",
    "succinate",
    "mesylate",
    "disodium",
    "dihydrate",
    "monohydrate",
    "trihydrate",
    "anhydrous",
    "dipropionate",
    "valerate",
}


def detect_dosage_form(name_en: str, name_ar: str = "") -> str:
    """Classify Egyptian drug product into a clean clinical dosage form category."""
    combo = f"{name_en} {name_ar}"
    for label, pattern in FORM_PATTERNS:
        if pattern.search(combo):
            return label
    return "Other"


def canonicalize_active(text: str) -> str:
    """Normalize active ingredient string including British/American spelling variants."""
    norm = normalize_text(text)
    if not norm:
        return ""
    norm = norm.replace("sulph", "sulf")
    norm = norm.replace("oestr", "estr")
    norm = norm.replace("haem", "hem")
    norm = norm.replace("paed", "ped")
    norm = re.sub(r"\s+", " ", norm).strip()
    return norm


def _split_active_components(raw_active: str) -> list[str]:
    if not raw_active:
        return []
    parts = [p.strip() for p in re.split(r"\s*\+\s*", raw_active) if p.strip()]
    return parts


def _extract_market_active_keys(raw_active: str) -> set[str]:
    """Generate normalized matching keys from a market drug's active field."""
    keys: set[str] = set()
    parts = _split_active_components(raw_active)
    if not parts:
        return keys

    if len(parts) > 1:
        combo_key = " + ".join(sorted(canonicalize_active(p) for p in parts if canonicalize_active(p)))
        if combo_key:
            keys.add(combo_key)
        return keys

    single = parts[0]
    full = canonicalize_active(single)
    if full:
        keys.add(full)
    # Handle parenthetical aliases e.g. "paracetamol(acetaminophen)" or "dipyrone(metamizole)"
    for sub in re.findall(r"\(([^)]+)\)", single):
        sub_norm = canonicalize_active(sub)
        if sub_norm:
            keys.add(sub_norm)
    outside = re.sub(r"\([^)]*\)", " ", single)
    out_norm = canonicalize_active(outside)
    if out_norm:
        keys.add(out_norm)
    # Also add salt-stripped base name for single ingredients (e.g. "diclofenac sodium" -> "diclofenac")
    for candidate in list(keys):
        words = [w for w in candidate.split() if w not in SALT_WORDS]
        if words and " ".join(words) != candidate:
            keys.add(" ".join(words))
    return keys


def _extract_clinical_drug_keys(drug: dict[str, Any]) -> set[str]:
    """Generate matching keys for a verified Clinic OS drug record."""
    keys: set[str] = set()
    explicit = drug.get("market_match_keys") or []
    if explicit:
        for item in explicit:
            k = canonicalize_active(str(item))
            if k:
                keys.add(k)
        return keys

    generic = str(drug.get("generic_name") or "")
    # Split slash variants like "Diclofenac Sodium / Potassium"
    if "+" in generic:
        parts = _split_active_components(generic)
        combo_key = " + ".join(sorted(canonicalize_active(p) for p in parts if canonicalize_active(p)))
        if combo_key:
            keys.add(combo_key)
        return keys

    keys.update(_extract_market_active_keys(generic))
    if "/" in generic:
        for seg in generic.split("/"):
            keys.update(_extract_market_active_keys(seg))
    # Add drug id slug as fallback (e.g., potassium_citrate -> "potassium citrate")
    did = canonicalize_active(str(drug.get("id") or "").replace("_", " "))
    if did:
        keys.add(did)
    return keys


def _parse_price(price_val: Any) -> float:
    try:
        val = float(str(price_val).strip())
        return val if val > 0 else 999999.0
    except (TypeError, ValueError):
        return 999999.0


def load_eg_market_records(
    catalog_dir: Path | None,
) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    """Load Egyptian drug market records from catalog/eg_drugs_compact.json.gz or eg_drugs.json."""
    if catalog_dir is None or not catalog_dir.exists():
        return [], None

    gz_path = catalog_dir / "eg_drugs_compact.json.gz"
    json_path = catalog_dir / "eg_drugs.json"

    raw_payload: Any = None
    if gz_path.exists():
        with gzip.open(gz_path, "rt", encoding="utf-8") as fh:
            raw_payload = json.load(fh)
    elif json_path.exists():
        raw_payload = json.loads(json_path.read_text(encoding="utf-8"))
    else:
        return [], None

    meta: dict[str, Any] = {
        "source": "eg-drugs",
        "attribution": EG_DRUGS_ATTRIBUTION,
        "license": "CC BY 4.0",
        "snapshot_date": None,
    }
    records: list[dict[str, Any]] = []

    if isinstance(raw_payload, dict) and isinstance(raw_payload.get("records"), list):
        if isinstance(raw_payload.get("meta"), dict):
            meta.update(raw_payload["meta"])
        for row in raw_payload["records"]:
            if isinstance(row, list) and len(row) >= 7:
                name_en = str(row[1] or "").strip()
                name_ar = str(row[2] or "").strip()
                form = str(row[4] or "").strip() or detect_dosage_form(name_en, name_ar)
                records.append(
                    {
                        "id": row[0],
                        "name": name_en,
                        "arabic": name_ar,
                        "active": str(row[3] or "").strip(),
                        "form": form,
                        "company": str(row[5] or "").strip(),
                        "price": str(row[6] or "").strip(),
                        "category": str(row[7] or "").strip() if len(row) > 7 else "",
                        "family": str(row[8] or "other").strip() if len(row) > 8 else "other",
                        "subclass": str(row[9] or "").strip() if len(row) > 9 else "",
                    }
                )
            elif isinstance(row, dict):
                name_en = str(row.get("name") or "").strip()
                name_ar = str(row.get("arabic") or "").strip()
                records.append(
                    {
                        "id": row.get("id", ""),
                        "name": name_en,
                        "arabic": name_ar,
                        "active": str(row.get("active") or "").strip(),
                        "form": str(row.get("form") or "").strip() or detect_dosage_form(name_en, name_ar),
                        "company": str(row.get("company") or "").strip(),
                        "price": str(row.get("price") or "").strip(),
                        "category": str(row.get("category") or row.get("description") or "").strip(),
                        "family": str(row.get("family") or "other").strip(),
                        "subclass": str(row.get("subclass") or "").strip(),
                    }
                )
    elif isinstance(raw_payload, list):
        for row in raw_payload:
            if not isinstance(row, dict):
                continue
            name_en = str(row.get("name") or "").strip()
            name_ar = str(row.get("arabic") or "").strip()
            records.append(
                {
                    "id": row.get("id", ""),
                    "name": name_en,
                    "arabic": name_ar,
                    "active": str(row.get("active") or "").strip(),
                    "form": detect_dosage_form(name_en, name_ar),
                    "company": str(row.get("company") or "").strip(),
                    "price": str(row.get("price") or "").strip(),
                    "category": str(row.get("description") or "").strip(),
                }
            )

    meta["total_records"] = len(records)
    return records, meta


def enrich_drugs_with_market(
    drugs: dict[str, dict[str, Any]],
    market_records: list[dict[str, Any]],
    market_meta: dict[str, Any] | None = None,
    max_preview_per_drug: int = 25,
) -> dict[str, str]:
    """Attach Egyptian market alternatives to clinical drugs and return active->drug_id map."""
    if not market_records:
        return {}

    # Build lookup index: canonical active key -> list of market records
    by_active: dict[str, list[dict[str, Any]]] = {}
    for rec in market_records:
        raw_active = rec.get("active") or ""
        if not raw_active:
            continue
        for key in _extract_market_active_keys(raw_active):
            by_active.setdefault(key, []).append(rec)

    active_to_drug_id: dict[str, str] = {}
    snapshot_date = (market_meta or {}).get("snapshot_date")

    for drug_id, drug in drugs.items():
        match_keys = _extract_clinical_drug_keys(drug)
        seen_ids: set[Any] = set()
        matched: list[dict[str, Any]] = []

        for key in match_keys:
            active_to_drug_id[key] = drug_id
            for rec in by_active.get(key, []):
                rid = rec.get("id") or rec.get("name")
                if rid in seen_ids:
                    continue
                seen_ids.add(rid)
                matched.append(rec)

        matched.sort(key=lambda r: (_parse_price(r.get("price")), r.get("name", "").lower()))

        preview_items = [
            {
                "name": r["name"],
                "arabic": r["arabic"],
                "form": r["form"],
                "company": r["company"],
                "price_egp": r["price"],
            }
            for r in matched[:max_preview_per_drug]
        ]

        drug["market_alternatives"] = {
            "total_count": len(matched),
            "snapshot_date": snapshot_date,
            "attribution": EG_DRUGS_ATTRIBUTION,
            "items": preview_items,
        }

    return active_to_drug_id


def export_eg_market_bundle(
    market_records: list[dict[str, Any]],
    market_meta: dict[str, Any] | None,
    active_to_drug_id: dict[str, str],
    output_dir: Path,
) -> dict[str, Any] | None:
    """Write compact docs/data/eg_market.json for offline IndexedDB market search."""
    if not market_records:
        return None

    family_counts: dict[str, int] = {}
    rows = []
    for r in market_records:
        fam = str(r.get("family") or "other").strip() or "other"
        family_counts[fam] = family_counts.get(fam, 0) + 1
        rows.append(
            [
                r["id"],
                r["name"],
                r["arabic"],
                r["active"],
                r["form"],
                r["company"],
                r["price"],
                r["category"],
                fam,
                str(r.get("subclass") or "").strip(),
            ]
        )

    meta_out = {
        "source": "eg-drugs",
        "license": "CC BY 4.0",
        "attribution": EG_DRUGS_ATTRIBUTION,
        "snapshot_date": (market_meta or {}).get("snapshot_date"),
        "total_records": len(rows),
        "columns": ["id", "name", "arabic", "active", "form", "company", "price", "category", "family", "subclass"],
        "family_counts": dict(sorted(family_counts.items(), key=lambda kv: (-kv[1], kv[0]))),
    }

    payload = {
        "meta": meta_out,
        "active_to_drug_id": dict(sorted(active_to_drug_id.items())),
        "records": rows,
    }

    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    market_hash = hashlib.sha256(serialized.encode("utf-8")).hexdigest()[:12]

    output_dir.mkdir(parents=True, exist_ok=True)
    out_path = output_dir / "eg_market.json"
    out_path.write_text(serialized, encoding="utf-8")

    return {
        "market_hash": market_hash,
        "market_drugs_count": len(rows),
        "market_snapshot_date": meta_out["snapshot_date"],
    }
