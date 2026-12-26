"""Strict schema validation for Clinic OS medical records."""

from __future__ import annotations

import re
from typing import Any

SLUG_RE = re.compile(r"^[a-z0-9]+(?:_[a-z0-9]+)*$")

VALID_RECORD_TYPES = {"drug", "disease", "case", "pearl"}
VALID_SAFETY_STATUSES = {"safe", "caution", "contraindicated"}
VALID_SETTINGS = {"er", "outpatient", "icu"}
VALID_CASE_SUBTYPES = {"clinical_case", "analyzed_rx"}
VALID_PEARL_SEVERITIES = {"info", "warning", "critical"}

SAFETY_FLAG_KEYS = (
    "asthma",
    "renal_impairment",
    "peptic_ulcer",
    "pregnancy",
    "elderly",
    "glaucoma_bph",
    "pediatric",
)


def _is_non_empty_str(val: Any) -> bool:
    return isinstance(val, str) and bool(val.strip())


def validate_record(record: dict[str, Any], source: str = "<unknown>") -> list[str]:
    """Validate a single parsed YAML record and return a list of error messages."""
    errors: list[str] = []

    if not isinstance(record, dict):
        return [f"{source}: frontmatter must be a YAML mapping/object."]

    rec_id = record.get("id")
    rec_type = record.get("type")

    if not _is_non_empty_str(rec_id) or not SLUG_RE.match(str(rec_id)):
        errors.append(
            f"{source}: 'id' must be a lowercase snake_case slug (got {rec_id!r})."
        )

    if rec_type not in VALID_RECORD_TYPES:
        errors.append(
            f"{source}: 'type' must be one of {sorted(VALID_RECORD_TYPES)} (got {rec_type!r})."
        )
        return errors

    if rec_type == "drug":
        errors.extend(_validate_drug(record, source))
    elif rec_type == "disease":
        errors.extend(_validate_disease(record, source))
    elif rec_type == "case":
        errors.extend(_validate_case(record, source))
    elif rec_type == "pearl":
        errors.extend(_validate_pearl(record, source))

    return errors


def _validate_drug(record: dict[str, Any], source: str) -> list[str]:
    errors: list[str] = []

    for field in ("generic_name", "arabic_name", "drug_class"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: drug missing required string field '{field}'.")

    brands = record.get("egyptian_brands")
    if not isinstance(brands, list) or not brands:
        errors.append(f"{source}: drug must define at least one item in 'egyptian_brands'.")
    else:
        for idx, brand in enumerate(brands):
            if not isinstance(brand, dict) or not _is_non_empty_str(brand.get("name")):
                errors.append(f"{source}: egyptian_brands[{idx}] must have a 'name'.")

    formulations = record.get("formulations")
    has_injectable = False
    if not isinstance(formulations, list) or not formulations:
        errors.append(f"{source}: drug must define at least one item in 'formulations'.")
    else:
        for idx, form in enumerate(formulations):
            if not isinstance(form, dict):
                errors.append(f"{source}: formulations[{idx}] must be an object.")
                continue
            for fkey in ("form", "label"):
                if not _is_non_empty_str(form.get(fkey)):
                    errors.append(f"{source}: formulations[{idx}] missing '{fkey}'.")
            routes = form.get("allowed_routes")
            if not isinstance(routes, list) or not routes:
                errors.append(f"{source}: formulations[{idx}] must list 'allowed_routes'.")
            else:
                upper_routes = {str(r).upper() for r in routes}
                if any(r.startswith("IV") or r == "IM" for r in upper_routes):
                    has_injectable = True
            for fidx, forb in enumerate(form.get("forbidden_routes") or []):
                if not isinstance(forb, dict) or not _is_non_empty_str(forb.get("route")):
                    errors.append(
                        f"{source}: formulations[{idx}].forbidden_routes[{fidx}] missing 'route'."
                    )
                if not _is_non_empty_str(forb.get("reason")):
                    errors.append(
                        f"{source}: formulations[{idx}].forbidden_routes[{fidx}] missing 'reason'."
                    )

    if has_injectable:
        iv_compat = record.get("iv_compatibility")
        if not isinstance(iv_compat, dict) or not _is_non_empty_str(iv_compat.get("notes")):
            errors.append(
                f"{source}: injectable drug must include 'iv_compatibility' with 'notes'."
            )

    dosing = record.get("dosing")
    if not isinstance(dosing, dict):
        errors.append(f"{source}: drug missing 'dosing' section.")
    else:
        adult = dosing.get("adult")
        if not isinstance(adult, dict) or not _is_non_empty_str(adult.get("standard")):
            errors.append(f"{source}: dosing.adult.standard is required.")
        peds = dosing.get("pediatric")
        if not isinstance(peds, dict) or not isinstance(peds.get("allowed"), bool):
            errors.append(f"{source}: dosing.pediatric.allowed (true/false) is required.")

    safety = record.get("safety_flags")
    if not isinstance(safety, dict):
        errors.append(f"{source}: drug missing 'safety_flags' mapping.")
    else:
        for flag_key in SAFETY_FLAG_KEYS:
            entry = safety.get(flag_key)
            if not isinstance(entry, dict):
                errors.append(f"{source}: safety_flags missing required key '{flag_key}'.")
                continue
            status = entry.get("status")
            if status not in VALID_SAFETY_STATUSES:
                errors.append(
                    f"{source}: safety_flags.{flag_key}.status must be in "
                    f"{sorted(VALID_SAFETY_STATUSES)} (got {status!r})."
                )
            elif status in {"caution", "contraindicated"} and not _is_non_empty_str(
                entry.get("reason")
            ):
                errors.append(
                    f"{source}: safety_flags.{flag_key} with status '{status}' requires a 'reason'."
                )

    side_effects = record.get("common_side_effects")
    if not isinstance(side_effects, list) or not side_effects:
        errors.append(f"{source}: drug must list at least one entry in 'common_side_effects'.")
    else:
        for idx, se in enumerate(side_effects):
            if not isinstance(se, dict) or not _is_non_empty_str(se.get("effect")):
                errors.append(f"{source}: common_side_effects[{idx}] missing 'effect'.")

    return errors


def _validate_disease(record: dict[str, Any], source: str) -> list[str]:
    errors: list[str] = []

    for field in ("title_en", "title_ar"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: disease missing '{field}'.")

    specialty = record.get("specialty")
    if not isinstance(specialty, list) or not specialty:
        errors.append(f"{source}: disease must list at least one 'specialty'.")

    setting = record.get("setting")
    if not isinstance(setting, list) or not setting:
        errors.append(f"{source}: disease must list at least one 'setting'.")
    else:
        invalid = set(setting) - VALID_SETTINGS
        if invalid:
            errors.append(f"{source}: invalid disease settings {sorted(invalid)}.")

    for list_field in ("clinical_picture", "red_flags"):
        val = record.get(list_field)
        if not isinstance(val, list) or not val:
            errors.append(f"{source}: disease must have non-empty '{list_field}'.")

    protocols = record.get("protocols")
    if not isinstance(protocols, dict):
        errors.append(f"{source}: disease missing 'protocols' object.")
    else:
        er_steps = protocols.get("er") or []
        opd_steps = protocols.get("outpatient") or []
        if not er_steps and not opd_steps:
            errors.append(
                f"{source}: disease protocols must have at least one 'er' or 'outpatient' step."
            )
        for bucket_name, steps in (("er", er_steps), ("outpatient", opd_steps)):
            if not isinstance(steps, list):
                errors.append(f"{source}: protocols.{bucket_name} must be a list.")
                continue
            for idx, step in enumerate(steps):
                if not isinstance(step, dict):
                    errors.append(f"{source}: protocols.{bucket_name}[{idx}] must be an object.")
                    continue
                if not _is_non_empty_str(step.get("drug_id")) and not _is_non_empty_str(
                    step.get("action")
                ):
                    errors.append(
                        f"{source}: protocols.{bucket_name}[{idx}] must include 'drug_id' or 'action'."
                    )

    return errors


def _validate_case(record: dict[str, Any], source: str) -> list[str]:
    errors: list[str] = []

    if record.get("subtype") not in VALID_CASE_SUBTYPES:
        errors.append(
            f"{source}: case 'subtype' must be in {sorted(VALID_CASE_SUBTYPES)}."
        )

    for field in ("title_en", "title_ar", "assessment"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: case missing '{field}'.")

    presentation = record.get("presentation")
    if not presentation or not isinstance(presentation, (str, list)):
        errors.append(f"{source}: case missing 'presentation'.")

    rx = record.get("prescription")
    if rx is not None:
        if not isinstance(rx, list):
            errors.append(f"{source}: case 'prescription' must be a list.")
        else:
            for idx, item in enumerate(rx):
                if not isinstance(item, dict) or not _is_non_empty_str(item.get("drug_id")):
                    errors.append(f"{source}: prescription[{idx}] must include 'drug_id'.")

    return errors


def _validate_pearl(record: dict[str, Any], source: str) -> list[str]:
    errors: list[str] = []

    for field in ("title_en", "title_ar", "summary"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: pearl missing '{field}'.")

    if record.get("severity") not in VALID_PEARL_SEVERITIES:
        errors.append(
            f"{source}: pearl 'severity' must be in {sorted(VALID_PEARL_SEVERITIES)}."
        )

    return errors
