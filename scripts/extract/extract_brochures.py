"""
Standalone Offline Brochure Extraction Pipeline for AdmitPath.

Reads all supplied institutional documents in `School Brochures/`, parses:
- School directories (Polytechnics/Monotechnics, Colleges of Education, IEIs)
- 9 Degree Faculty Brochures (Universities)
- Polytechnic/Monotechnic ND Course Brochure
- Colleges of Education NCE Course Brochure
- Innovation Enterprise Institutions NID Course Brochure
- Audits unreadable/empty documents honestly (Ultimate School Brochure.docx / .xlsx)

Outputs:
- data/extracted/extracted_data.json
- data/extracted/extraction_report.json
- data/extracted/extraction_report.md
"""

import json
import os
import re
import sys
import time
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pymupdf

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent.parent
BROCHURES_DIR = ROOT_DIR / "School Brochures"
OUTPUT_DIR = ROOT_DIR / "data" / "extracted"

sys.path.insert(0, str(SCRIPT_DIR))

from reference_data import (
    SUBJECTS,
    UNIVERSITY_DIRECTORY,
    detect_state_from_text,
    normalize_course_name,
    slugify,
)
from requirement_parser import (
    clean_whitespace,
    parse_olevel_requirements,
    parse_utme_subjects,
    parse_waiver_remarks,
)

DEGREE_BROCHURES = [
    ("brochure-degree-admin.pdf", "Administration", "B.Sc. / B.A."),
    ("brochure-degree-agriculture.pdf", "Agriculture & Veterinary Medicine", "B.Agric. / B.Sc. / DVM"),
    ("brochure-degree-arts.pdf", "Arts & Humanities", "B.A."),
    ("brochure-degree-education.pdf", "Education", "B.Ed. / B.A.(Ed) / B.Sc.(Ed)"),
    ("brochure-degree-engineering.pdf", "Engineering, Environmental & Technology", "B.Eng. / B.Tech. / B.Sc."),
    ("brochure-degree-law.pdf", "Law", "LL.B."),
    ("brochure-degree-medical.pdf", "Medical, Pharmaceutical & Health Sciences", "MBBS / Pharm.D / B.NSc. / B.Sc."),
    ("brochure-degree-sciences.pdf", "Sciences", "B.Sc. / B.Tech."),
    ("brochure-degree-social-sciences.pdf", "Social & Management Sciences", "B.Sc."),
]

NON_CODE_KEYWORDS = {
    "WITH", "OPTIONS", "IN", "COURSE", "DEGREE", "AWARDING", "INSTITUTIONS",
    "PROGRAMME", "PROGRAMMES", "COLLEGE", "POLYTECHNIC", "IEIS", "AND", "OR",
    "THE", "FOR", "OF", "REQUIREMENTS", "UTME", "DIRECT", "ENTRY", "OPTION",
    "NOTE", "NOTES", "SPECIAL", "CONSIDERATION", "REMARKS", "WAIVER", "SUBJECTS",
    "AT", "TO", "FROM", "AS", "BY", "ALL", "AVAILABLE", "NCE", "ND", "NID",
}


def extract_website(text: str) -> str:
    m = re.search(r"(https?://[^\s,;]+|www\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})", text, re.IGNORECASE)
    if not m:
        return ""
    url = m.group(1).rstrip(".,;)")
    if not url.lower().startswith("http"):
        url = "https://" + url
    return url


def clean_institution_name_and_location(raw_addr: str) -> tuple[str, str, str, str]:
    """Split JAMB directory address block into (name, state, location, website)."""
    website = extract_website(raw_addr)
    # Remove Tel / E-mail / Website lines for clean name & location
    lines = [clean_whitespace(l) for l in raw_addr.splitlines() if l.strip()]
    clean_lines = []
    for l in lines:
        if re.match(r"^(Tel|Phone|GSM|E-?mail|Website|Web|Fax)\b", l, re.IGNORECASE):
            continue
        clean_lines.append(l)

    full = " ".join(clean_lines)
    full = re.sub(r"\s+,", ",", full)
    full = re.sub(r",\s*,+", ",", full).strip(" ,.")

    state = detect_state_from_text(full)

    # First comma/P.M.B./P.O.Box segment is typically the official institution name
    parts = re.split(r"\b(?:P\.?\s*M\.?\s*B\.?|P\.?\s*O\.?\s*Box|Km\.?\s*\d|Kilometer|Plot\s+\d|No\.?\s*\d)\b", full, maxsplit=1, flags=re.IGNORECASE)
    head = parts[0].strip(" ,.")
    # If head still has street address after multiple commas, keep institution title
    comma_parts = [p.strip() for p in head.split(",") if p.strip()]
    if len(comma_parts) >= 2:
        # Often "Federal Polytechnic, Ilaro, Ogun State" -> keep first 2 if 2nd is town
        if len(comma_parts[1]) <= 28 and not re.search(r"\bstate\b", comma_parts[1], re.IGNORECASE) and not re.search(r"\d", comma_parts[1]):
            name = f"{comma_parts[0]}, {comma_parts[1]}"
        else:
            name = comma_parts[0]
    else:
        name = head or full[:90]

    name = clean_whitespace(name).strip(" ,.")
    location = full[:200] if full else state
    return name, state, location, website


def parse_school_directory_pdf(
    pdf_path: Path,
    default_type: str,
    default_ownership: str,
) -> dict[str, dict[str, Any]]:
    """
    Fast coordinate-based parser for poly-list-of-schools.pdf,
    nce-list-of-schools.pdf, and inno-list-of-schools.pdf (2-column landscape directories).
    """
    doc = pymupdf.open(pdf_path)
    institutions: dict[str, dict[str, Any]] = {}
    current_type = default_type
    current_ownership = default_ownership

    def update_category_from_text(u: str):
        nonlocal current_type, current_ownership
        if "FEDERAL POLYTECHNICS" in u or ("FEDERAL" in u and "POLYTECHNIC" in u and "ABBREVIATION" in u):
            current_type, current_ownership = "Polytechnic", "Federal"
        elif "STATE POLYTECHNICS" in u:
            current_type, current_ownership = "Polytechnic", "State"
        elif "PRIVATE POLYTECHNICS" in u:
            current_type, current_ownership = "Polytechnic", "Private"
        elif "FEDERAL MONOTECHNICS" in u:
            current_type, current_ownership = "Monotechnic", "Federal"
        elif "STATE MONOTECHNICS" in u:
            current_type, current_ownership = "Monotechnic", "State"
        elif "PRIVATE MONOTECHNICS" in u:
            current_type, current_ownership = "Monotechnic", "Private"
        elif "COLLEGE OF HEALTH" in u and len(u) < 45:
            current_type = "Monotechnic"
        elif "FEDERAL COLLEGES OF EDUCATION" in u:
            current_type, current_ownership = "College of Education", "Federal"
        elif "STATE COLLEGES OF EDUCATION" in u:
            current_type, current_ownership = "College of Education", "State"
        elif "PRIVATE COLLEGES OF EDUCATION" in u or "PRIVATE COLLGES OF" in u:
            current_type, current_ownership = "College of Education", "Private"
        elif "INNOVATION ENTERPRISE" in u:
            current_type, current_ownership = "Innovation Enterprise Institution", "Private"

    for pno in range(len(doc)):
        page = doc[pno]
        w = page.rect.width
        h = page.rect.height
        mid = w / 2.0

        for half_rect in (pymupdf.Rect(0, 0, mid, h), pymupdf.Rect(mid, 0, w, h)):
            d = page.get_text("dict", clip=half_rect)
            lines = []
            for b in d.get("blocks", []):
                for l in b.get("lines", []):
                    txt = clean_whitespace("".join(s["text"] for s in l.get("spans", [])))
                    if txt:
                        bbox = l["bbox"]
                        lines.append((bbox[1], bbox[0], bbox[2], txt))
            lines.sort(key=lambda x: (round(x[0], 1), round(x[1], 1)))

            if half_rect.x0 == 0:
                sn_max_x = 122
                code_max_x = 212
            else:
                sn_max_x = mid + 80
                code_max_x = mid + 185

            # Group lines into entries in top-to-bottom reading order, updating category inline
            entries: list[dict[str, Any]] = []
            curr: dict[str, Any] | None = None

            for y, x0, x1, txt in lines:
                u = txt.upper()
                if any(k in u for k in [
                    "FEDERAL POLYTECHNICS", "STATE POLYTECHNICS", "PRIVATE POLYTECHNICS",
                    "FEDERAL MONOTECHNICS", "STATE MONOTECHNICS", "PRIVATE MONOTECHNICS",
                    "FEDERAL COLLEGES OF EDUCATION", "STATE COLLEGES OF EDUCATION",
                    "PRIVATE COLLEGES OF EDUCATION", "PRIVATE COLLGES OF", "INNOVATION ENTERPRISE",
                ]):
                    update_category_from_text(u)
                    continue
                if any(k in u for k in ["S/N", "NAMES AND ADDRESSES", "ABBREVIATION", "CHAPTER ", "LIST OF "]):
                    update_category_from_text(u)
                    continue
                if y < 65:
                    continue

                is_sn = x0 < sn_max_x and bool(re.match(r"^\d{1,3}\.?$", txt))
                is_sn_with_code = x0 < sn_max_x and bool(re.match(r"^(\d{1,3})\.?\s+([A-Z0-9][A-Z0-9/-]{1,25})$", txt))

                if is_sn:
                    if curr:
                        entries.append(curr)
                    curr = {"code": [], "addr": [], "type": current_type, "ownership": current_ownership}
                elif is_sn_with_code:
                    m = re.match(r"^(\d{1,3})\.?\s+([A-Z0-9][A-Z0-9/-]{1,25})$", txt)
                    if curr:
                        entries.append(curr)
                    curr = {"code": [m.group(2)], "addr": [], "type": current_type, "ownership": current_ownership}
                elif curr is not None:
                    if x0 < code_max_x and not re.search(r"[a-z]{3,}", txt):
                        curr["code"].append(txt)
                    else:
                        curr["addr"].append(txt)

            if curr:
                entries.append(curr)

            for e in entries:
                code_raw = clean_whitespace(" ".join(e["code"]))
                addr_raw = "\n".join(e["addr"]).strip()
                if not code_raw or not addr_raw:
                    continue
                code = re.sub(r"\s*-\s*", "-", code_raw).strip(" .")
                code = re.sub(r"\s+", " ", code).upper()
                if len(code) < 2 or len(code) > 35:
                    continue
                if not re.match(r"^[A-Z0-9][A-Z0-9\s/&-]+$", code):
                    continue
                name, state, location, website = clean_institution_name_and_location(addr_raw)
                if len(name) < 4:
                    continue

                inst_type = e["type"]
                ownership = e["ownership"]
                name_u = name.upper()
                if "POLYTECHNIC" in name_u:
                    inst_type = "Polytechnic"
                if name_u.startswith("FEDERAL ") or "FEDERAL COLLEGE" in name_u or "FEDERAL POLYTECHNIC" in name_u:
                    ownership = "Federal"
                elif "STATE POLYTECHNIC" in name_u or "STATE COLLEGE" in name_u:
                    ownership = "State"

                institutions[code] = {
                    "code": code,
                    "name": name,
                    "institution_type": inst_type,
                    "ownership": ownership,
                    "state": state,
                    "location": location,
                    "website": website,
                    "source_document": pdf_path.name,
                    "source_page": pno + 1,
                    "verification_status": "Extracted",
                }

    doc.close()
    return institutions


def is_valid_institution_code(line: str) -> bool:
    """Filter Col 0 non-bold lines to identify authentic JAMB institution codes."""
    s = clean_whitespace(line)
    if not s or len(s) < 2 or len(s) > 34:
        return False
    # Exclude parenthetical options, roman numerals, lowercase descriptions
    if s.startswith("(") or s.lower().startswith("with option") or s.lower().startswith("option"):
        return False
    if re.match(r"^[ivx]+\)\s", s, re.IGNORECASE):
        return False
    if re.match(r"^\d+[\.)]?\s*$", s):
        return False
    # Institution codes in JAMB brochures are predominantly uppercase tokens (allowing hyphens, spaces, digits, &)
    letters = [c for c in s if c.isalpha()]
    if not letters:
        return False
    upper_ratio = sum(1 for c in letters if c.isupper()) / len(letters)
    if upper_ratio < 0.8:
        return False
    tokens = s.replace("-", " ").split()
    if len(tokens) > 4:
        return False
    if all(t.upper().strip("():.,") in NON_CODE_KEYWORDS for t in tokens):
        return False
    if any(w in s.upper() for w in ["B.SC", "B.A.", "B.ED", "B.ENG", "LL.B", "REQUIREMENT", "WAIVER", "SUBJECT"]):
        return False
    return True


def is_course_title_line(line: str) -> bool:
    s = clean_whitespace(line)
    if not s or len(s) < 3:
        return False
    u = s.upper()
    if any(
        hdr in u
        for hdr in [
            "COURSE/DEGREE",
            "PROGRAMME/DEGREE",
            "POLYTECHNIC/COURSE",
            "COLLEGE/COURSE",
            "IEIS/COURSE",
            "AWARDING INSTITUTIONS",
            "PROGRAMMES AVAILABLE AT",
            "COMPUTERC PROGRAMMES",
        ]
    ):
        return False
    if s.startswith("(") and s.lower().startswith("(with option"):
        return False
    return True


def parse_col0_lines(page: pymupdf.Page, cell_bbox) -> list[tuple[bool, str]]:
    """Extract (is_bold, line_text) pairs in vertical reading order from Column 0."""
    d = page.get_text("dict", clip=cell_bbox)
    result: list[tuple[bool, str]] = []
    for block in d.get("blocks", []):
        for line in block.get("lines", []):
            spans = [sp for sp in line.get("spans", []) if sp.get("text", "").strip()]
            if not spans:
                continue
            text = clean_whitespace("".join(sp["text"] for sp in line["spans"]))
            if not text:
                continue
            # Bold bit is 16 in PyMuPDF span flags
            bold_chars = sum(len(sp["text"].strip()) for sp in spans if (sp.get("flags", 0) & 16) or "bold" in sp.get("font", "").lower())
            total_chars = sum(len(sp["text"].strip()) for sp in spans)
            is_bold = total_chars > 0 and (bold_chars / total_chars) >= 0.6
            result.append((is_bold, text))
    return result


def extract_grid_cells_fast(page: pymupdf.Page, expected_cols: int) -> list[list[pymupdf.Rect]]:
    """
    Fast, geometrically exact grid detection using vector rules & table border
    rectangles from page.get_drawings(). ~50x faster than page.find_tables().
    """
    drawings = page.get_drawings()
    v_xs: list[float] = []
    h_ys: list[float] = []

    for d in drawings:
        r = d["rect"]
        if r.height > 40:
            v_xs.append(r.x0)
            v_xs.append(r.x1)
            if r.height > 100:
                h_ys.append(r.y0)
                h_ys.append(r.y1)
        if r.width > 200:
            h_ys.append(r.y0)
            h_ys.append(r.y1)

    def cluster(vals: list[float], tol: float = 5.0) -> list[float]:
        if not vals:
            return []
        vals = sorted(vals)
        out = [vals[0]]
        for v in vals[1:]:
            if v - out[-1] > tol:
                out.append(v)
        return out

    xs = cluster(v_xs, 5.0)
    ys = cluster(h_ys, 5.0)

    if len(xs) != expected_cols + 1 or len(ys) < 2:
        return []

    rows: list[list[pymupdf.Rect]] = []
    for ri in range(len(ys) - 1):
        y0, y1 = ys[ri], ys[ri + 1]
        if y1 - y0 < 8:
            continue
        row_rects = [pymupdf.Rect(xs[ci], y0, xs[ci + 1], y1) for ci in range(expected_cols)]
        rows.append(row_rects)
    return rows


def parse_course_brochure_pdf(
    pdf_path: Path,
    brochure_kind: str,  # "degree" | "poly" | "nce" | "iei"
    faculty_name: str,
    qualification: str,
) -> list[dict[str, Any]]:
    """
    Extract all course requirement blocks from a JAMB brochure PDF using fast
    vector-rule grid detection, merging multi-page continuations cleanly.
    """
    doc = pymupdf.open(pdf_path)
    expected_cols = 5 if brochure_kind == "degree" else (3 if brochure_kind == "nce" else 4)
    blocks: list[dict[str, Any]] = []
    current_block: dict[str, Any] | None = None
    current_subcourse: str | None = None

    for pno in range(len(doc)):
        page = doc[pno]
        grid_rows = extract_grid_cells_fast(page, expected_cols)
        if not grid_rows:
            continue

        for cells in grid_rows:
            col0_txt = clean_whitespace(page.get_text("text", clip=cells[0]))
            col0_u = col0_txt.upper()

            # Skip header rows
            if any(
                h in col0_u
                for h in [
                    "COURSE/DEGREE",
                    "COURSE/ DEGREE",
                    "PROGRAMME/DEGREE",
                    "AWARDING INSTITUTIONS",
                    "POLYTECHNIC/COURSE",
                    "COLLEGE/COURSE",
                    "IEIS/COURSE",
                    "PROGRAMMES AVAILABLE",
                    "COMPUTERC PROGRAMMES",
                ]
            ):
                continue

            if brochure_kind == "degree":
                de_txt = page.get_text("text", clip=cells[1]).strip()
                utme_olevel_txt = page.get_text("text", clip=cells[2]).strip()
                utme_subj_txt = page.get_text("text", clip=cells[3]).strip()
                waiver_txt = page.get_text("text", clip=cells[4]).strip()
                if clean_whitespace(de_txt).upper() == "DIRECT ENTRY" or clean_whitespace(utme_olevel_txt).upper() == "UTME":
                    continue
            elif brochure_kind in ("poly", "iei"):
                de_txt = ""
                utme_olevel_txt = page.get_text("text", clip=cells[1]).strip()
                utme_subj_txt = page.get_text("text", clip=cells[2]).strip()
                waiver_txt = page.get_text("text", clip=cells[3]).strip()
                if clean_whitespace(utme_olevel_txt).upper() == "COURSE REQUIREMENTS":
                    continue
            else:  # nce
                de_txt = ""
                utme_olevel_txt = page.get_text("text", clip=cells[1]).strip()
                utme_subj_txt = page.get_text("text", clip=cells[2]).strip()
                waiver_txt = ""
                if clean_whitespace(utme_olevel_txt).upper() == "COURSE REQUIREMENTS":
                    continue

            col0_lines = parse_col0_lines(page, cells[0])

            has_new_reqs = bool(clean_whitespace(utme_olevel_txt) or clean_whitespace(utme_subj_txt))
            has_bold_title = any(b and is_course_title_line(t) for b, t in col0_lines)

            # Decide whether this row starts a NEW requirement block or continues the active one
            if has_new_reqs and (has_bold_title or current_block is None):
                if current_block is not None:
                    blocks.append(current_block)
                current_block = {
                    "brochure_kind": brochure_kind,
                    "document_filename": pdf_path.name,
                    "faculty_name": faculty_name,
                    "qualification": qualification,
                    "start_page": pno + 1,
                    "end_page": pno + 1,
                    "direct_entry_text": de_txt,
                    "olevel_text": utme_olevel_txt,
                    "utme_subjects_text": utme_subj_txt,
                    "waiver_text": waiver_txt,
                    "course_institutions": defaultdict(list),  # course_title -> [codes]
                }
                current_subcourse = None
            elif current_block is not None:
                # Continuation row across page boundary
                current_block["end_page"] = pno + 1
                if de_txt:
                    current_block["direct_entry_text"] = (current_block["direct_entry_text"] + "\n" + de_txt).strip()
                if utme_olevel_txt:
                    current_block["olevel_text"] = (current_block["olevel_text"] + "\n" + utme_olevel_txt).strip()
                if utme_subj_txt:
                    current_block["utme_subjects_text"] = (current_block["utme_subjects_text"] + "\n" + utme_subj_txt).strip()
                if waiver_txt:
                    current_block["waiver_text"] = (current_block["waiver_text"] + "\n" + waiver_txt).strip()
            else:
                continue

            # Parse Col 0 lines into bold course titles (joining consecutive bold lines!) and institution codes
            idx = 0
            while idx < len(col0_lines):
                is_bold, txt = col0_lines[idx]
                if is_bold and is_course_title_line(txt):
                    title_parts = [txt]
                    idx += 1
                    while idx < len(col0_lines) and col0_lines[idx][0] and is_course_title_line(col0_lines[idx][1]):
                        title_parts.append(col0_lines[idx][1])
                        idx += 1
                    title = clean_whitespace(" ".join(title_parts))
                    if not title.lower().startswith("(with option"):
                        current_subcourse = title
                        _ = current_block["course_institutions"][current_subcourse]
                else:
                    if current_subcourse and is_valid_institution_code(txt):
                        code = re.sub(r"\s*-\s*", "-", clean_whitespace(txt)).upper()
                        if code not in current_block["course_institutions"][current_subcourse]:
                            current_block["course_institutions"][current_subcourse].append(code)
                    idx += 1

    if current_block is not None:
        blocks.append(current_block)

    doc.close()
    return blocks


def resolve_institution(
    code: str,
    brochure_kind: str,
    poly_dir: dict[str, dict[str, Any]],
    nce_dir: dict[str, dict[str, Any]],
    iei_dir: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Resolve an institution code to metadata without ever inventing unverified details."""
    c = code.strip().upper()
    c_no_deg = re.sub(r"-DEG$", "", c)

    if brochure_kind == "degree":
        if c in UNIVERSITY_DIRECTORY:
            name, itype, own, state, loc, web = UNIVERSITY_DIRECTORY[c]
            return {
                "code": c,
                "name": name,
                "institution_type": itype,
                "ownership": own,
                "state": state,
                "location": loc,
                "website": web,
                "verification_status": "Extracted",
            }
        # Affiliate degree programmes offered at Polytechnics or Colleges of Education (e.g., FEDPOBID-DEG, ASPOL-DEG)
        for directory in (poly_dir, nce_dir, iei_dir):
            if c in directory:
                return dict(directory[c])
            if c_no_deg in directory:
                base = dict(directory[c_no_deg])
                base["code"] = c
                base["name"] = f"{base['name']} (Degree Affiliate)"
                return base
        # Check prefix heuristic ONLY for FED-* federal universities not in lookup
        if c.startswith("FED-"):
            return {
                "code": c,
                "name": f"Federal University ({c})",
                "institution_type": "University",
                "ownership": "Federal",
                "state": "Not in supplied documents",
                "location": "Not in supplied documents",
                "website": "",
                "verification_status": "Pending Review",
            }
        return {
            "code": c,
            "name": c,
            "institution_type": "University",
            "ownership": "Unverified",
            "state": "Not in supplied documents",
            "location": "Not in supplied documents",
            "website": "",
            "verification_status": "Pending Review",
        }

    if brochure_kind == "poly":
        if c in poly_dir:
            return dict(poly_dir[c])
        return {
            "code": c,
            "name": c,
            "institution_type": "Polytechnic",
            "ownership": "Unverified",
            "state": "Not in supplied documents",
            "location": "Not in supplied documents",
            "website": "",
            "verification_status": "Pending Review",
        }

    if brochure_kind == "nce":
        if c in nce_dir:
            return dict(nce_dir[c])
        return {
            "code": c,
            "name": c,
            "institution_type": "College of Education",
            "ownership": "Unverified",
            "state": "Not in supplied documents",
            "location": "Not in supplied documents",
            "website": "",
            "verification_status": "Pending Review",
        }

    # IEI
    if c in iei_dir:
        return dict(iei_dir[c])
    return {
        "code": c,
        "name": c,
        "institution_type": "Innovation Enterprise Institution",
        "ownership": "Private",
        "state": "Not in supplied documents",
        "location": "Not in supplied documents",
        "website": "",
        "verification_status": "Pending Review",
    }


def audit_non_pdf_files() -> list[dict[str, Any]]:
    """Audit non-PDF documents in School Brochures/ honestly."""
    unprocessed = []
    docx_path = BROCHURES_DIR / "Ultimate School Brochure.docx"
    if docx_path.exists():
        unprocessed.append({
            "filename": docx_path.name,
            "format": "DOCX",
            "status": "Unreadable",
            "reason": "Document contains 2 empty paragraphs, 0 tables, and 1 corrupted binary noise image (word/media/image1.jpeg) with no readable text.",
        })
    xlsx_path = BROCHURES_DIR / "Ultimate School Brochure.xlsx"
    if xlsx_path.exists():
        with zipfile.ZipFile(xlsx_path) as z:
            sheet_xml = z.read("xl/worksheets/sheet1.xml").decode("utf-8", errors="ignore")
            is_empty = "<sheetData/>" in sheet_xml
        unprocessed.append({
            "filename": xlsx_path.name,
            "format": "XLSX",
            "status": "Empty" if is_empty else "Unprocessed",
            "reason": "Workbook contains a single empty worksheet (<sheetData/>) with 0 rows and 0 cells." if is_empty else "Manual review required.",
        })
    return unprocessed


def main():
    t0 = time.time()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    processed_at = datetime.now(timezone.utc).isoformat()

    print("1/4 Extracting official institution directories (Poly, NCE, IEI)...")
    poly_dir = parse_school_directory_pdf(BROCHURES_DIR / "poly-list-of-schools.pdf", "Polytechnic", "Federal")
    nce_dir = parse_school_directory_pdf(BROCHURES_DIR / "nce-list-of-schools.pdf", "College of Education", "Federal")
    iei_dir = parse_school_directory_pdf(BROCHURES_DIR / "inno-list-of-schools.pdf", "Innovation Enterprise Institution", "Private")
    print(f"    Directories extracted: Poly/Mono={len(poly_dir)}, NCE={len(nce_dir)}, IEI={len(iei_dir)}")

    print("2/4 Extracting all 12 course brochures (1,451 pages)...")
    all_blocks: list[dict[str, Any]] = []
    doc_stats: list[dict[str, Any]] = []

    brochure_specs = [
        (fn, "degree", fac, qual) for fn, fac, qual in DEGREE_BROCHURES
    ] + [
        ("poly-list-of-courses.pdf", "poly", "Polytechnic & Monotechnic Programmes", "National Diploma (ND)"),
        ("nce-list-of-courses.pdf", "nce", "Colleges of Education (NCE)", "Nigeria Certificate in Education (NCE)"),
        ("inno-list-of-courses.pdf", "iei", "Innovation Enterprise Programmes", "National Innovation Diploma (NID)"),
    ]

    for fn, kind, fac, qual in brochure_specs:
        p = BROCHURES_DIR / fn
        bt0 = time.time()
        blocks = parse_course_brochure_pdf(p, kind, fac, qual)
        all_blocks.extend(blocks)
        course_count = sum(len(b["course_institutions"]) for b in blocks)
        inst_links = sum(len(codes) for b in blocks for codes in b["course_institutions"].values())
        doc_stats.append({
            "filename": fn,
            "kind": kind,
            "faculty": fac,
            "blocks_extracted": len(blocks),
            "courses_found": course_count,
            "institution_programme_links": inst_links,
            "seconds": round(time.time() - bt0, 2),
        })
        print(f"    {fn:36s}: blocks={len(blocks):3d}, courses={course_count:4d}, links={inst_links:5d} ({time.time()-bt0:.1f}s)")

    print("3/4 Normalizing institutions, courses, requirements, and institution-specific overrides...")
    institutions_map: dict[str, dict[str, Any]] = {}
    # Seed directory institutions first so even schools with 0 matched courses remain discoverable
    for d_map in (poly_dir, nce_dir, iei_dir):
        for code, info in d_map.items():
            key = f"{info['institution_type']}:{code}"
            institutions_map[key] = info

    courses_map: dict[str, dict[str, Any]] = {}
    sources_list: list[dict[str, Any]] = []
    programmes_list: list[dict[str, Any]] = []

    override_count = 0
    incomplete_count = 0
    pending_review_count = 0
    utme_clause_count = 0
    olevel_clause_count = 0
    seen_prog_keys: set[tuple[str, str, str]] = set()

    for b_idx, block in enumerate(all_blocks):
        source_id = b_idx + 1
        raw_excerpt = (
            f"O'Level/UTME: {clean_whitespace(block['olevel_text'])}\n"
            f"UTME Subjects: {clean_whitespace(block['utme_subjects_text'])}\n"
            f"Direct Entry: {clean_whitespace(block['direct_entry_text'])}\n"
            f"Special Considerations: {clean_whitespace(block['waiver_text'])[:1500]}"
        ).strip()

        sources_list.append({
            "id": source_id,
            "document_filename": block["document_filename"],
            "document_type": f"JAMB {block['brochure_kind'].upper()} Brochure",
            "academic_session": "Not specified in supplied brochure",
            "page_number": block["start_page"],
            "page_end": block["end_page"],
            "section": block["faculty_name"],
            "raw_text": raw_excerpt,
            "verification_status": "Extracted",
            "processed_at": processed_at,
        })

        # Parse baseline O'Level and UTME for this block
        inst_cat_hint = {
            "degree": "University",
            "poly": "Polytechnic",
            "nce": "College of Education",
            "iei": "Innovation Enterprise Institution",
        }[block["brochure_kind"]]

        base_olevel = parse_olevel_requirements(block["olevel_text"], inst_cat_hint)
        base_utme = parse_utme_subjects(block["utme_subjects_text"])

        # Collect all institution codes in this block to parse institution-specific waivers
        all_codes_in_block = [
            c for codes in block["course_institutions"].values() for c in codes
        ]
        waiver_by_inst = parse_waiver_remarks(block["waiver_text"], all_codes_in_block)

        for raw_course_title, inst_codes in block["course_institutions"].items():
            canonical_course, extra_aliases = normalize_course_name(raw_course_title)
            if len(canonical_course) < 2:
                continue
            course_slug = slugify(canonical_course)
            if course_slug not in courses_map:
                courses_map[course_slug] = {
                    "name": canonical_course,
                    "slug": course_slug,
                    "faculty": block["faculty_name"],
                    "qualification": block["qualification"],
                    "aliases": set(extra_aliases),
                }
            else:
                courses_map[course_slug]["aliases"].update(extra_aliases)
            if raw_course_title.strip().lower() != canonical_course.lower():
                courses_map[course_slug]["aliases"].add(clean_whitespace(raw_course_title))

            for code in inst_codes:
                inst_info = resolve_institution(code, block["brochure_kind"], poly_dir, nce_dir, iei_dir)
                inst_key = f"{inst_info['institution_type']}:{inst_info['code']}"
                if inst_key not in institutions_map:
                    institutions_map[inst_key] = inst_info

                prog_dedup_key = (inst_key, course_slug, block["qualification"])
                if prog_dedup_key in seen_prog_keys:
                    continue
                seen_prog_keys.add(prog_dedup_key)

                # Apply institution-specific overrides from Special Consideration (Waiver) Remarks!
                inst_waivers = waiver_by_inst.get(code, {})
                de_notes = inst_waivers.get("direct_entry", [])
                olevel_notes = inst_waivers.get("utme_olevel", [])
                utme_notes = inst_waivers.get("utme_subjects", [])
                gen_notes = inst_waivers.get("general", [])

                has_override = bool(de_notes or olevel_notes or utme_notes or gen_notes)

                prog_olevel = base_olevel
                prog_utme = base_utme

                # If institution-specific O'Level waiver explicitly states its own credit requirements, parse them!
                if olevel_notes:
                    combined_ol_note = " ".join(olevel_notes)
                    if re.search(r"\b(requires?|accepts?)\s+(five|four|six|5|4|6)\b", combined_ol_note, re.IGNORECASE):
                        parsed_override_ol = parse_olevel_requirements(combined_ol_note, inst_info["institution_type"])
                        if parsed_override_ol["clauses"]:
                            prog_olevel = {
                                **parsed_override_ol,
                                "summary": f"{combined_ol_note} [Base brochure: {base_olevel['summary']}]",
                            }
                    else:
                        # Preserve base structured clauses while appending institution-specific note to summary
                        prog_olevel = {
                            **base_olevel,
                            "summary": f"{base_olevel['summary']} | Institution-specific note: {combined_ol_note}",
                        }

                # If institution-specific UTME Subjects waiver specifies distinct subjects, parse them!
                if utme_notes:
                    combined_utme_note = " ".join(utme_notes)
                    parsed_override_utme = parse_utme_subjects(combined_utme_note)
                    # Only override if at least 2 non-English subjects were parsed from the waiver
                    if len(parsed_override_utme["clauses"]) >= 3:
                        prog_utme = {
                            "summary": f"{combined_utme_note} [Base brochure: {base_utme['summary']}]",
                            "clauses": parsed_override_utme["clauses"],
                        }
                    else:
                        prog_utme = {
                            **base_utme,
                            "summary": f"{base_utme['summary']} | Institution-specific note: {combined_utme_note}",
                        }

                special_sections = []
                if olevel_notes:
                    special_sections.append("O'Level Consideration: " + " ".join(olevel_notes))
                if utme_notes:
                    special_sections.append("UTME Subjects Consideration: " + " ".join(utme_notes))
                if de_notes:
                    special_sections.append("Direct Entry Consideration: " + " ".join(de_notes))
                if gen_notes:
                    special_sections.append("General Remark: " + " ".join(gen_notes))
                special_text = "\n".join(special_sections)

                if has_override:
                    override_count += 1

                verif_status = "Extracted"
                if not prog_olevel["clauses"] or inst_info["verification_status"] == "Pending Review":
                    verif_status = "Pending Review"
                    pending_review_count += 1
                if not prog_olevel["summary"] or not prog_utme["summary"]:
                    incomplete_count += 1

                utme_clause_count += len(prog_utme["clauses"])
                olevel_clause_count += len(prog_olevel["clauses"])

                programmes_list.append({
                    "institution_key": inst_key,
                    "course_slug": course_slug,
                    "published_title": clean_whitespace(raw_course_title),
                    "programme_type": "Full-time",
                    "faculty_name": block["faculty_name"],
                    "qualification": block["qualification"],
                    "academic_session": "Not specified in supplied brochure",
                    "direct_entry_text": clean_whitespace(block["direct_entry_text"]) or "Not in supplied documents",
                    "olevel_summary_text": prog_olevel["summary"] or "Not in supplied documents",
                    "olevel_min_credits": prog_olevel["min_credits"],
                    "olevel_max_sittings": prog_olevel["max_sittings"],
                    "accepted_exams": prog_olevel["accepted_exams"],
                    "utme_subjects_text": prog_utme["summary"] or "Not in supplied documents",
                    "special_considerations_text": special_text,
                    "cutoff_mark": None,  # Never invented — not supplied in JAMB brochures
                    "cutoff_type": None,
                    "has_institution_override": has_override,
                    "source_id": source_id,
                    "verification_status": verif_status,
                    "utme_clauses": prog_utme["clauses"],
                    "olevel_clauses": prog_olevel["clauses"],
                })

    # Convert course alias sets to sorted lists
    courses_list = []
    for c in courses_map.values():
        c["aliases"] = sorted(c["aliases"])
        courses_list.append(c)

    # Deduplicate institution slugs safely
    institutions_list = []
    used_inst_slugs: set[str] = set()
    for inst_key, inst in institutions_map.items():
        base_slug = slugify(inst["name"]) if inst["name"] != inst["code"] else slugify(f"{inst['code']}-{inst['institution_type']}")
        slug = base_slug
        n = 2
        while slug in used_inst_slugs:
            slug = f"{base_slug}-{n}"
            n += 1
        used_inst_slugs.add(slug)
        inst["key"] = inst_key
        inst["slug"] = slug
        institutions_list.append(inst)

    unprocessed_docs = audit_non_pdf_files()

    # Build comprehensive Data Extraction Report (Phase 2.7)
    inst_by_type = defaultdict(int)
    inst_by_ownership = defaultdict(int)
    for inst in institutions_list:
        inst_by_type[inst["institution_type"]] += 1
        inst_by_ownership[inst["ownership"]] += 1

    report = {
        "generated_at": processed_at,
        "elapsed_seconds": round(time.time() - t0, 2),
        "total_documents_discovered": len(brochure_specs) + 3 + len(unprocessed_docs),
        "documents_processed": len(brochure_specs) + 3,
        "documents_unprocessed": unprocessed_docs,
        "total_institutions": len(institutions_list),
        "institutions_by_type": dict(inst_by_type),
        "institutions_by_ownership": dict(inst_by_ownership),
        "total_courses": len(courses_list),
        "total_institution_programmes": len(programmes_list),
        "programmes_with_institution_specific_overrides": override_count,
        "total_utme_requirement_clauses": utme_clause_count,
        "total_olevel_requirement_clauses": olevel_clause_count,
        "total_source_records": len(sources_list),
        "records_with_incomplete_information": incomplete_count,
        "records_pending_manual_verification": pending_review_count,
        "brochure_breakdown": doc_stats,
    }

    print("4/4 Writing extracted JSON and Data Extraction Report...")
    with open(OUTPUT_DIR / "extracted_data.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "subjects": SUBJECTS,
                "institutions": institutions_list,
                "courses": courses_list,
                "sources": sources_list,
                "programmes": programmes_list,
            },
            f,
            ensure_ascii=False,
        )

    with open(OUTPUT_DIR / "extraction_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    md_lines = [
        "# Phase 2: Data Extraction Report",
        "",
        f"**Generated at:** {report['generated_at']} ({report['elapsed_seconds']}s)",
        "",
        "## Summary Metrics",
        "",
        f"- **Total documents discovered:** {report['total_documents_discovered']}",
        f"- **Documents processed:** {report['documents_processed']} (3 institutional directories + 12 course brochures)",
        f"- **Documents unprocessed / flagged:** {len(unprocessed_docs)}",
        f"- **Total institutions identified:** {report['total_institutions']}",
        f"- **Total standardized courses:** {report['total_courses']}",
        f"- **Total institution-programme records:** {report['total_institution_programmes']}",
        f"- **Programmes with institution-specific waiver/requirement overrides:** {report['programmes_with_institution_specific_overrides']}",
        f"- **Total UTME subject requirement clauses:** {report['total_utme_requirement_clauses']}",
        f"- **Total O'Level subject requirement clauses:** {report['total_olevel_requirement_clauses']}",
        f"- **Total source provenance records:** {report['total_source_records']}",
        f"- **Records with incomplete baseline text:** {report['records_with_incomplete_information']}",
        f"- **Records flagged `Pending Review`:** {report['records_pending_manual_verification']}",
        "",
        "## Institutions by Type",
        "",
    ]
    for k, v in sorted(inst_by_type.items()):
        md_lines.append(f"- **{k}:** {v}")
    md_lines += ["", "## Institutions by Ownership", ""]
    for k, v in sorted(inst_by_ownership.items()):
        md_lines.append(f"- **{k}:** {v}")
    md_lines += ["", "## Unprocessed / Flagged Documents", ""]
    for u in unprocessed_docs:
        md_lines.append(f"- **{u['filename']}** ({u['format']} — `{u['status']}`): {u['reason']}")
    md_lines += [
        "",
        "## Course Brochure Breakdown",
        "",
        "| Document | Category | Blocks | Courses | Institution-Programme Links | Time (s) |",
        "| :--- | :--- | ---: | ---: | ---: | ---: |",
    ]
    for d in doc_stats:
        md_lines.append(
            f"| `{d['filename']}` | {d['faculty']} | {d['blocks_extracted']} | {d['courses_found']} | {d['institution_programme_links']} | {d['seconds']} |"
        )

    with open(OUTPUT_DIR / "extraction_report.md", "w", encoding="utf-8") as f:
        f.write("\n".join(md_lines) + "\n")

    print("\n=== EXTRACTION COMPLETE ===")
    print(json.dumps({k: v for k, v in report.items() if k != "brochure_breakdown"}, indent=2))


if __name__ == "__main__":
    main()
