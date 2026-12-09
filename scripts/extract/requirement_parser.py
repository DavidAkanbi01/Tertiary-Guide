"""
Structured parser for Nigerian JAMB Brochure O'Level requirements, UTME subject
combinations, and institution-specific Special Consideration (Waiver) Remarks.

Design principles:
- Preserve original brochure wording verbatim.
- Strip explicit negations (e.g., "not Literature in English") before matching
  subject names so excluded subjects are never falsely marked required.
- Never conflate distinct subjects (Mathematics vs Further Mathematics,
  English Language vs Literature in English, Economics vs Commerce).
- Never invent missing fields (return None if credits/sittings are not stated).
"""

import re
from typing import Any
from reference_data import SUBJECT_ALIAS_MAP, SORTED_SUBJECT_TERMS

# Precompile longest-first subject regex pattern
_ESCAPED_TERMS = [re.escape(t) for t in SORTED_SUBJECT_TERMS]
_SUBJECT_PATTERN = re.compile(
    r"(?<![A-Za-z])(" + "|".join(_ESCAPED_TERMS) + r")(?![A-Za-z])",
    flags=re.IGNORECASE,
)

# Phrases that explicitly negate a subject so we don't extract it as required
_NEGATION_PATTERNS = [
    re.compile(r"\(?\s*not\s+literature\s+in\s+english\s*\)?", re.IGNORECASE),
    re.compile(r"\(?\s*excluding\s+[A-Za-z\s,&/]+?\)?(?=[.,;]|$)", re.IGNORECASE),
    re.compile(r"\bdoes\s+not\s+accept\s+[^.;]+", re.IGNORECASE),
    re.compile(r"\bnot\s+accepted\b", re.IGNORECASE),
]

_WORD_TO_NUM = {
    "one": 1, "1": 1,
    "two": 2, "2": 2,
    "three": 3, "3": 3,
    "four": 4, "4": 4,
    "five": 5, "5": 5,
    "six": 6, "6": 6,
}


def clean_whitespace(text: str) -> str:
    if not text:
        return ""
    return re.sub(r"\s+", " ", text).strip()


def extract_subjects_from_phrase(phrase: str) -> list[str]:
    """Return unique canonical subject names in order of appearance, ignoring negated subjects."""
    if not phrase:
        return []
    sanitized = phrase
    for pat in _NEGATION_PATTERNS:
        sanitized = pat.sub(" ", sanitized)

    found: list[str] = []
    seen: set[str] = set()
    for match in _SUBJECT_PATTERN.finditer(sanitized):
        raw = match.group(1).lower()
        canonical = SUBJECT_ALIAS_MAP.get(raw)
        if canonical and canonical not in seen:
            # Avoid matching bare "English" inside "Literature in English" (already handled by longest-first)
            seen.add(canonical)
            found.append(canonical)
    return found


def parse_credit_count(text: str) -> int | None:
    m = re.search(
        r"\b(five|four|six|three|5|4|6|3)\s*(?:\(\s*\d\s*\))?\s*(?:ssc|ssce|'o'\s*level|o'level|o\s*level)?\s*(?:credit|credits)\b",
        text,
        flags=re.IGNORECASE,
    )
    if m:
        return _WORD_TO_NUM.get(m.group(1).lower())
    m2 = re.search(r"\b(five|four|six|5|4|6)\s*\(\s*(\d)\s*\)", text, flags=re.IGNORECASE)
    if m2:
        return int(m2.group(2))
    return None


def parse_max_sittings(text: str) -> int | None:
    lower = text.lower()
    if re.search(r"\b(?:one|1)\s*(?:\(\s*1\s*\))?\s*sitting\b", lower):
        return 1
    if re.search(r"\b(?:two|2)\s*(?:\(\s*2\s*\))?\s*sittings?\b", lower):
        return 2
    return None


def parse_accepted_exams(text: str, institution_category: str = "University") -> list[str]:
    lower = text.lower()
    exams: list[str] = []
    if any(k in lower for k in ["ssc", "ssce", "o'level", "'o' level", "o level", "waec", "neco", "gce"]):
        exams.extend(["WAEC", "NECO"])
    if "nabteb" in lower or institution_category in ("Polytechnic", "Monotechnic", "Innovation Enterprise Institution"):
        if "NABTEB" not in exams:
            exams.append("NABTEB")
    if "tc ii" in lower or "tcii" in lower or "grade ii" in lower:
        if "TC II" not in exams:
            exams.append("TC II")
    if not exams:
        exams = ["WAEC", "NECO"]
    return exams


def parse_olevel_requirements(raw_text: str, institution_category: str = "University") -> dict[str, Any]:
    """
    Parse an O'Level requirement paragraph into structured compulsory subjects
    and optional choice groups.
    """
    text = clean_whitespace(raw_text)
    if not text:
        return {
            "summary": "",
            "min_credits": None,
            "max_sittings": None,
            "accepted_exams": [],
            "clauses": [],
            "parse_confidence": "incomplete",
        }

    min_credits = parse_credit_count(text)
    max_sittings = parse_max_sittings(text)
    accepted_exams = parse_accepted_exams(text, institution_category)

    # Split compulsory prefix vs choice clause ("and any one (1) of ...", "and two (2) from ...", "plus one of ...")
    choice_split = re.search(
        r"\b(?:and|plus|,)?\s*(?:any\s+)?(one|two|three|four|1|2|3|4)\s*(?:\(\s*\d\s*\))?\s*(?:other\s+)?(?:relevant\s+)?(?:subjects?\s+)?(?:of|from|chosen\s+from)\b",
        text,
        flags=re.IGNORECASE,
    )

    clauses: list[dict[str, Any]] = []
    seen_compulsory: set[str] = set()

    if choice_split:
        prefix = text[: choice_split.start()]
        suffix = text[choice_split.end() :]
        pick_count = _WORD_TO_NUM.get(choice_split.group(1).lower(), 1)

        compulsory = extract_subjects_from_phrase(prefix)
        for subj in compulsory:
            seen_compulsory.add(subj)
            clauses.append({
                "subject": subj,
                "min_grade": "C6",
                "requirement_type": "compulsory",
                "group_label": None,
                "group_pick_count": None,
            })

        choice_subjects = [s for s in extract_subjects_from_phrase(suffix) if s not in seen_compulsory]
        if choice_subjects:
            label = f"Any {pick_count} of: {', '.join(choice_subjects)}"
            for subj in choice_subjects:
                clauses.append({
                    "subject": subj,
                    "min_grade": "C6",
                    "requirement_type": "choice_group",
                    "group_label": label,
                    "group_pick_count": pick_count,
                })
    else:
        # Handle "A or B" patterns carefully (e.g., "Biology or Agricultural Science")
        sanitized = text
        for pat in _NEGATION_PATTERNS:
            sanitized = pat.sub(" ", sanitized)

        # Look for explicit inline "SubjectA or SubjectB"
        or_groups: list[list[str]] = []
        or_used: set[str] = set()
        for m in re.finditer(
            r"(" + "|".join(_ESCAPED_TERMS) + r")\s+(?:or|/)\s+(" + "|".join(_ESCAPED_TERMS) + r")",
            sanitized,
            flags=re.IGNORECASE,
        ):
            s1 = SUBJECT_ALIAS_MAP.get(m.group(1).lower())
            s2 = SUBJECT_ALIAS_MAP.get(m.group(2).lower())
            if s1 and s2 and s1 != s2:
                or_groups.append([s1, s2])
                or_used.add(s1)
                or_used.add(s2)

        all_subjs = extract_subjects_from_phrase(text)
        for subj in all_subjs:
            if subj not in or_used:
                seen_compulsory.add(subj)
                clauses.append({
                    "subject": subj,
                    "min_grade": "C6",
                    "requirement_type": "compulsory",
                    "group_label": None,
                    "group_pick_count": None,
                })
        for grp in or_groups:
            label = f"Either {' or '.join(grp)}"
            for subj in grp:
                clauses.append({
                    "subject": subj,
                    "min_grade": "C6",
                    "requirement_type": "choice_group",
                    "group_label": label,
                    "group_pick_count": 1,
                })

    # Detect explicit pass (D7/E8) exception for English or Mathematics
    if re.search(r"\bpass\s+in\s+english\b", text, flags=re.IGNORECASE):
        for c in clauses:
            if c["subject"] == "English Language":
                c["min_grade"] = "E8"
    if re.search(r"\bpass\s+in\s+mathematics\b", text, flags=re.IGNORECASE):
        for c in clauses:
            if c["subject"] == "Mathematics":
                c["min_grade"] = "E8"

    confidence = "structured" if clauses else "unstructured_text"
    return {
        "summary": text,
        "min_credits": min_credits,
        "max_sittings": max_sittings,
        "accepted_exams": accepted_exams,
        "clauses": clauses,
        "parse_confidence": confidence,
    }


def parse_utme_subjects(raw_text: str) -> dict[str, Any]:
    """
    Parse JAMB UTME subject combination text.
    Note: JAMB UTME always includes Use of English as the compulsory 1st subject
    plus the 3 subjects documented in the brochure table.
    """
    text = clean_whitespace(raw_text)
    if not text:
        return {"summary": "", "clauses": []}

    clauses: list[dict[str, Any]] = [
        {
            "subject": "English Language",
            "requirement_type": "compulsory",
            "group_label": None,
            "group_pick_count": None,
            "notes": "Use of English (compulsory for all UTME candidates)",
        }
    ]
    seen: set[str] = {"English Language"}

    choice_split = re.search(
        r"\b(?:and|plus|,)?\s*(?:any\s+)?(one|two|three|1|2|3)\s*(?:\(\s*\d\s*\))?\s*(?:other\s+)?(?:subjects?\s+)?(?:of|from)\b",
        text,
        flags=re.IGNORECASE,
    )

    if choice_split:
        prefix = text[: choice_split.start()]
        suffix = text[choice_split.end() :]
        pick_count = _WORD_TO_NUM.get(choice_split.group(1).lower(), 1)
        for s in extract_subjects_from_phrase(prefix):
            if s not in seen:
                seen.add(s)
                clauses.append({
                    "subject": s,
                    "requirement_type": "compulsory",
                    "group_label": None,
                    "group_pick_count": None,
                    "notes": None,
                })
        choice_subjs = [s for s in extract_subjects_from_phrase(suffix) if s not in seen]
        if choice_subjs:
            label = f"Any {pick_count} of: {', '.join(choice_subjs)}"
            for s in choice_subjs:
                clauses.append({
                    "subject": s,
                    "requirement_type": "choice_group",
                    "group_label": label,
                    "group_pick_count": pick_count,
                    "notes": None,
                })
    else:
        for s in extract_subjects_from_phrase(text):
            if s not in seen:
                seen.add(s)
                clauses.append({
                    "subject": s,
                    "requirement_type": "compulsory",
                    "group_label": None,
                    "group_pick_count": None,
                    "notes": None,
                })

    return {"summary": text, "clauses": clauses}


def parse_waiver_remarks(raw_remarks: str, institution_codes: list[str]) -> dict[str, dict[str, list[str]]]:
    """
    Parse the SPECIAL CONSIDERATION (WAIVER) REMARKS column into institution-specific
    remarks partitioned by section: 'direct_entry', 'utme_olevel', 'utme_subjects', 'general'.

    Returns: { inst_code: { 'direct_entry': [...], 'utme_olevel': [...], 'utme_subjects': [...], 'general': [...] } }
    """
    if not raw_remarks or not institution_codes:
        return {}

    text = raw_remarks.replace("\r", "\n")
    # Split into sections based on standard JAMB headings
    section_headers = list(
        re.finditer(
            r"(?m)^\s*(DIRECT\s+ENTRY|UTME\s+SUBJECTS?|UTME)\s*:?\s*$",
            text,
            flags=re.IGNORECASE,
        )
    )

    sections: list[tuple[str, str]] = []
    if not section_headers:
        sections.append(("general", text))
    else:
        if section_headers[0].start() > 0:
            lead = text[: section_headers[0].start()].strip()
            if lead:
                sections.append(("general", lead))
        for idx, m in enumerate(section_headers):
            hdr = re.sub(r"\s+", " ", m.group(1).upper()).strip()
            end = section_headers[idx + 1].start() if idx + 1 < len(section_headers) else len(text)
            body = text[m.end() : end].strip()
            if "DIRECT ENTRY" in hdr:
                sec_key = "direct_entry"
            elif "SUBJECT" in hdr:
                sec_key = "utme_subjects"
            elif hdr == "UTME":
                sec_key = "utme_olevel"
            else:
                sec_key = "general"
            if body:
                sections.append((sec_key, body))

    # Build exact regex for institution codes present on this course
    code_set = sorted({c.strip().upper() for c in institution_codes if len(c.strip()) >= 2}, key=len, reverse=True)
    if not code_set:
        return {}
    code_pattern = re.compile(r"(?<![A-Z0-9-])(" + "|".join(re.escape(c) for c in code_set) + r")(?![A-Z0-9-])")

    per_inst: dict[str, dict[str, list[str]]] = {}

    for sec_key, body in sections:
        # Split numbered items like (i), (ii), (iii), (iv), i), ii), 1., 2.
        items = re.split(r"(?=\(\s*[ivxlcdm]+\s*\)|\b[ivxlcdm]+\s*\))", body, flags=re.IGNORECASE)
        for item in items:
            cleaned = clean_whitespace(item)
            if len(cleaned) < 8:
                continue
            # Match codes mentioned in the first 160 chars of the clause (typically the subject institutions of that waiver)
            head = cleaned[:180]
            matched_codes = set(code_pattern.findall(head))
            for code in matched_codes:
                bucket = per_inst.setdefault(
                    code,
                    {"direct_entry": [], "utme_olevel": [], "utme_subjects": [], "general": []},
                )
                if cleaned not in bucket[sec_key]:
                    bucket[sec_key].append(cleaned)

    return per_inst
