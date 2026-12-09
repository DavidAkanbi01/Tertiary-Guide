"""Merge Innovation Enterprise Institutions (NID) courses into extracted_data.json and update extraction report."""

import json
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent.parent
sys.path.insert(0, str(SCRIPT_DIR))

import extract_brochures as eb
from reference_data import normalize_course_name, slugify
from requirement_parser import clean_whitespace, parse_olevel_requirements, parse_utme_subjects, parse_waiver_remarks

def main():
    extracted_path = ROOT_DIR / "data" / "extracted" / "extracted_data.json"
    report_path = ROOT_DIR / "data" / "extracted" / "extraction_report.json"
    report_md_path = ROOT_DIR / "data" / "extracted" / "extraction_report.md"

    data = json.loads(extracted_path.read_text(encoding="utf-8"))
    report = json.loads(report_path.read_text(encoding="utf-8"))

    iei_dir = eb.parse_school_directory_pdf(
        ROOT_DIR / "School Brochures" / "inno-list-of-schools.pdf",
        "Innovation Enterprise Institution",
        "Private",
    )
    blocks = eb.parse_course_brochure_pdf(
        ROOT_DIR / "School Brochures" / "inno-list-of-courses.pdf",
        "iei",
        "Innovation Enterprise Programmes",
        "National Innovation Diploma (NID)",
    )
    print(f"IEI parsed: blocks={len(blocks)}")

    inst_keys = {i["key"] for i in data["institutions"]}
    inst_slugs = {i["slug"] for i in data["institutions"]}
    course_slugs = {c["slug"]: c for c in data["courses"]}
    seen_progs = {(p["institution_key"], p["course_slug"], p["qualification"]) for p in data["programmes"]}
    next_src_id = max(s["id"] for s in data["sources"]) + 1
    now = report["generated_at"]

    added_progs = 0
    added_overrides = 0
    added_utme = 0
    added_olevel = 0

    for b in blocks:
        src_id = next_src_id
        next_src_id += 1
        data["sources"].append({
            "id": src_id,
            "document_filename": b["document_filename"],
            "document_type": "JAMB IEI Brochure",
            "academic_session": "Not specified in supplied brochure",
            "page_number": b["start_page"],
            "page_end": b["end_page"],
            "section": b["faculty_name"],
            "raw_text": (
                f"O'Level: {clean_whitespace(b['olevel_text'])}\n"
                f"UTME Subjects: {clean_whitespace(b['utme_subjects_text'])}\n"
                f"Waivers: {clean_whitespace(b['waiver_text'])[:1500]}"
            ),
            "verification_status": "Extracted",
            "processed_at": now,
        })
        base_ol = parse_olevel_requirements(b["olevel_text"], "Innovation Enterprise Institution")
        base_utme = parse_utme_subjects(b["utme_subjects_text"])
        all_codes = [c for codes in b["course_institutions"].values() for c in codes]
        waivers = parse_waiver_remarks(b["waiver_text"], all_codes)

        for raw_c, codes in b["course_institutions"].items():
            canon, aliases = normalize_course_name(raw_c)
            cslug = slugify(canon)
            if cslug not in course_slugs:
                cobj = {
                    "name": canon,
                    "slug": cslug,
                    "faculty": b["faculty_name"],
                    "qualification": b["qualification"],
                    "aliases": sorted(set(aliases)),
                }
                data["courses"].append(cobj)
                course_slugs[cslug] = cobj

            for code in codes:
                inst = eb.resolve_institution(code, "iei", {}, {}, iei_dir)
                ikey = f"{inst['institution_type']}:{inst['code']}"
                if ikey not in inst_keys:
                    base_s = slugify(inst["name"]) if inst["name"] != inst["code"] else slugify(f"{inst['code']}-iei")
                    s = base_s
                    n = 2
                    while s in inst_slugs:
                        s = f"{base_s}-{n}"
                        n += 1
                    inst["key"] = ikey
                    inst["slug"] = s
                    data["institutions"].append(inst)
                    inst_keys.add(ikey)
                    inst_slugs.add(s)

                pkey = (ikey, cslug, b["qualification"])
                if pkey in seen_progs:
                    continue
                seen_progs.add(pkey)

                iw = waivers.get(code, {})
                has_ov = bool(iw.get("utme_olevel") or iw.get("utme_subjects") or iw.get("general"))
                if has_ov:
                    added_overrides += 1
                added_utme += len(base_utme["clauses"])
                added_olevel += len(base_ol["clauses"])

                data["programmes"].append({
                    "institution_key": ikey,
                    "course_slug": cslug,
                    "published_title": clean_whitespace(raw_c),
                    "programme_type": "Full-time",
                    "faculty_name": b["faculty_name"],
                    "qualification": b["qualification"],
                    "academic_session": "Not specified in supplied brochure",
                    "direct_entry_text": "Not in supplied documents",
                    "olevel_summary_text": base_ol["summary"] or "Not in supplied documents",
                    "olevel_min_credits": base_ol["min_credits"],
                    "olevel_max_sittings": base_ol["max_sittings"],
                    "accepted_exams": base_ol["accepted_exams"],
                    "utme_subjects_text": base_utme["summary"] or "Not in supplied documents",
                    "special_considerations_text": " ".join(iw.get("general", []) + iw.get("utme_olevel", [])),
                    "cutoff_mark": None,
                    "cutoff_type": None,
                    "has_institution_override": has_ov,
                    "source_id": src_id,
                    "verification_status": "Extracted" if base_ol["clauses"] else "Pending Review",
                    "utme_clauses": base_utme["clauses"],
                    "olevel_clauses": base_ol["clauses"],
                })
                added_progs += 1

    report["total_institutions"] = len(data["institutions"])
    report["total_courses"] = len(data["courses"])
    report["total_institution_programmes"] = len(data["programmes"])
    report["programmes_with_institution_specific_overrides"] += added_overrides
    report["total_utme_requirement_clauses"] += added_utme
    report["total_olevel_requirement_clauses"] += added_olevel
    report["total_source_records"] = len(data["sources"])
    for d in report["brochure_breakdown"]:
        if d["filename"] == "inno-list-of-courses.pdf":
            d["blocks_extracted"] = len(blocks)
            d["courses_found"] = sum(len(b["course_institutions"]) for b in blocks)
            d["institution_programme_links"] = added_progs

    extracted_path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    # Refresh markdown report
    md = report_md_path.read_text(encoding="utf-8")
    md = md.replace(
        "| `inno-list-of-courses.pdf` | Innovation Enterprise Programmes | 0 | 0 | 0 | 0.11 |",
        f"| `inno-list-of-courses.pdf` | Innovation Enterprise Programmes | {len(blocks)} | {sum(len(b['course_institutions']) for b in blocks)} | {added_progs} | 0.25 |",
    )
    report_md_path.write_text(md, encoding="utf-8")
    print(f"Merged {added_progs} IEI NID programmes! Total programmes: {len(data['programmes'])}")

if __name__ == "__main__":
    main()
