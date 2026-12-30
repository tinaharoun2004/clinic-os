"""Compile Clinic OS Markdown/YAML content & catalogs into offline-first JSON bundles for PWA."""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from . import __version__
from .graph_builder import build_clinical_graph
from .market_enricher import export_eg_market_bundle


def _unpack_visual_atlas(
    catalog_dir: Path | None,
    output_dir: Path,
) -> dict[str, Any] | None:
    """Unpack catalog/visual_atlas_images.zip into docs/data/visual_atlas.json and docs/img/atlas/."""
    if catalog_dir is None or not catalog_dir.exists():
        return None
    zip_path = catalog_dir / "visual_atlas_images.zip"
    if not zip_path.exists():
        return None

    atlas_img_dir = output_dir.parent / "img" / "atlas"
    atlas_img_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)

    extracted_images = 0
    manifest_bytes: bytes | None = None

    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            fname = info.filename.replace("\\", "/")
            if fname == "visual_atlas.json":
                manifest_bytes = zf.read(info)
            elif fname.startswith("images/") and fname.lower().endswith(".webp"):
                base = Path(fname).name
                if not base or "/" in base or ".." in base:
                    continue
                (atlas_img_dir / base).write_bytes(zf.read(info))
                extracted_images += 1

    if manifest_bytes is None:
        return None

    atlas_json_path = output_dir / "visual_atlas.json"
    atlas_json_path.write_bytes(manifest_bytes)
    atlas_hash = hashlib.sha256(manifest_bytes).hexdigest()[:12]

    return {
        "atlas_hash": atlas_hash,
        "atlas_images_count": extracted_images,
    }


def _unpack_sa_stg(
    catalog_dir: Path | None,
    output_dir: Path,
) -> dict[str, Any] | None:
    """Unpack catalog/sa_stg_diseases.json.gz into docs/data/sa_stg_diseases.json for offline IndexedDB."""
    if catalog_dir is None or not catalog_dir.exists():
        return None
    gz_path = catalog_dir / "sa_stg_diseases.json.gz"
    if not gz_path.exists():
        return None

    with gzip.open(gz_path, "rt", encoding="utf-8") as fh:
        payload = json.load(fh)

    if not isinstance(payload, dict) or not isinstance(payload.get("records"), list):
        raise ValueError("Invalid sa_stg_diseases.json.gz format: expected dict with 'records' list.")

    records = payload["records"]
    src_meta = payload.get("meta") if isinstance(payload.get("meta"), dict) else {}

    total_conditions = len(records)
    general_conditions = sum(1 for r in records if isinstance(r, dict) and not r.get("is_hiv_tb"))
    hiv_tb_conditions = total_conditions - general_conditions
    by_level = {
        "phc": sum(1 for r in records if isinstance(r, dict) and not r.get("is_hiv_tb") and r.get("pub") == "phc"),
        "adult": sum(1 for r in records if isinstance(r, dict) and not r.get("is_hiv_tb") and r.get("pub") == "adult"),
        "paed": sum(1 for r in records if isinstance(r, dict) and not r.get("is_hiv_tb") and r.get("pub") == "paed"),
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    stg_json_path = output_dir / "sa_stg_diseases.json"
    out_bytes = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    stg_json_path.write_bytes(out_bytes)
    stg_hash = hashlib.sha256(out_bytes).hexdigest()[:12]

    return {
        "stg_hash": stg_hash,
        "total_conditions": total_conditions,
        "general_conditions": general_conditions,
        "hiv_tb_conditions": hiv_tb_conditions,
        "by_level": by_level,
        "source": src_meta.get("source", "South Africa National Department of Health — STGs & EML"),
        "built_at": src_meta.get("built_at"),
    }


def compute_bundle_hash(payload: dict[str, Any]) -> str:
    """Compute a deterministic short SHA-256 hash over content (excluding timestamps)."""
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:12]


def compile_bundle(
    content_dir: Path,
    output_dir: Path,
    catalog_dir: Path | None = None,
    strict_v2: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Validate content, build bidirectional graph, and write clinic_bundle.json, meta.json, eg_market.json & sa_stg_diseases.json."""
    graph, errors = build_clinical_graph(
        content_dir,
        catalog_dir=catalog_dir,
        strict_v2=strict_v2,
    )
    if errors:
        error_lines = "\n".join(f"  - {e}" for e in errors)
        raise ValueError(f"Clinic OS build failed with {len(errors)} error(s):\n{error_lines}")

    market_internal = graph.pop("_market_internal", {})
    v2_warnings = graph.pop("v2_warnings", [])

    market_export_meta = export_eg_market_bundle(
        market_records=market_internal.get("records") or [],
        market_meta=market_internal.get("meta"),
        active_to_drug_id=market_internal.get("active_to_drug_id") or {},
        output_dir=output_dir,
    )
    atlas_export_meta = _unpack_visual_atlas(catalog_dir, output_dir)
    stg_export_meta = _unpack_sa_stg(catalog_dir, output_dir)

    roadmap_stats = (graph.get("roadmap") or {}).get("stats") or {}
    counts = {
        "drugs": len(graph["drugs"]),
        "diseases": len(graph["diseases"]),
        "cases": len(graph["cases"]),
        "pearls": len(graph["pearls"]),
        "total_searchable": len(graph["search_index"]),
        "roadmap_diseases_total": roadmap_stats.get("diseases_total", 0),
        "roadmap_diseases_ready": roadmap_stats.get("diseases_ready", 0),
        "market_drugs": (market_export_meta or {}).get("market_drugs_count", 0),
        "atlas_images": (atlas_export_meta or {}).get("atlas_images_count", 0),
        "stg_diseases": (stg_export_meta or {}).get("total_conditions", 0),
        "stg_general_diseases": (stg_export_meta or {}).get("general_conditions", 0),
    }

    bundle_hash = compute_bundle_hash(graph)
    meta: dict[str, Any] = {
        "app": "Clinic OS",
        "schema_version": __version__,
        "bundle_hash": bundle_hash,
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "counts": counts,
        "v2_warnings_count": len(v2_warnings),
    }
    if market_export_meta:
        meta["market"] = market_export_meta
    if atlas_export_meta:
        meta["atlas"] = atlas_export_meta
    if stg_export_meta:
        meta["stg"] = stg_export_meta

    bundle = {
        "meta": meta,
        **graph,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    bundle_path = output_dir / "clinic_bundle.json"
    meta_path = output_dir / "meta.json"

    bundle_path.write_text(
        json.dumps(bundle, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    meta_path.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return bundle, meta


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build Clinic OS offline PWA bundle.")
    parser.add_argument(
        "--content-dir",
        type=Path,
        default=Path("content"),
        help="Path to the Markdown/YAML content directory (default: content)",
    )
    parser.add_argument(
        "--catalog-dir",
        type=Path,
        default=Path("catalog"),
        help="Path to optional catalog directory (disease_catalog.json, eg_drugs_compact.json.gz, sa_stg_diseases.json.gz)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("docs/data"),
        help="Output directory for generated JSON files (default: docs/data)",
    )
    parser.add_argument(
        "--strict-v2",
        action="store_true",
        help="Enforce strict v2 schema rules (sources + diabetes/hypertension required).",
    )
    args = parser.parse_args(argv)

    try:
        _, meta = compile_bundle(
            args.content_dir,
            args.output_dir,
            catalog_dir=args.catalog_dir,
            strict_v2=args.strict_v2,
        )
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    print(
        f"Clinic OS v{meta['schema_version']} bundle built successfully! "
        f"hash={meta['bundle_hash']} counts={meta['counts']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
