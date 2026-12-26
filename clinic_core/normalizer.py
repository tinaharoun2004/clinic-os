"""Arabic & English text normalization for instant offline search."""

from __future__ import annotations

import re
from typing import Iterable

ARABIC_DIACRITICS_RE = re.compile(r"[\u064B-\u065F\u0670\u0640]")
NON_SEARCH_CHARS_RE = re.compile(r"[^\w\s\u0600-\u06FF]+")
MULTI_SPACE_RE = re.compile(r"\s+")

ARABIC_CHAR_MAP = str.maketrans(
    {
        "أ": "ا",
        "إ": "ا",
        "آ": "ا",
        "ٱ": "ا",
        "ة": "ه",
        "ى": "ي",
        "ؤ": "و",
        "ئ": "ي",
    }
)


def normalize_text(value: str | None) -> str:
    """Normalize Arabic & English text into a clean searchable string."""
    if not value:
        return ""
    text = str(value).strip().lower()
    text = ARABIC_DIACRITICS_RE.sub("", text)
    text = text.translate(ARABIC_CHAR_MAP)
    text = NON_SEARCH_CHARS_RE.sub(" ", text)
    text = MULTI_SPACE_RE.sub(" ", text).strip()
    return text


def build_search_blob(parts: Iterable[object]) -> str:
    """Flatten nested strings/lists into one deduplicated normalized search string."""
    tokens: list[str] = []
    seen: set[str] = set()

    def _collect(item: object) -> None:
        if item is None:
            return
        if isinstance(item, str):
            norm = normalize_text(item)
            if norm and norm not in seen:
                seen.add(norm)
                tokens.append(norm)
        elif isinstance(item, dict):
            for val in item.values():
                _collect(val)
        elif isinstance(item, (list, tuple, set)):
            for val in item:
                _collect(val)

    for part in parts:
        _collect(part)

    return " | ".join(tokens)
