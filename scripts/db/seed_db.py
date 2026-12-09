"""
Seed AdmitPath's relational SQLite database (`data/admitpath.db`) from the
offline extraction output (`data/extracted/extracted_data.json`).

Creates schema from `db/migrations/001_init.sql`, populates all normalized tables,
rebuilds FTS5 search indexes, and creates the initial default Admin user
(configurable via ADMIN_EMAIL / ADMIN_PASSWORD env vars).
"""

import hashlib
import json
import os
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent.parent
MIGRATION_SQL = ROOT_DIR / "db" / "migrations" / "001_init.sql"
EXTRACTED_JSON = ROOT_DIR / "data" / "extracted" / "extracted_data.json"
DB_PATH = ROOT_DIR / "data" / "admitpath.db"


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt}${dk.hex()}"


def slugify(text: str) -> str:
    import re
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "item"


def main():
    t0 = time.time()
    if not EXTRACTED_JSON.exists():
        raise FileNotFoundError(f"Missing {EXTRACTED_JSON}. Run scripts/extract/extract_brochures.py first.")

    with open(EXTRACTED_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)

    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    conn.execute("PRAGMA foreign_keys = ON;")

    print("1/6 Running migration 001_init.sql...")
    conn.executescript(MIGRATION_SQL.read_text(encoding="utf-8"))

    now = datetime.now(timezone.utc).isoformat()
    cur = conn.cursor()

    print("2/6 Seeding subjects & faculties...")
    subject_id_by_name: dict[str, int] = {}
    for s in data["subjects"]:
        cur.execute(
            "INSERT INTO subjects (name, slug, category, aliases_json) VALUES (?, ?, ?, ?)",
            (s["name"], slugify(s["name"]), s["category"], json.dumps(s["aliases"])),
        )
        subject_id_by_name[s["name"]] = cur.lastrowid

    faculty_id_by_name: dict[str, int] = {}
    faculty_names = sorted({c["faculty"] for c in data["courses"] if c.get("faculty")})
    for fname in faculty_names:
        cur.execute(
            "INSERT INTO faculties (name, slug) VALUES (?, ?)",
            (fname, slugify(fname)),
        )
        faculty_id_by_name[fname] = cur.lastrowid

    print("3/6 Seeding institutions, courses, and sources...")
    inst_id_by_key: dict[str, int] = {}
    for inst in data["institutions"]:
        cur.execute(
            """
            INSERT INTO institutions
                (code, name, slug, institution_type, ownership, state, location, website, description, verification_status, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
            """,
            (
                inst["code"],
                inst["name"],
                inst["slug"],
                inst["institution_type"],
                inst["ownership"],
                inst["state"],
                inst["location"],
                inst.get("website", ""),
                f"{inst['ownership']} {inst['institution_type']} in {inst['state']}." if inst["state"] != "Not in supplied documents" else f"{inst['institution_type']} listed in official JAMB brochure under code {inst['code']}.",
                inst.get("verification_status", "Extracted"),
                now,
                now,
            ),
        )
        inst_id = cur.lastrowid
        inst_id_by_key[inst["key"]] = inst_id
        cur.execute(
            "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) VALUES (?, ?, ?, ?, ?)",
            (inst_id, inst["name"], inst["code"], inst["state"], inst["institution_type"]),
        )

    course_id_by_slug: dict[str, int] = {}
    for c in data["courses"]:
        fid = faculty_id_by_name.get(c["faculty"])
        desc = (
            f"Academic programme in {c['name']} ({c['faculty']}). "
            f"Explore Nigerian institutions offering this course and compare each institution's documented UTME and O'Level requirements."
        )
        cur.execute(
            """
            INSERT INTO courses
                (name, slug, faculty_id, qualification, description, aliases_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                c["name"],
                c["slug"],
                fid,
                c.get("qualification", ""),
                desc,
                json.dumps(c.get("aliases", [])),
                now,
                now,
            ),
        )
        cid = cur.lastrowid
        course_id_by_slug[c["slug"]] = cid
        cur.execute(
            "INSERT INTO courses_fts (rowid, name, aliases, faculty_name) VALUES (?, ?, ?, ?)",
            (cid, c["name"], " ".join(c.get("aliases", [])), c.get("faculty", "")),
        )

    source_id_map: dict[int, int] = {}
    for src in data["sources"]:
        cur.execute(
            """
            INSERT INTO sources
                (document_filename, document_type, academic_session, page_number, page_end, section, raw_text, verification_status, processed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                src["document_filename"],
                src["document_type"],
                src["academic_session"],
                src.get("page_number"),
                src.get("page_end"),
                src.get("section", ""),
                src.get("raw_text", ""),
                src.get("verification_status", "Extracted"),
                src.get("processed_at", now),
            ),
        )
        source_id_map[src["id"]] = cur.lastrowid

    print(f"4/6 Seeding {len(data['programmes'])} institution-programme records and requirement clauses...")
    prog_inserted = 0
    utme_batch = []
    olevel_batch = []

    for p in data["programmes"]:
        inst_id = inst_id_by_key.get(p["institution_key"])
        course_id = course_id_by_slug.get(p["course_slug"])
        if not inst_id or not course_id:
            continue
        src_id = source_id_map.get(p["source_id"])

        try:
            cur.execute(
                """
                INSERT INTO institution_programmes (
                    institution_id, course_id, published_title, programme_type, faculty_name,
                    qualification, academic_session, direct_entry_text, olevel_summary_text,
                    olevel_min_credits, olevel_max_sittings, accepted_exams_json,
                    utme_subjects_text, special_considerations_text, cutoff_mark, cutoff_type,
                    additional_notes, has_institution_override, source_id, verification_status,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    inst_id,
                    course_id,
                    p["published_title"],
                    p["programme_type"],
                    p["faculty_name"],
                    p["qualification"],
                    p["academic_session"],
                    p["direct_entry_text"],
                    p["olevel_summary_text"],
                    p["olevel_min_credits"],
                    p["olevel_max_sittings"],
                    json.dumps(p["accepted_exams"]),
                    p["utme_subjects_text"],
                    p["special_considerations_text"],
                    p["cutoff_mark"],
                    p["cutoff_type"],
                    "",
                    1 if p["has_institution_override"] else 0,
                    src_id,
                    p["verification_status"],
                    now,
                    now,
                ),
            )
        except sqlite3.IntegrityError:
            continue

        pid = cur.lastrowid
        prog_inserted += 1

        for u in p.get("utme_clauses", []):
            utme_batch.append((
                pid,
                subject_id_by_name.get(u["subject"]),
                u["subject"],
                u["requirement_type"],
                u.get("group_label"),
                u.get("group_pick_count"),
                u.get("notes"),
                src_id,
            ))

        for o in p.get("olevel_clauses", []):
            olevel_batch.append((
                pid,
                subject_id_by_name.get(o["subject"]),
                o["subject"],
                o.get("min_grade", "C6"),
                o["requirement_type"],
                o.get("group_label"),
                o.get("group_pick_count"),
                None,
                src_id,
            ))

    cur.executemany(
        """
        INSERT INTO utme_requirements
            (institution_programme_id, subject_id, subject_name, requirement_type, group_label, group_pick_count, notes, source_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        utme_batch,
    )
    cur.executemany(
        """
        INSERT INTO olevel_requirements
            (institution_programme_id, subject_id, subject_name, min_grade, requirement_type, group_label, group_pick_count, notes, source_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        olevel_batch,
    )

    print("5/6 Creating default administrator account & initial audit log...")
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@admitpath.ng")
    admin_pass = os.environ.get("ADMIN_PASSWORD", "AdmitPathAdmin2026!")
    cur.execute(
        "INSERT INTO users (email, password_hash, name, role, created_at) VALUES (?, ?, ?, 'admin', ?)",
        (admin_email, hash_password(admin_pass), "AdmitPath Administrator", now),
    )

    cur.execute(
        """
        INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, created_at)
        VALUES ('system', NULL, 'bulk_seed', 'extraction_pipeline', ?, ?)
        """,
        (
            f"Seeded {len(inst_id_by_key)} institutions, {len(course_id_by_slug)} courses, {prog_inserted} institution programmes, {len(utme_batch)} UTME clauses, and {len(olevel_batch)} O'Level clauses from 15 JAMB brochure PDFs.",
            now,
        ),
    )

    conn.commit()
    conn.close()

    print(f"6/6 Done in {time.time() - t0:.2f}s! Database written to {DB_PATH}")
    print(f"    Institutions: {len(inst_id_by_key)}")
    print(f"    Courses:      {len(course_id_by_slug)}")
    print(f"    Programmes:   {prog_inserted}")
    print(f"    UTME clauses: {len(utme_batch)}")
    print(f"    O'Level cls:  {len(olevel_batch)}")


if __name__ == "__main__":
    main()
