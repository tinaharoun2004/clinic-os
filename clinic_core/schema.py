"""Strict schema validation for Clinic OS v2.0 medical records."""

from __future__ import annotations

import datetime
import re
from typing import Any

SLUG_RE = re.compile(r"^[a-z0-9]+(?:_[a-z0-9]+)*$")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

VALID_RECORD_TYPES = {"drug", "disease", "case", "pearl"}
VALID_SAFETY_STATUSES = {"safe", "caution", "contraindicated"}
VALID_SETTINGS = {"er", "outpatient", "icu"}
VALID_CASE_SUBTYPES = {"clinical_case", "analyzed_rx"}
VALID_PEARL_SEVERITIES = {"info", "warning", "critical"}

# v2 protocol / prescription vocabularies (care + Bahmni + NSTG 2022)
VALID_PROTOCOL_BUCKETS = ("er", "outpatient", "intake", "progress")
VALID_THERAPY_LINES = {"first_line", "second_line", "alternative", "adjunct"}
VALID_PRIORITIES = {"routine", "urgent", "asap", "stat"}
VALID_DOSAGE_RULES = {"mg/kg", "mcg/kg", "ml/kg", "mg/m2", "fixed", "block"}
VALID_TIMING_UNITS = {"s", "min", "h", "d", "wk", "mo", "a"}
VALID_DOSE_TYPES = {"ordered", "calculated"}

# v2.1 Guided Clinical Drug Selector taxonomy (for specialty packs & UI browsing)
VALID_DRUG_CATEGORIES = {
    "analgesics",
    "antibiotics",
    "respiratory",
    "cardio",
    "gi",
    "endocrine",
    "cns",
    "urology",
    "dermatology",
    "ophthalmology_ent",
    "iv_fluids",
    "oncology",
    "vitamins",
    "other",
}
VALID_DRUG_POTENCIES = {"weak", "moderate", "strong", "maintenance", "emergency"}

CORE_SAFETY_FLAG_KEYS = (
    "asthma",
    "renal_impairment",
    "peptic_ulcer",
    "pregnancy",
    "elderly",
    "glaucoma_bph",
    "pediatric",
)

V2_SAFETY_FLAG_KEYS = (
    "diabetes",
    "hypertension",
)

SAFETY_FLAG_KEYS = CORE_SAFETY_FLAG_KEYS + V2_SAFETY_FLAG_KEYS


def _is_non_empty_str(val: Any) -> bool:
    return isinstance(val, str) and bool(val.strip())


def _is_positive_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and val > 0


def _is_non_negative_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and val >= 0


def _validate_sources(sources: Any, source: str, required: bool = False) -> list[str]:
    """Validate provenance references (reference, edition_or_year, section_or_page, verified_date)."""
    errors: list[str] = []
    if sources is None:
        if required:
            errors.append(
                f"{source}: 'sources' provenance list is required in strict v2 mode."
            )
        return errors

    if not isinstance(sources, list) or not sources:
        return [f"{source}: 'sources' must be a non-empty list of source objects."]

    for idx, item in enumerate(sources):
        if not isinstance(item, dict):
            errors.append(f"{source}: sources[{idx}] must be an object.")
            continue
        if not _is_non_empty_str(item.get("reference")):
            errors.append(f"{source}: sources[{idx}] missing required 'reference'.")
        ed = item.get("edition_or_year")
        if ed is None or (isinstance(ed, str) and not ed.strip()):
            errors.append(f"{source}: sources[{idx}] missing 'edition_or_year'.")
        vdate = item.get("verified_date")
        if vdate is not None:
            if isinstance(vdate, datetime.datetime):
                vdate_str = vdate.date().isoformat()
            elif isinstance(vdate, datetime.date):
                vdate_str = vdate.isoformat()
            elif isinstance(vdate, str):
                vdate_str = vdate.strip()
            else:
                vdate_str = ""
            if not ISO_DATE_RE.match(vdate_str):
                errors.append(
                    f"{source}: sources[{idx}].verified_date must be YYYY-MM-DD (got {vdate!r})."
                )
    return errors


def _validate_dosage_instruction(
    instr: Any, source: str, field_path: str
) -> list[str]:
    """Validate care-inspired structured DosageInstruction payload."""
    errors: list[str] = []
    if not isinstance(instr, dict):
        return [f"{source}: {field_path} must be an object."]

    dose_val = instr.get("dose_value")
    if dose_val is not None and not _is_positive_number(dose_val):
        errors.append(f"{source}: {field_path}.dose_value must be a positive number.")

    dose_type = instr.get("dose_type")
    if dose_type is not None and dose_type not in VALID_DOSE_TYPES:
        errors.append(
            f"{source}: {field_path}.dose_type must be in {sorted(VALID_DOSE_TYPES)}."
        )

    for ukey in ("period_unit", "duration_unit"):
        uval = instr.get(ukey)
        if uval is not None and uval not in VALID_TIMING_UNITS:
            errors.append(
                f"{source}: {field_path}.{ukey} must be in {sorted(VALID_TIMING_UNITS)} (got {uval!r})."
            )

    freq = instr.get("frequency")
    if freq is not None and not _is_positive_number(freq):
        errors.append(f"{source}: {field_path}.frequency must be a positive number.")

    period = instr.get("period")
    if period is not None and not _is_positive_number(period):
        errors.append(f"{source}: {field_path}.period must be a positive number.")

    dur_val = instr.get("duration_value")
    if dur_val is not None and not _is_positive_number(dur_val):
        errors.append(f"{source}: {field_path}.duration_value must be a positive number.")

    # care rule: scheduled dosing must specify duration unless PRN or chronic
    has_schedule = freq is not None or period is not None
    is_prn = bool(instr.get("as_needed"))
    is_chronic = bool(instr.get("chronic"))
    has_duration = dur_val is not None or _is_non_empty_str(instr.get("duration_text"))
    if has_schedule and not (has_duration or is_prn or is_chronic):
        errors.append(
            f"{source}: {field_path} has frequency/period without duration "
            f"(set 'duration_value', 'as_needed: true', or 'chronic: true')."
        )

    if is_prn and "as_needed_for" in instr and not _is_non_empty_str(instr.get("as_needed_for")):
        errors.append(f"{source}: {field_path}.as_needed_for must be a non-empty string.")

    seq = instr.get("sequence")
    if seq is not None and (not isinstance(seq, int) or isinstance(seq, bool) or seq < 1):
        errors.append(f"{source}: {field_path}.sequence must be an integer >= 1.")

    return errors


def _validate_weight_age_bands(bands: Any, source: str, field_path: str) -> list[str]:
    """Validate Bahmni-inspired weight/age dosing band rows."""
    errors: list[str] = []
    if not isinstance(bands, list) or not bands:
        return [f"{source}: {field_path} must be a non-empty list."]

    for idx, row in enumerate(bands):
        if not isinstance(row, dict):
            errors.append(f"{source}: {field_path}[{idx}] must be an object.")
            continue
        rule = row.get("rule")
        if rule not in VALID_DOSAGE_RULES:
            errors.append(
                f"{source}: {field_path}[{idx}].rule must be in {sorted(VALID_DOSAGE_RULES)} (got {rule!r})."
            )
        if not _is_positive_number(row.get("dose_value")):
            errors.append(f"{source}: {field_path}[{idx}].dose_value must be > 0.")
        if not _is_non_empty_str(row.get("dose_unit")):
            errors.append(f"{source}: {field_path}[{idx}].dose_unit is required.")

        min_w, max_w = row.get("min_weight_kg"), row.get("max_weight_kg")
        if min_w is not None and not _is_non_negative_number(min_w):
            errors.append(f"{source}: {field_path}[{idx}].min_weight_kg must be >= 0.")
        if max_w is not None and not _is_positive_number(max_w):
            errors.append(f"{source}: {field_path}[{idx}].max_weight_kg must be > 0.")
        if (
            _is_non_negative_number(min_w)
            and _is_positive_number(max_w)
            and min_w > max_w
        ):
            errors.append(f"{source}: {field_path}[{idx}] min_weight_kg cannot exceed max_weight_kg.")

        min_a, max_a = row.get("min_age_months"), row.get("max_age_months")
        if min_a is not None and not _is_non_negative_number(min_a):
            errors.append(f"{source}: {field_path}[{idx}].min_age_months must be >= 0.")
        if max_a is not None and not _is_positive_number(max_a):
            errors.append(f"{source}: {field_path}[{idx}].max_age_months must be > 0.")
        if (
            _is_non_negative_number(min_a)
            and _is_positive_number(max_a)
            and min_a > max_a
        ):
            errors.append(f"{source}: {field_path}[{idx}] min_age_months cannot exceed max_age_months.")

    return errors


def collect_v2_warnings(record: dict[str, Any], source: str = "<unknown>") -> list[str]:
    """Return non-fatal v2 upgrade warnings for legacy v1 records."""
    warnings: list[str] = []
    if not isinstance(record, dict):
        return warnings

    rec_type = record.get("type")
    if rec_type in {"drug", "disease"} and not record.get("sources"):
        warnings.append(f"{source}: missing v2 'sources' provenance metadata.")

    if rec_type == "drug":
        safety = record.get("safety_flags") or {}
        if isinstance(safety, dict):
            for flag_key in V2_SAFETY_FLAG_KEYS:
                if flag_key not in safety:
                    warnings.append(
                        f"{source}: drug missing v2 safety flag '{flag_key}'."
                    )
    return warnings


def validate_record(
    record: dict[str, Any],
    source: str = "<unknown>",
    strict_v2: bool = False,
) -> list[str]:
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
        errors.extend(_validate_drug(record, source, strict_v2=strict_v2))
    elif rec_type == "disease":
        errors.extend(_validate_disease(record, source, strict_v2=strict_v2))
    elif rec_type == "case":
        errors.extend(_validate_case(record, source))
    elif rec_type == "pearl":
        errors.extend(_validate_pearl(record, source))

    return errors


def _validate_safety_flag_entry(
    flag_key: str, entry: Any, source: str
) -> list[str]:
    errors: list[str] = []
    if not isinstance(entry, dict):
        return [f"{source}: safety_flags.{flag_key} must be an object."]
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
    return errors


def _validate_drug(
    record: dict[str, Any], source: str, strict_v2: bool = False
) -> list[str]:
    errors: list[str] = []

    for field in ("generic_name", "arabic_name", "drug_class"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: drug missing required string field '{field}'.")

    # Optional v2.1 Guided Drug Selector & Triple Imaging fields
    if "category" in record and record.get("category") is not None:
        if record.get("category") not in VALID_DRUG_CATEGORIES:
            errors.append(
                f"{source}: 'category' must be in {sorted(VALID_DRUG_CATEGORIES)} (got {record.get('category')!r})."
            )
    if "subclass" in record and record.get("subclass") is not None:
        if not _is_non_empty_str(record.get("subclass")):
            errors.append(f"{source}: 'subclass' must be a non-empty string if provided.")
    if "potency" in record and record.get("potency") is not None:
        if record.get("potency") not in VALID_DRUG_POTENCIES:
            errors.append(
                f"{source}: 'potency' must be in {sorted(VALID_DRUG_POTENCIES)} (got {record.get('potency')!r})."
            )
    if "image" in record and record.get("image") is not None:
        if not _is_non_empty_str(record.get("image")):
            errors.append(f"{source}: 'image' must be a non-empty relative path string if provided.")

    # Optional v2 descriptive fields
    if "mechanism_of_action" in record and not _is_non_empty_str(record.get("mechanism_of_action")):
        errors.append(f"{source}: 'mechanism_of_action' must be a non-empty string if provided.")

    if "indications" in record:
        inds = record.get("indications")
        if not isinstance(inds, list) or not all(_is_non_empty_str(x) for x in inds):
            errors.append(f"{source}: 'indications' must be a list of non-empty strings.")

    if "storage_guidelines" in record:
        sg = record.get("storage_guidelines")
        if isinstance(sg, str):
            if not sg.strip():
                errors.append(f"{source}: 'storage_guidelines' cannot be empty.")
        elif isinstance(sg, list):
            for idx, item in enumerate(sg):
                if isinstance(item, str):
                    if not item.strip():
                        errors.append(f"{source}: storage_guidelines[{idx}] cannot be empty.")
                elif isinstance(item, dict):
                    if not _is_non_empty_str(item.get("note")):
                        errors.append(f"{source}: storage_guidelines[{idx}] missing 'note'.")
                else:
                    errors.append(f"{source}: storage_guidelines[{idx}] must be string or object.")
        else:
            errors.append(f"{source}: 'storage_guidelines' must be a string or list.")

    if "default_prescription" in record and record.get("default_prescription") is not None:
        errors.extend(
            _validate_dosage_instruction(
                record.get("default_prescription"), source, "default_prescription"
            )
        )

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
            for num_key in ("strength_mg", "volume_ml", "mg_per_ml"):
                if num_key in form and form[num_key] is not None and not _is_positive_number(form[num_key]):
                    errors.append(f"{source}: formulations[{idx}].{num_key} must be > 0.")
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
        elif peds.get("weight_age_bands") is not None:
            errors.extend(
                _validate_weight_age_bands(
                    peds.get("weight_age_bands"), source, "dosing.pediatric.weight_age_bands"
                )
            )

    safety = record.get("safety_flags")
    if not isinstance(safety, dict):
        errors.append(f"{source}: drug missing 'safety_flags' mapping.")
    else:
        required_flags = SAFETY_FLAG_KEYS if strict_v2 else CORE_SAFETY_FLAG_KEYS
        for flag_key in required_flags:
            if flag_key not in safety:
                errors.append(f"{source}: safety_flags missing required key '{flag_key}'.")
                continue
            errors.extend(_validate_safety_flag_entry(flag_key, safety[flag_key], source))
        # Always validate v2 flags (diabetes, hypertension) whenever present
        if not strict_v2:
            for flag_key in V2_SAFETY_FLAG_KEYS:
                if flag_key in safety:
                    errors.extend(_validate_safety_flag_entry(flag_key, safety[flag_key], source))

    side_effects = record.get("common_side_effects")
    if not isinstance(side_effects, list) or not side_effects:
        errors.append(f"{source}: drug must list at least one entry in 'common_side_effects'.")
    else:
        for idx, se in enumerate(side_effects):
            if not isinstance(se, dict) or not _is_non_empty_str(se.get("effect")):
                errors.append(f"{source}: common_side_effects[{idx}] missing 'effect'.")

    errors.extend(_validate_sources(record.get("sources"), source, required=strict_v2))
    return errors


def _validate_disease(
    record: dict[str, Any], source: str, strict_v2: bool = False
) -> list[str]:
    errors: list[str] = []

    for field in ("title_en", "title_ar"):
        if not _is_non_empty_str(record.get(field)):
            errors.append(f"{source}: disease missing '{field}'.")

    if "definition" in record and not _is_non_empty_str(record.get("definition")):
        errors.append(f"{source}: disease 'definition' must be a non-empty string.")

    if "icd11" in record and not _is_non_empty_str(record.get("icd11")):
        errors.append(f"{source}: disease 'icd11' must be a non-empty string.")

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

    # Either legacy clinical_picture or v2 grouped clinical_features must be present
    cp = record.get("clinical_picture")
    cf = record.get("clinical_features")
    has_cp = isinstance(cp, list) and len(cp) > 0
    has_cf = isinstance(cf, list) and len(cf) > 0
    if not has_cp and not has_cf:
        errors.append(
            f"{source}: disease must have non-empty 'clinical_picture' or 'clinical_features'."
        )
    if cf is not None:
        if not isinstance(cf, list):
            errors.append(f"{source}: 'clinical_features' must be a list of groups.")
        else:
            for idx, grp in enumerate(cf):
                if not isinstance(grp, dict) or not _is_non_empty_str(grp.get("group")):
                    errors.append(f"{source}: clinical_features[{idx}] missing 'group'.")
                feats = grp.get("features") if isinstance(grp, dict) else None
                if not isinstance(feats, list) or not feats:
                    errors.append(f"{source}: clinical_features[{idx}] must have non-empty 'features'.")

    red_flags = record.get("red_flags")
    if not isinstance(red_flags, list) or not red_flags:
        errors.append(f"{source}: disease must have non-empty 'red_flags'.")

    # Optional v2 NSTG/care sections
    if "treatment_plan" in record and record.get("treatment_plan") is not None:
        tp = record.get("treatment_plan")
        if not isinstance(tp, dict):
            errors.append(f"{source}: 'treatment_plan' must be an object.")
        else:
            for sec in ("goals", "non_drug", "supportive_measures", "adverse_reactions_and_cautions"):
                val = tp.get(sec)
                if val is not None and (not isinstance(val, list) or not all(_is_non_empty_str(x) for x in val)):
                    errors.append(f"{source}: treatment_plan.{sec} must be a list of strings.")

    if "surgical_treatment" in record and record.get("surgical_treatment") is not None:
        st = record.get("surgical_treatment")
        if isinstance(st, list):
            if not all(_is_non_empty_str(x) for x in st):
                errors.append(f"{source}: surgical_treatment list items must be non-empty strings.")
        elif isinstance(st, dict):
            for k in ("indications", "procedures", "referral_criteria"):
                v = st.get(k)
                if v is not None and not isinstance(v, list):
                    errors.append(f"{source}: surgical_treatment.{k} must be a list.")
        else:
            errors.append(f"{source}: 'surgical_treatment' must be a list or object.")

    if "do_not_prescribe" in record and record.get("do_not_prescribe") is not None:
        dnp = record.get("do_not_prescribe")
        if not isinstance(dnp, list):
            errors.append(f"{source}: 'do_not_prescribe' must be a list.")
        else:
            for idx, entry in enumerate(dnp):
                if not isinstance(entry, dict):
                    errors.append(f"{source}: do_not_prescribe[{idx}] must be an object.")
                    continue
                if not _is_non_empty_str(entry.get("item")) and not _is_non_empty_str(entry.get("drug_id")):
                    errors.append(
                        f"{source}: do_not_prescribe[{idx}] must include 'item' or 'drug_id'."
                    )
                if not _is_non_empty_str(entry.get("reason")):
                    errors.append(f"{source}: do_not_prescribe[{idx}] missing 'reason'.")

    for list_opt in ("complications", "prevention"):
        if list_opt in record and record.get(list_opt) is not None:
            val = record.get(list_opt)
            if not isinstance(val, list) or not all(_is_non_empty_str(x) for x in val):
                errors.append(f"{source}: '{list_opt}' must be a list of non-empty strings.")

    protocols = record.get("protocols")
    if not isinstance(protocols, dict):
        errors.append(f"{source}: disease missing 'protocols' object.")
    else:
        total_steps = 0
        for bucket_name in VALID_PROTOCOL_BUCKETS:
            steps = protocols.get(bucket_name)
            if steps is None:
                continue
            if not isinstance(steps, list):
                errors.append(f"{source}: protocols.{bucket_name} must be a list.")
                continue
            total_steps += len(steps)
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
                line = step.get("line")
                if line is not None and line not in VALID_THERAPY_LINES:
                    errors.append(
                        f"{source}: protocols.{bucket_name}[{idx}].line must be in {sorted(VALID_THERAPY_LINES)}."
                    )
                prio = step.get("priority")
                if prio is not None and prio not in VALID_PRIORITIES:
                    errors.append(
                        f"{source}: protocols.{bucket_name}[{idx}].priority must be in {sorted(VALID_PRIORITIES)}."
                    )
                if step.get("dosage_instruction") is not None:
                    errors.extend(
                        _validate_dosage_instruction(
                            step.get("dosage_instruction"),
                            source,
                            f"protocols.{bucket_name}[{idx}].dosage_instruction",
                        )
                    )
                calc_rule = step.get("calc_rule")
                if isinstance(calc_rule, dict):
                    rname = calc_rule.get("rule")
                    if rname is not None and rname not in VALID_DOSAGE_RULES:
                        errors.append(
                            f"{source}: protocols.{bucket_name}[{idx}].calc_rule.rule must be in {sorted(VALID_DOSAGE_RULES)}."
                        )
                    if calc_rule.get("weight_bands") is not None:
                        errors.extend(
                            _validate_weight_age_bands(
                                calc_rule.get("weight_bands"),
                                source,
                                f"protocols.{bucket_name}[{idx}].calc_rule.weight_bands",
                            )
                        )
        if total_steps == 0:
            errors.append(
                f"{source}: disease protocols must have at least one step across {list(VALID_PROTOCOL_BUCKETS)}."
            )

    errors.extend(_validate_sources(record.get("sources"), source, required=strict_v2))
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

    patient = record.get("patient")
    if isinstance(patient, dict) and patient.get("safety_flags") is not None:
        pflags = patient.get("safety_flags")
        if not isinstance(pflags, list):
            errors.append(f"{source}: patient.safety_flags must be a list.")
        else:
            unknown = set(pflags) - set(SAFETY_FLAG_KEYS)
            if unknown:
                errors.append(
                    f"{source}: patient.safety_flags contains unknown flag(s) {sorted(unknown)}."
                )

    rx = record.get("prescription")
    if rx is not None:
        if not isinstance(rx, list):
            errors.append(f"{source}: case 'prescription' must be a list.")
        else:
            for idx, item in enumerate(rx):
                if not isinstance(item, dict) or not _is_non_empty_str(item.get("drug_id")):
                    errors.append(f"{source}: prescription[{idx}] must include 'drug_id'.")
                elif item.get("dosage_instruction") is not None:
                    errors.extend(
                        _validate_dosage_instruction(
                            item.get("dosage_instruction"),
                            source,
                            f"prescription[{idx}].dosage_instruction",
                        )
                    )

    errors.extend(_validate_sources(record.get("sources"), source, required=False))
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

    errors.extend(_validate_sources(record.get("sources"), source, required=False))
    return errors
