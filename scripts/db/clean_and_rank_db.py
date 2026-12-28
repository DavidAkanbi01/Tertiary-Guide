"""
Clean, normalize, enrich, and rank Tertiary Guide SQLite database (`data/admitpath.db`).

Idempotent pipeline:
1. Safely adds summary, competitiveness, and ranking columns to `courses` and `institution_programmes`.
2. Removes garbage/non-course rows, header-contaminated programme rows, duplicate
   `(institution_id, course_id)` entries, 0-programme courses, and orphan unverified institutions.
3. Merges and renames broken, truncated, abbreviated, and misspelled course names;
   normalizes slash spacing and title casing on NCE/combined courses.
4. Cleans PDF line-wrap split words, stray single-letter OCR glitches, page-number prefixes,
   broken header prefixes, and `[Base brochure: ...]` internal annotations across all text columns.
5. Resolves additional verified Nigerian institution names/states/ownership.
6. Populates course summaries (duration, competitiveness level, overview, career opportunities)
   and course-specific national rankings + competitiveness tiers for institutions.
7. Rebuilds FTS5 search indexes (`courses_fts`, `institutions_fts`).
"""

import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = ROOT_DIR / "data" / "admitpath.db"


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "course"


def ensure_columns(cur: sqlite3.Cursor) -> None:
    course_cols = {r[1] for r in cur.execute("PRAGMA table_info(courses)").fetchall()}
    for col, ddl in [
        ("duration_years", "TEXT NOT NULL DEFAULT ''"),
        ("competitiveness_level", "TEXT NOT NULL DEFAULT ''"),
        ("career_opportunities", "TEXT NOT NULL DEFAULT ''"),
        ("overview_summary", "TEXT NOT NULL DEFAULT ''"),
    ]:
        if col not in course_cols:
            cur.execute(f"ALTER TABLE courses ADD COLUMN {col} {ddl}")

    prog_cols = {r[1] for r in cur.execute("PRAGMA table_info(institution_programmes)").fetchall()}
    for col, ddl in [
        ("course_rank", "INTEGER"),
        ("competitiveness_tier", "TEXT NOT NULL DEFAULT ''"),
        ("ranking_note", "TEXT NOT NULL DEFAULT ''"),
    ]:
        if col not in prog_cols:
            cur.execute(f"ALTER TABLE institution_programmes ADD COLUMN {col} {ddl}")

    cur.execute(
        "CREATE INDEX IF NOT EXISTS idx_prog_course_rank ON institution_programmes(course_id, course_rank)"
    )


def merge_course_into(cur: sqlite3.Cursor, src_id: int, target_id: int) -> None:
    """Move all institution_programmes from src_id to target_id, deduplicating collisions."""
    if src_id == target_id:
        return
    src_rows = cur.execute(
        """
        SELECT id, institution_id, qualification, olevel_summary_text, special_considerations_text
        FROM institution_programmes WHERE course_id = ?
        """,
        (src_id,),
    ).fetchall()

    for pid, inst_id, qual, olevel_txt, spec_txt in src_rows:
        existing = cur.execute(
            """
            SELECT id, olevel_summary_text, special_considerations_text
            FROM institution_programmes
            WHERE institution_id = ? AND course_id = ? AND qualification = ?
            """,
            (inst_id, target_id, qual),
        ).fetchone()
        if existing:
            ex_id, ex_ol, ex_sp = existing
            # Keep whichever row is richer
            src_score = len(olevel_txt or "") + len(spec_txt or "") + cur.execute(
                "SELECT COUNT(*) FROM olevel_requirements WHERE institution_programme_id = ?", (pid,)
            ).fetchone()[0] * 10
            ex_score = len(ex_ol or "") + len(ex_sp or "") + cur.execute(
                "SELECT COUNT(*) FROM olevel_requirements WHERE institution_programme_id = ?", (ex_id,)
            ).fetchone()[0] * 10
            if src_score > ex_score:
                cur.execute("DELETE FROM institution_programmes WHERE id = ?", (ex_id,))
                cur.execute(
                    "UPDATE institution_programmes SET course_id = ? WHERE id = ?",
                    (target_id, pid),
                )
            else:
                cur.execute("DELETE FROM institution_programmes WHERE id = ?", (pid,))
        else:
            cur.execute(
                "UPDATE institution_programmes SET course_id = ? WHERE id = ?",
                (target_id, pid),
            )

    cur.execute("DELETE FROM courses WHERE id = ?", (src_id,))


def rename_or_merge_course(cur: sqlite3.Cursor, src_name_exact: str, new_name: str, now: str) -> None:
    src_row = cur.execute(
        "SELECT id FROM courses WHERE name = ?", (src_name_exact,)
    ).fetchone()
    if not src_row:
        return
    src_id = src_row[0]

    target_row = cur.execute(
        "SELECT id FROM courses WHERE LOWER(name) = LOWER(?) AND id != ?",
        (new_name, src_id),
    ).fetchone()
    if target_row:
        merge_course_into(cur, src_id, target_row[0])
    else:
        base_slug = slugify(new_name)
        slug = base_slug
        conflict = cur.execute(
            "SELECT id FROM courses WHERE slug = ? AND id != ?", (slug, src_id)
        ).fetchone()
        if conflict:
            slug = f"{base_slug}-{src_id}"
        cur.execute(
            "UPDATE courses SET name = ?, slug = ?, updated_at = ? WHERE id = ?",
            (new_name, slug, now, src_id),
        )


def merge_course_by_id_and_name(cur: sqlite3.Cursor, src_id: int, target_name: str, now: str) -> None:
    exists = cur.execute("SELECT id, name FROM courses WHERE id = ?", (src_id,)).fetchone()
    if not exists:
        return
    target = cur.execute(
        "SELECT id FROM courses WHERE LOWER(name) = LOWER(?) AND id != ?",
        (target_name, src_id),
    ).fetchone()
    if target:
        merge_course_into(cur, src_id, target[0])
    else:
        base_slug = slugify(target_name)
        slug = base_slug
        conflict = cur.execute(
            "SELECT id FROM courses WHERE slug = ? AND id != ?", (slug, src_id)
        ).fetchone()
        if conflict:
            slug = f"{base_slug}-{src_id}"
        cur.execute(
            "UPDATE courses SET name = ?, slug = ?, updated_at = ? WHERE id = ?",
            (target_name, slug, now, src_id),
        )


def deduplicate_institution_programmes(cur: sqlite3.Cursor) -> int:
    """For any (institution_id, course_id) with multiple rows, keep the richest one."""
    dups = cur.execute(
        """
        SELECT institution_id, course_id, COUNT(*) as c
        FROM institution_programmes
        GROUP BY institution_id, course_id
        HAVING c > 1
        """
    ).fetchall()
    removed = 0
    for inst_id, course_id, _ in dups:
        rows = cur.execute(
            """
            SELECT ip.id, ip.olevel_summary_text, ip.special_considerations_text,
                   ip.utme_subjects_text, ip.has_institution_override,
                   (SELECT COUNT(*) FROM olevel_requirements o WHERE o.institution_programme_id = ip.id) as ol_cnt,
                   (SELECT COUNT(*) FROM utme_requirements u WHERE u.institution_programme_id = ip.id) as ut_cnt
            FROM institution_programmes ip
            WHERE ip.institution_id = ? AND ip.course_id = ?
            """,
            (inst_id, course_id),
        ).fetchall()
        scored = []
        for r in rows:
            pid, ol_txt, sp_txt, ut_txt, has_ov, ol_cnt, ut_cnt = r
            score = (
                (has_ov or 0) * 500
                + ol_cnt * 20
                + ut_cnt * 15
                + len(sp_txt or "")
                + len(ol_txt or "")
                + len(ut_txt or "")
            )
            scored.append((score, pid))
        scored.sort(reverse=True)
        for _, drop_id in scored[1:]:
            cur.execute("DELETE FROM institution_programmes WHERE id = ?", (drop_id,))
            removed += 1
    return removed


SMALL_WORDS = {"and", "of", "in", "with", "or", "for", "to", "at", "by", "on", "the", "a", "an"}
UPPER_TOKENS = {"IT", "ICT", "NCE", "ND", "HND", "NID", "L1", "L2", "GIS", "TV", "HR", "AI", "ML", "II", "III", "IV"}


def smart_title_part(part: str) -> str:
    tokens = part.strip().split()
    if not tokens:
        return ""
    out = []
    for idx, tok in enumerate(tokens):
        # Preserve parentheses cleanly
        m = re.match(r"^(\(?)(.*?)(\)?)$", tok)
        if not m:
            out.append(tok)
            continue
        pre, core, post = m.groups()
        if not core:
            out.append(tok)
            continue
        upper_core = core.upper()
        if upper_core in UPPER_TOKENS:
            out.append(f"{pre}{upper_core}{post}")
        elif "-" in core:
            hyphen_parts = [hp.capitalize() if hp.upper() not in UPPER_TOKENS else hp.upper() for hp in core.split("-")]
            out.append(f"{pre}{'-'.join(hyphen_parts)}{post}")
        elif idx > 0 and pre == "" and core.lower() in SMALL_WORDS:
            out.append(f"{pre}{core.lower()}{post}")
        else:
            # Handle lowercase leading letters or ALLCAPS words properly
            if core.islower() or core.isupper():
                out.append(f"{pre}{core.capitalize()}{post}")
            else:
                out.append(f"{pre}{core[0].upper()}{core[1:]}{post}")
    return " ".join(out)


def normalize_course_name_slashes(name: str) -> str:
    # Normalize "Arabic/hausa" -> "Arabic / Hausa", "(double Major)" -> "(Double Major)"
    name = re.sub(r"\s*/\s*", " / ", name.strip())
    parts = [smart_title_part(p) for p in name.split(" / ")]
    cleaned = " / ".join(p for p in parts if p)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


SPLIT_WORD_REPLACEMENTS = [
    (re.compile(r"\bGovernme\s+nt\b", re.I), "Government"),
    (re.compile(r"\bGovern\s+ment\b", re.I), "Government"),
    (re.compile(r"\bAgricultura\s+l\b", re.I), "Agricultural"),
    (re.compile(r"\bMathematic\s+s\b", re.I), "Mathematics"),
    (re.compile(r"\bMathemati\s+cs\b", re.I), "Mathematics"),
    (re.compile(r"\bHisto\s+ry\b", re.I), "History"),
    (re.compile(r"\bPhysic\s+s\b", re.I), "Physics"),
    (re.compile(r"\bSoci\s+al\b", re.I), "Social"),
    (re.compile(r"\bholder\s+s\b", re.I), "holders"),
    (re.compile(r"\bZoolog\s+y\b", re.I), "Zoology"),
    (re.compile(r"\bZoolo\s+gy\b", re.I), "Zoology"),
    (re.compile(r"\bGeolo\s+gy\b", re.I), "Geology"),
    (re.compile(r"\bEconomi\s+cs\b", re.I), "Economics"),
    (re.compile(r"\bElectrica\s+l\b", re.I), "Electrical"),
    (re.compile(r"\bBotan\s+y\b", re.I), "Botany"),
    (re.compile(r"\bTechnolo\s+gy\b", re.I), "Technology"),
    (re.compile(r"\bPolitica\s+l\b", re.I), "Political"),
    (re.compile(r"\bBiolog\s+y\b", re.I), "Biology"),
    (re.compile(r"\bChemistr\s+y\b", re.I), "Chemistry"),
    (re.compile(r"\bGeograph\s+y\b", re.I), "Geography"),
    (re.compile(r"\bEnglis\s+h\b", re.I), "English"),
    (re.compile(r"\bCommerc\s+e\b", re.I), "Commerce"),
    (re.compile(r"\bAccountin\s+g\b", re.I), "Accounting"),
]

HEADER_FRAGMENTS = [
    re.compile(r"AL DIPLOMA \(ND\) AND EN\s*", re.I),
    re.compile(r"OR EACH COURSE\s*", re.I),
    re.compile(r"RAMMES AVAILABLE AT THE NATIONA\s*", re.I),
    re.compile(r"ND THE REQUIREMENTS FO\s*", re.I),
]

GARBAGE_EXACT = {
    "",
    "(",
    "( (",
    "()",
    "not in supplied documents",
    "al diploma (nd) and en",
    "or each course",
    "rammes available at the nationa",
    "nd the requirements fo",
}


def clean_text_field(text: str, field_name: str) -> str:
    if not text:
        return ""
    out = text

    # Remove exact known stray-letter OCR artifacts
    out = out.replace("Agric Science, d Economics and G h Geography", "Agricultural Science, Economics and Geography")
    out = out.replace("Agric. Science, d Economics and G h Geography", "Agricultural Science, Economics and Geography")
    out = out.replace("Biology and Economics. x", "Biology and Economics.")

    # Remove internal [Base brochure: ...] annotations
    out = re.sub(r"\s*\[Base brochure:[^\]]*\]", "", out, flags=re.I)

    # Replace brochure separator wording
    out = out.replace(" | Institution-specific note: ", " — Institution note: ")
    out = re.sub(r"^\s*\|\s*Institution-specific note:\s*", "", out, flags=re.I)

    # Strip broken header prefixes
    for rx in HEADER_FRAGMENTS:
        out = rx.sub("", out)

    # Strip trailing stray x / xl markers after period or space
    out = re.sub(r"\.\s+x[l]?\s*$", ".", out, flags=re.I)
    out = re.sub(r"\s+xl\)\s*", " ", out, flags=re.I)
    out = re.sub(r"\s+x\s*$", "", out)

    # Strip leading page numbers like "576 Mathematics" or "5 Five (5) SSC"
    if field_name in ("utme_subjects_text", "olevel_summary_text"):
        out = re.sub(r"^\s*\d{1,4}\s+(?=(?:[A-Z][a-z]+|Five|Four|Six|Three|Two))", "", out)

    # Fix split words
    for rx, repl in SPLIT_WORD_REPLACEMENTS:
        out = rx.sub(repl, out)

    # Collapse whitespace
    out = re.sub(r"\s+", " ", out).strip()

    # Check if emptied or only garbage remains
    if out.lower() in GARBAGE_EXACT:
        if field_name in ("utme_subjects_text", "olevel_summary_text"):
            return "Confirm exact subject requirements directly with the institution."
        if field_name == "direct_entry_text":
            return "Check directly with the institution."
        return ""

    # Clean orphan opening parentheses only
    if re.fullmatch(r"[\s().,;:-]+", out):
        if field_name in ("utme_subjects_text", "olevel_summary_text"):
            return "Confirm exact subject requirements directly with the institution."
        return ""

    return out


# Additional verified Nigerian institutions to resolve raw code entries
EXTRA_VERIFIED_INSTITUTIONS = {
    "YABATECH": ("Yaba College of Technology, Yaba", "Polytechnic", "Federal", "Lagos", "Yaba, Lagos State", "https://yabatech.edu.ng"),
    "FEDPO-ILA": ("Federal Polytechnic, Ilaro", "Polytechnic", "Federal", "Ogun", "Ilaro, Ogun State", "https://federalpolyilaro.edu.ng"),
    "PEACELAND UNI": ("Peaceland University, Enugu", "University", "Private", "Enugu", "Enugu, Enugu State", "https://peacelanduni.edu.ng"),
    "SAM-MARIS": ("Sam Maris University, Supare-Akoko", "University", "Private", "Ondo", "Supare-Akoko, Ondo State", "https://smu.edu.ng"),
    "MADUKA": ("Maduka University, Ekwegbe", "University", "Private", "Enugu", "Ekwegbe, Enugu State", "https://madukauniversity.edu.ng"),
    "UNINIGER": ("University on the Niger, Umunya", "University", "Private", "Anambra", "Umunya, Anambra State", "https://uniniger.edu.ng"),
    "AZMAN": ("Azman University, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://azmanuniversity.edu.ng"),
    "EL-AMIN": ("El-Amin University, Minna", "University", "Private", "Niger", "Minna, Niger State", "https://elaminuniversity.edu.ng"),
    "LEGACY": ("Legacy University, Okija", "University", "Private", "Anambra", "Okija, Anambra State", "https://legacyuniversity.edu.ng"),
    "KHAIRUN": ("Khalifa Isyaku Rabiu University, Kano", "University", "Private", "Kano", "Kano, Kano State", "https://khairun.edu.ng"),
    "ALETHEIA": ("Aletheia University, Ago-Iwoye", "University", "Private", "Ogun", "Ago-Iwoye, Ogun State", "https://aletheiauniversity.edu.ng"),
    "JEWEL": ("Jewel University, Gombe", "University", "Private", "Gombe", "Gombe, Gombe State", "https://jeweluniversity.edu.ng"),
    "COSMOPOLITAN": ("Cosmopolitan University, Abuja", "University", "Private", "FCT Abuja", "Abuja, FCT", "https://cosmopolitan.edu.ng"),
    "BCU": ("British Canadian University, Obudu", "University", "Private", "Cross River", "Obudu, Cross River State", "https://bcu.edu.ng"),
    "DANUMS": ("David Umahi Federal University of Health Sciences, Uburu", "University", "Federal", "Ebonyi", "Uburu, Ebonyi State", "https://dufuhs.edu.ng"),
    "KUM": ("Khadija University, Majia", "University", "Private", "Jigawa", "Majia, Jigawa State", "https://kum.edu.ng"),
    "MOCPEN": ("Michael Otedola College of Primary Education, Epe", "College of Education", "State", "Lagos", "Noforija, Epe, Lagos State", "https://mocped.edu.ng"),
    "EDZAR": ("Federal College of Education, Zaria (Degree)", "University", "Federal", "Kaduna", "Zaria, Kaduna State", "https://fcezaria.edu.ng"),
    "EDUMUNZ": ("Federal College of Education (Technical), Umunze (Degree)", "University", "Federal", "Anambra", "Umunze, Anambra State", "https://fcetumunze.edu.ng"),
    "EDAKOKA": ("Federal College of Education (Technical), Akoka (Degree)", "University", "Federal", "Lagos", "Akoka, Lagos State", "https://fcetakoka.edu.ng"),
    "SPORTS-UNI": ("Sports University of Nigeria, Idumuje-Ugboko", "University", "Private", "Delta", "Idumuje-Ugboko, Delta State", "https://sportsuniversity.edu.ng"),
    "PRIME-UNI": ("Prime University, Kuje", "University", "Private", "FCT Abuja", "Kuje, FCT Abuja", "https://primeuniversity.edu.ng"),
    "HUDA": ("Huda University, Gusau", "University", "Private", "Zamfara", "Gusau, Zamfara State", "https://hudauniversity.edu.ng"),
    "ICONIC-OU": ("Iconic Open University, Sokoto", "University", "Private", "Sokoto", "Sokoto, Sokoto State", "https://iconicuniversity.edu.ng"),
    "ABIAPOLY": ("Abia State Polytechnic, Aba", "Polytechnic", "State", "Abia", "Aba, Abia State", "https://abiastatepolytechnic.edu.ng"),
    "ADEYEMIDEG": ("Adeyemi Federal University of Education, Ondo (Degree)", "University", "Federal", "Ondo", "Ondo, Ondo State", "https://afued.edu.ng"),
}


# Curated Course Summaries: name (lowercased) -> (duration_years, competitiveness_level, overview_summary, career_opportunities)
COURSE_SUMMARIES = {
    "medicine and surgery": (
        "6 years (MBBS)",
        "Very High",
        "Trains physicians in human anatomy, clinical diagnostics, surgery, and patient care across preclinical and hospital-based clinical years.",
        "Hospitals & teaching centres, specialist residency, public health agencies (NCDC, WHO), medical research, telemedicine, and health administration."
    ),
    "law": (
        "5 years (LL.B)",
        "Very High",
        "Covers constitutional, criminal, corporate, property, and international law, followed by one year at the Nigerian Law School to qualify for the Bar.",
        "Legal practice & litigation, corporate counsel, fintech/tech law, banking & energy advisory, judiciary, arbitration, and policy drafting."
    ),
    "computer science": (
        "4 years (B.Sc.)",
        "Very High",
        "Builds core skills in algorithms, software development, databases, computer architecture, artificial intelligence, and cybersecurity.",
        "Software engineering, fintech, data & AI engineering, cloud architecture, cybersecurity, product management, and remote global tech roles."
    ),
    "nursing science": (
        "5 years (B.N.Sc.)",
        "Very High",
        "Prepares registered nurses through clinical rotations, anatomy, pharmacology, maternal-child care, and community health nursing.",
        "Public & private hospitals, community health, midwifery, occupational health, nursing education, NGOs, and international healthcare careers."
    ),
    "pharmacy": (
        "5–6 years (B.Pharm / Pharm.D)",
        "Very High",
        "Focuses on drug design, pharmacology, clinical pharmacy, dispensing safety, and pharmaceutical manufacturing standards.",
        "Hospital & community pharmacy, pharmaceutical companies, regulatory agencies (NAFDAC), clinical trials, and public health logistics."
    ),
    "accounting": (
        "4 years (B.Sc.)",
        "High",
        "Develops expertise in financial reporting, auditing, taxation, management accounting, and corporate governance aligned with ICAN/ACCA tracks.",
        "Audit & consulting (Big Four), banking, corporate finance, tax advisory, forensic accounting, public sector finance, and fintech operations."
    ),
    "economics": (
        "4 years (B.Sc.)",
        "High",
        "Examines how markets, governments, trade, and monetary policy shape growth using statistical modeling and quantitative analysis.",
        "Banking & investment research, policy analysis (CBN, ministries), data analytics, consulting, international development, and corporate strategy."
    ),
    "mass communication": (
        "4 years (B.Sc.)",
        "High",
        "Combines journalism, broadcasting, digital media, public relations, advertising, and strategic storytelling for modern audiences.",
        "Broadcast & digital media, PR & communications agencies, advertising, brand strategy, content production, corporate affairs, and journalism."
    ),
    "mechanical engineering": (
        "5 years (B.Eng.)",
        "High",
        "Covers thermodynamics, fluid mechanics, machine design, manufacturing systems, robotics, and energy conversion.",
        "Oil & gas, manufacturing, automotive & aviation maintenance, power plants, construction MEP, industrial automation, and consulting."
    ),
    "civil engineering": (
        "5 years (B.Eng.)",
        "High",
        "Trains engineers to design, build, and maintain roads, bridges, buildings, dams, water supply, and urban infrastructure.",
        "Construction & real estate, highway & bridge works, structural consulting, oil & gas facilities, urban infrastructure agencies, and project management."
    ),
    "electrical and electronics engineering": (
        "5 years (B.Eng.)",
        "High",
        "Explores power generation/transmission, circuit design, telecommunications, control systems, and embedded hardware.",
        "Power & renewable energy, telecoms (MTN, Airtel), industrial automation, electronics manufacturing, oil & gas instrumentation, and tech hardware."
    ),
    "petroleum engineering": (
        "5 years (B.Eng.)",
        "High",
        "Focuses on drilling, reservoir modeling, production optimization, and safe extraction of oil and natural gas resources.",
        "Upstream oil & gas operators, energy servicing firms, reservoir engineering consultancies, gas commercialization, and energy transition roles."
    ),
    "chemical engineering": (
        "5 years (B.Eng.)",
        "High",
        "Applies chemistry, physics, and process design to turn raw materials into fuels, polymers, foods, pharmaceuticals, and clean water.",
        "Petrochemicals, FMCG & food processing, pharmaceuticals, cement & paints, environmental engineering, and energy production."
    ),
    "computer engineering": (
        "5 years (B.Eng.)",
        "Very High",
        "Bridges electrical engineering and computer science across microprocessors, embedded systems, networking, and software.",
        "Embedded systems, telecommunications, IoT & hardware design, software engineering, cybersecurity, cloud infrastructure, and robotics."
    ),
    "aerospace engineering": (
        "5 years (B.Eng.)",
        "High",
        "Studies aerodynamics, propulsion, avionics, flight structures, and spacecraft systems for aviation and defence industries.",
        "Aviation & airline engineering (NCAA, MROs), drone/UAV systems, defence research, propulsion & mechanical design, and global aerospace firms."
    ),
    "architecture": (
        "4–6 years (B.Sc. / B.Arch.)",
        "High",
        "Blends spatial design, building technology, structural principles, sustainability, and urban planning studios.",
        "Architectural design firms, real estate development, urban regeneration, interior architecture, construction supervision, and 3D visualization."
    ),
    "biochemistry": (
        "4 years (B.Sc.)",
        "Moderate",
        "Investigates chemical processes inside living organisms, covering genetics, enzymology, metabolism, and molecular biology.",
        "Diagnostics & clinical labs, pharmaceuticals, food & beverage quality control, biotech research, cosmetics, and academia."
    ),
    "microbiology": (
        "4 years (B.Sc.)",
        "Moderate",
        "Studies bacteria, viruses, fungi, and immunity with practical applications in healthcare, food safety, and environmental science.",
        "Medical & diagnostic labs, food/brewery quality assurance, public health agencies, pharmaceuticals, environmental monitoring, and research."
    ),
    "medical laboratory science": (
        "5 years (B.MLS)",
        "Very High",
        "Trains diagnostic scientists in clinical chemistry, haematology, microbiology, histopathology, and molecular diagnostics.",
        "Hospital laboratories, private diagnostic centres, public health surveillance (NCDC), blood banks, research institutes, and biotech sales."
    ),
    "physiotherapy": (
        "5–6 years (B.MR / DPT)",
        "High",
        "Prepares rehabilitation specialists who restore movement and manage musculoskeletal, neurological, and sports injuries.",
        "Hospitals, orthopaedic & sports clinics, private rehabilitation practices, fitness wellness centres, NGOs, and international health systems."
    ),
    "radiography and radiation science": (
        "5 years (B.Rad.)",
        "High",
        "Teaches medical imaging technologies including X-ray, CT, MRI, ultrasound, and safe clinical radiation oncology practice.",
        "Diagnostic imaging centres, teaching hospitals, cancer treatment units, medical equipment companies, and radiation safety agencies."
    ),
    "dentistry and dental surgery": (
        "6 years (BDS)",
        "Very High",
        "Covers oral anatomy, restorative dentistry, orthodontics, oral surgery, and preventive dental public health.",
        "Dental hospitals & private clinics, maxillofacial surgery residency, public oral health programmes, and academic dentistry."
    ),
    "veterinary medicine": (
        "6 years (DVM)",
        "High",
        "Focuses on animal health, surgery, livestock disease control, food safety, and zoonotic disease surveillance.",
        "Veterinary clinics, commercial livestock/poultry farms, agricultural ministries, wildlife conservation, pharmaceuticals, and public health."
    ),
    "anatomy": (
        "4 years (B.Sc.)",
        "Moderate",
        "Studies human structural organization at gross, microscopic, and developmental levels, often supporting research or graduate medicine.",
        "Medical education, biomedical & forensic research, clinical trials, healthcare sales, and postgraduate medical/allied health pathways."
    ),
    "physiology": (
        "4 years (B.Sc.)",
        "Moderate",
        "Explores how organ systems function and regulate health, forming a strong base for biomedical research and health sciences.",
        "Physiology & clinical research labs, sports science, pharmaceutical companies, healthcare technology, and postgraduate clinical studies."
    ),
    "software engineering": (
        "4 years (B.Sc.)",
        "Very High",
        "Emphasizes structured software design, testing, DevOps, scalable web/mobile systems, and agile product delivery.",
        "Tech startups, fintechs, enterprise IT, QA & DevOps engineering, mobile app development, consulting, and remote international roles."
    ),
    "cyber security": (
        "4 years (B.Sc.)",
        "Very High",
        "Trains defenders in network security, ethical hacking, cryptography, digital forensics, and risk compliance.",
        "Banking & fintech security (SOC), telecoms, cloud security, government cyber agencies, penetration testing, and GRC consulting."
    ),
    "data science": (
        "4 years (B.Sc.)",
        "High",
        "Combines statistics, machine learning, programming, and visualization to extract decisions from complex datasets.",
        "Fintech credit modeling, telecom analytics, business intelligence, AI product teams, consulting, and e-commerce growth."
    ),
    "banking and finance": (
        "4 years (B.Sc.)",
        "Moderate",
        "Covers commercial banking, investments, corporate finance, credit analysis, insurance, and capital markets.",
        "Commercial & investment banks, asset management, pension funds, fintech lending, corporate treasury, and financial regulation."
    ),
    "business administration": (
        "4 years (B.Sc.)",
        "High",
        "Provides broad grounding in management, marketing, operations, strategy, entrepreneurship, and organizational leadership.",
        "Corporate management, consulting, sales & marketing, FMCG operations, HR, startups, and project coordination."
    ),
    "business management": (
        "4 years (B.Sc.)",
        "Moderate",
        "Equips students with practical skills in organizational planning, finance, marketing, and business decision-making.",
        "Operations management, retail & FMCG, SME entrepreneurship, corporate banking, logistics, and business development."
    ),
    "political science": (
        "4 years (B.Sc.)",
        "Moderate",
        "Studies governance, public policy, comparative politics, international affairs, and civic institutions.",
        "Civil service & ministries, policy think tanks, diplomacy, NGOs, corporate government relations, journalism, and academia."
    ),
    "international relations": (
        "4 years (B.Sc.)",
        "High",
        "Analyzes diplomacy, global trade, conflict resolution, foreign policy, and international organizations.",
        "Foreign service & embassies, multilateral NGOs (UN, ECOWAS), multinational corporate affairs, policy research, and journalism."
    ),
    "international relations and diplomacy": (
        "4 years (B.Sc.)",
        "High",
        "Combines diplomatic practice, international law, foreign policy analysis, and global security studies.",
        "Foreign ministry & diplomatic missions, NGOs, peacebuilding agencies, international business advisory, and policy institutes."
    ),
    "psychology": (
        "4 years (B.Sc.)",
        "Moderate",
        "Examines human behaviour, cognition, mental health, workplace dynamics, and research methods.",
        "HR & organizational development, counselling & clinical psychology (with postgraduate training), UX research, schools, and NGOs."
    ),
    "sociology": (
        "4 years (B.Sc.)",
        "Moderate",
        "Investigates social structures, communities, cultural change, demographics, and social policy.",
        "NGOs & social development, market & social research, HR, public administration, community advocacy, and media."
    ),
    "public administration": (
        "4 years (B.Sc.)",
        "Moderate",
        "Focuses on public sector management, budgeting, policy implementation, governance ethics, and local government.",
        "Federal & state ministries, parastatals, NGO programme management, policy analysis, and corporate regulatory compliance."
    ),
    "estate management": (
        "5 years (B.Sc.)",
        "Moderate",
        "Covers property valuation, real estate investment, land law, facility management, and development feasibility.",
        "Real estate firms, property valuation & surveying practices, banks' mortgage units, facility management, and urban development."
    ),
    "quantity surveying": (
        "5 years (B.Sc.)",
        "Moderate",
        "Specializes in construction cost estimation, procurement, contract administration, and project financial control.",
        "Construction companies, QS consulting firms, real estate developers, oil & gas project controls, and infrastructure ministries."
    ),
    "surveying and geoinformatics": (
        "5 years (B.Sc.)",
        "Moderate",
        "Trains professionals in land measurement, satellite mapping, GIS analytics, remote sensing, and geospatial engineering.",
        "Land & cadastral agencies, construction, oil & gas mapping, telecom planning, drone surveying, and environmental GIS consulting."
    ),
    "building": (
        "5 years (B.Sc.)",
        "Moderate",
        "Focuses on construction technology, structural detailing, building services, site management, and quality assurance.",
        "Building contractors, project management consultancies, real estate developers, government works agencies, and facility maintenance."
    ),
    "urban and regional planning": (
        "5 years (B.URP)",
        "Moderate",
        "Plans sustainable cities, transport networks, housing districts, land use zoning, and environmental resilience.",
        "State planning ministries, smart-city & real estate master planning, transport agencies, environmental consulting, and NGOs."
    ),
    "agriculture": (
        "5 years (B.Agric.)",
        "Accessible",
        "Integrates crop production, animal science, soil fertility, agribusiness, and modern food security practices.",
        "Commercial agribusiness, agro-allied processing, agricultural banking, extension services, food supply chains, and agri-tech startups."
    ),
    "agricultural economics and extension": (
        "5 years (B.Agric.)",
        "Accessible",
        "Connects farm production economics, agricultural marketing, rural finance, and farmer advisory outreach.",
        "Agri-fintech & rural banking, commodity trading, development agencies, food value chains, and policy ministries."
    ),
    "food science and technology": (
        "5 years (B.Sc. / B.Tech.)",
        "Moderate",
        "Applies chemistry, microbiology, and engineering to food processing, preservation, packaging, and safety standards.",
        "FMCG food & beverage manufacturers, quality control labs, NAFDAC/SON regulation, nutrition startups, and product R&D."
    ),
    "industrial chemistry": (
        "4 years (B.Sc.)",
        "Moderate",
        "Links chemical theory to large-scale manufacturing of plastics, soaps, paints, pharmaceuticals, and petrochemicals.",
        "Manufacturing QA/QC, petrochemicals, cosmetics, water treatment, pharmaceuticals, and analytical laboratories."
    ),
    "mathematics": (
        "4 years (B.Sc.)",
        "Moderate",
        "Builds rigorous problem-solving skills in calculus, algebra, optimization, probability, and quantitative modeling.",
        "Actuarial science, banking & risk analytics, data science, software engineering, operations research, and teaching."
    ),
    "statistics": (
        "4 years (B.Sc.)",
        "Moderate",
        "Develops expertise in probability, statistical inference, survey design, forecasting, and data analysis.",
        "Data analytics, insurance/actuarial roles, NBS & research agencies, telecoms, fintech risk teams, and biostatistics."
    ),
    "physics": (
        "4 years (B.Sc.)",
        "Moderate",
        "Explores mechanics, electromagnetism, optics, electronics, and energy systems with strong analytical training.",
        "Renewable energy, telecoms, instrumentation, geophysics, medical physics, data/tech roles, and academia."
    ),
    "geology": (
        "4 years (B.Sc.)",
        "Moderate",
        "Studies earth materials, mineralogy, stratigraphy, hydrogeology, and subsurface exploration techniques.",
        "Oil & gas exploration, solid minerals mining, groundwater & borehole consulting, geotechnical engineering, and environmental firms."
    ),
    "english language": (
        "4 years (B.A.)",
        "Moderate",
        "Strengthens linguistics, critical writing, communication theory, editing, and literary analysis.",
        "Media & publishing, corporate communications, content strategy, copywriting, teaching, diplomacy, and PR."
    ),
    "history and international studies": (
        "4 years (B.A.)",
        "Moderate",
        "Examines Nigerian, African, and global history alongside diplomacy, governance, and cultural analysis.",
        "Policy research, foreign service, museums & heritage, journalism, law (postgraduate), education, and NGOs."
    ),
    "fisheries and aquaculture": (
        "5 years (B.Sc.)",
        "Accessible",
        "Focuses on sustainable fish farming, aquatic biology, hatchery management, and seafood processing.",
        "Commercial fish farms, aquaculture consultancies, feed manufacturing, environmental conservation, and agri-exports."
    ),
    "agricultural engineering": (
        "5 years (B.Eng.)",
        "Moderate",
        "Applies engineering to farm mechanization, irrigation, post-harvest storage, food processing, and renewable rural energy.",
        "Agro-industrial estates, irrigation & water agencies, machinery servicing, food processing plants, and sustainable agriculture projects."
    ),
}


# Course-specific top Nigerian university rankings (researched standing, accreditation pedigree, & employer reputation)
# course_name_lower -> list of (institution_code, rank, short_note)
COURSE_RANKINGS = {
    "medicine and surgery": [
        ("IBADAN", 1, "Premier College of Medicine & UCH teaching hospital"),
        ("LAGOS", 2, "Flagship clinical training at CMUL & LUTH"),
        ("OAU", 3, "Rigorous medical curriculum & OAUTHC hospital"),
        ("UNN", 4, "Historic medical school at UNEC & Ituku-Ozalla"),
        ("ABU", 5, "Leading Northern Nigeria medical hub & ABUTH"),
        ("BENIN", 6, "Strong clinical grounding & UBTH teaching hospital"),
        ("ILORIN", 7, "High-demand programme with stable academic calendar"),
        ("BAYERO", 8, "Premier Northwest medical & research hub"),
        ("ABUAD", 9, "Top private medical school with modern teaching hospital"),
        ("BABCOCK", 10, "Leading private clinical medicine training"),
    ],
    "law": [
        ("LAGOS", 1, "Top-ranked for corporate, commercial & tech law"),
        ("OAU", 2, "Renowned for litigation, jurisprudence & Law School record"),
        ("ABU", 3, "Historic leader for law, judiciary & public service alumni"),
        ("IBADAN", 4, "Prestigious, highly selective Faculty of Law"),
        ("UNN", 5, "Flagship legal training at Enugu Campus (UNEC)"),
        ("BENIN", 6, "Strong, competitive faculty with top Bar performance"),
        ("LASU", 7, "Top state-owned Law faculty with standout Bar results"),
        ("ILORIN", 8, "Consistent, high-demand legal education"),
        ("BABCOCK", 9, "Leading private Law faculty & disciplined calendar"),
        ("ABUAD", 10, "Top private Law faculty with modern moot courts"),
    ],
    "computer science": [
        ("COVENANT", 1, "Leading ICT ecosystem, labs & tech employer pipeline"),
        ("LAGOS", 2, "Prime Lagos tech-cluster links & strong alumni network"),
        ("FUTA", 3, "Premier federal technology university for computing"),
        ("IBADAN", 4, "Strong theoretical foundations & research depth"),
        ("OAU", 5, "Pioneer Computer Science & Engineering department"),
        ("UNN", 6, "Well-established computing & software curriculum"),
        ("ABU", 7, "Leading Northern Nigeria computing & ICT hub"),
        ("ILORIN", 8, "High-demand computing programme with steady calendar"),
        ("BABCOCK", 9, "Top private university for software & computing"),
        ("FUTO", 10, "Specialized STEM & applied computing environment"),
    ],
    "software engineering": [
        ("COVENANT", 1, "Strong industry-aligned software ecosystem"),
        ("BABCOCK", 2, "Early pioneer of dedicated Software Engineering in Nigeria"),
        ("FUTA", 3, "Top specialized federal technology university"),
        ("FUTO", 4, "Strong applied engineering & systems focus"),
        ("UNN", 5, "Respected computing & engineering faculty"),
        ("ABU", 6, "Leading Northern tech & computing training"),
        ("BAYERO", 7, "Flagship Northern computing & software department"),
        ("NILE", 8, "Modern private computing labs & industry access"),
    ],
    "cyber security": [
        ("FUTA", 1, "Pioneer dedicated Cyber Security department in Nigeria"),
        ("COVENANT", 2, "Strong ICT infrastructure & security research"),
        ("FUTO", 3, "Specialized STEM & information security focus"),
        ("MINNA", 4, "Early cyber security & technology specialist"),
        ("ABU", 5, "Strong Northern computing & security training"),
        ("BAYERO", 6, "Established computing & information security hub"),
        ("NILE", 7, "Modern labs & Abuja industry connections"),
    ],
    "electrical and electronics engineering": [
        ("OAU", 1, "Historic benchmark for engineering & electronics training"),
        ("LAGOS", 2, "Strong power/telecom labs & Lagos industry pipeline"),
        ("ABU", 3, "Powerhouse engineering faculty for Northern Nigeria"),
        ("FUTA", 4, "Top specialized federal engineering university"),
        ("COVENANT", 5, "Modern labs & strong private-sector engineering rankings"),
        ("BENIN", 6, "Respected core electrical & electronics curriculum"),
        ("UNN", 7, "Long-standing accredited engineering pedigree"),
        ("FUTO", 8, "Hands-on STEM & industrial engineering focus"),
        ("MINNA", 9, "Specialized technology & telecoms engineering hub"),
        ("ILORIN", 10, "Reliable, high-demand accredited programme"),
    ],
    "mechanical engineering": [
        ("ABU", 1, "Historic pioneer for mechanical & industrial engineering"),
        ("LAGOS", 2, "Strong manufacturing & energy employer ties"),
        ("OAU", 3, "Rigorous analytical & workshop engineering training"),
        ("FUTA", 4, "Top federal technology university for mechanical design"),
        ("COVENANT", 5, "Modern robotics & mechanical labs"),
        ("BENIN", 6, "Renowned for thermal, production & oil-field engineering"),
        ("UNN", 7, "Long-standing accredited engineering tradition"),
        ("FUTO", 8, "Practical applied engineering focus"),
        ("ILORIN", 9, "Consistent academic calendar & strong accreditation"),
    ],
    "civil engineering": [
        ("ABU", 1, "Premier historic school for civil & structural engineering"),
        ("LAGOS", 2, "Strong structural & Lagos infrastructure industry links"),
        ("OAU", 3, "Respected civil & geotechnical engineering pedigree"),
        ("FUTA", 4, "Leading specialized federal technology university"),
        ("COVENANT", 5, "Modern civil labs & stable academic calendar"),
        ("UNN", 6, "Established structural & water resources tradition"),
        ("BENIN", 7, "Strong highway & structural engineering graduates"),
        ("FUTO", 8, "Applied infrastructure & construction engineering"),
        ("ILORIN", 9, "High-demand accredited civil engineering programme"),
    ],
    "chemical engineering": [
        ("OAU", 1, "One of Nigeria's oldest & most respected Chemical Engineering schools"),
        ("LAGOS", 2, "Strong process & FMCG/energy industry recruitment"),
        ("ABU", 3, "Leading process & petrochemical hub in the North"),
        ("BENIN", 4, "Strong oil, gas & process engineering pedigree"),
        ("COVENANT", 5, "Modern labs & strong corporate placement"),
        ("FUTO", 6, "Specialized technology & industrial process training"),
        ("UNN", 7, "Established chemical & process engineering faculty"),
        ("PHC", 8, "Prime Niger Delta energy & refinery proximity"),
    ],
    "computer engineering": [
        ("COVENANT", 1, "Top-ranked labs & hardware/software integration"),
        ("OAU", 2, "Pioneer Computer Science & Engineering programme"),
        ("LAGOS", 3, "Strong telecoms & Lagos tech industry links"),
        ("FUTA", 4, "Specialized federal technology university"),
        ("ABU", 5, "Leading Northern hardware & computing engineering"),
        ("BENIN", 6, "Well-regarded accredited computer engineering track"),
        ("FUTO", 7, "Strong STEM & embedded systems training"),
        ("MINNA", 8, "Specialized IT & systems engineering focus"),
    ],
    "petroleum engineering": [
        ("FUPRE", 1, "Specialized federal university for petroleum & energy"),
        ("BENIN", 2, "Highly respected petroleum & energy engineering alumni"),
        ("PHC", 3, "Direct Niger Delta oil & gas industry hub"),
        ("COVENANT", 4, "Modern labs & strong corporate energy recruitment"),
        ("IBADAN", 5, "Strong engineering & research pedigree"),
        ("LAGOS", 6, "Top corporate energy headquarters access"),
        ("FUTO", 7, "Established petroleum engineering programme"),
        ("RSU", 8, "Strong Port Harcourt oil-field proximity"),
    ],
    "agricultural engineering": [
        ("ABU", 1, "Historic leader linked to Institute for Agricultural Research"),
        ("FUTA", 2, "Premier federal technology university for agric mechanization"),
        ("IBADAN", 3, "Strong research-driven agricultural engineering"),
        ("FUNAAB", 4, "Top specialized University of Agriculture"),
        ("OAU", 5, "Well-established engineering & soil/water focus"),
        ("UNN", 6, "Long-standing accredited agricultural engineering"),
        ("MAKURDI", 7, "Leading food-basket agricultural engineering hub"),
        ("UMUDIKE", 8, "Specialized federal agriculture university"),
    ],
    "architecture": [
        ("ABU", 1, "Nigeria's oldest & most iconic School of Architecture"),
        ("OAU", 2, "Acclaimed design studios & urban architecture pedigree"),
        ("LAGOS", 3, "Strong commercial architecture & Lagos firm pipeline"),
        ("FUTA", 4, "Top technology-driven architecture & design school"),
        ("COVENANT", 5, "Modern design studios & top private standing"),
        ("MINNA", 6, "Specialized architecture & environmental design hub"),
        ("UNN", 7, "Established accredited architecture department"),
        ("FUTO", 8, "Strong technical & sustainable design training"),
        ("JOS", 9, "Respected architectural studio tradition"),
    ],
    "pharmacy": [
        ("OAU", 1, "Historic benchmark for pharmaceutical sciences in Nigeria"),
        ("IBADAN", 2, "Top research output & teaching hospital clinical pharmacy"),
        ("UNN", 3, "Pioneer, highly competitive Faculty of Pharmacy"),
        ("LAGOS", 4, "Strong clinical & pharmaceutical industry links"),
        ("ABU", 5, "Leading Northern pharmacy & research hub"),
        ("BENIN", 6, "Very strong clinical & dispensing pharmacy pedigree"),
        ("JOS", 7, "Respected pharmaceutical sciences tradition"),
        ("ILORIN", 8, "Steady, high-demand accredited pharmacy track"),
        ("UNIZIK", 9, "Strong Southeast pharmaceutical sciences faculty"),
    ],
    "nursing science": [
        ("IBADAN", 1, "Premier academic nursing & UCH clinical rotations"),
        ("OAU", 2, "Top-ranked nursing pedigree & OAUTHC training"),
        ("LAGOS", 3, "Strong clinical exposure at LUTH & Lagos hospitals"),
        ("UNN", 4, "Well-established nursing science department"),
        ("ABU", 5, "Leading Northern nursing education & ABUTH"),
        ("BENIN", 6, "Strong clinical training & UBTH access"),
        ("ILORIN", 7, "High-demand programme with steady calendar"),
        ("BABCOCK", 8, "Leading private university nursing programme"),
        ("ABUAD", 9, "Modern private clinical nursing facilities"),
        ("CALABAR", 10, "Established nursing & teaching hospital training"),
    ],
    "accounting": [
        ("LAGOS", 1, "Top recruiting target for Big Four & Nigerian banks"),
        ("COVENANT", 2, "ICAN/ACCA-aligned curriculum & corporate placement"),
        ("IBADAN", 3, "Strong analytical finance & economics foundation"),
        ("OAU", 4, "Highly respected management & accounting alumni"),
        ("UNN", 5, "Established accredited accounting department"),
        ("ABU", 6, "Leading Northern finance & public accounting hub"),
        ("ILORIN", 7, "Stable calendar & strong ICAN exam track record"),
        ("BABCOCK", 8, "Leading private accounting & business training"),
        ("PAN-ATLANTIC", 9, "Lagos Business School pedigree & corporate network"),
        ("LASU", 10, "Strong Lagos commercial & corporate accounting ties"),
    ],
    "banking and finance": [
        ("LAGOS", 1, "Direct access to Nigeria's banking & capital markets hub"),
        ("COVENANT", 2, "Top private finance & corporate readiness training"),
        ("OAU", 3, "Strong quantitative & financial economics tradition"),
        ("UNN", 4, "Established banking & finance department"),
        ("ABU", 5, "Leading Northern finance & policy alumni"),
        ("ILORIN", 6, "Consistent, high-demand finance programme"),
        ("BABCOCK", 7, "Well-regarded private business & finance school"),
        ("LASU", 8, "Strong Lagos financial services proximity"),
    ],
    "economics": [
        ("IBADAN", 1, "Premier Nigerian school for economic research & policy"),
        ("LAGOS", 2, "Strong quantitative & financial-sector links"),
        ("OAU", 3, "Respected economics faculty & development scholars"),
        ("COVENANT", 4, "Top private economics & research output"),
        ("UNN", 5, "Long-standing economics & policy pedigree"),
        ("ABU", 6, "Leading Northern economics & public policy hub"),
        ("ILORIN", 7, "Steady, widely sought economics programme"),
        ("LASU", 8, "Strong applied urban & policy economics"),
    ],
    "business administration": [
        ("LAGOS", 1, "Top corporate recruitment & Lagos business network"),
        ("COVENANT", 2, "Strong entrepreneurship & corporate-ready training"),
        ("UNN", 3, "Established management sciences pedigree"),
        ("OAU", 4, "Well-regarded leadership & strategy training"),
        ("ABU", 5, "Major Northern business & public management hub"),
        ("ILORIN", 6, "Reliable, high-demand accredited programme"),
        ("BABCOCK", 7, "Leading private business education"),
        ("PAN-ATLANTIC", 8, "Close ties to Lagos Business School ecosystem"),
    ],
    "mass communication": [
        ("LAGOS", 1, "Premier Mass Communication & Lagos media hub"),
        ("UNN", 2, "Nigeria's pioneer Department of Mass Communication"),
        ("COVENANT", 3, "Modern digital media & broadcast studios"),
        ("LASU", 4, "Acclaimed School of Communication & journalism labs"),
        ("BENIN", 5, "Strong broadcast & media studies reputation"),
        ("ABU", 6, "Leading Northern journalism & broadcast training"),
        ("BAYERO", 7, "Top Northern media & communications hub"),
        ("ILORIN", 8, "Steady, popular communications programme"),
        ("PAN-ATLANTIC", 9, "Industry-led media & strategic communication"),
        ("BABCOCK", 10, "Strong private media & PR training"),
    ],
    "biochemistry": [
        ("IBADAN", 1, "Top biomedical & biochemical research infrastructure"),
        ("OAU", 2, "Strong laboratory research & science pedigree"),
        ("LAGOS", 3, "Industry links across pharma & food manufacturing"),
        ("UNN", 4, "Established life sciences research tradition"),
        ("ABU", 5, "Leading Northern molecular & life sciences hub"),
        ("COVENANT", 6, "Modern private biotech & biochemistry labs"),
        ("BENIN", 7, "Strong life sciences faculty"),
        ("ILORIN", 8, "High-demand, steady science programme"),
        ("FUTA", 9, "Applied biotechnology & science focus"),
    ],
    "microbiology": [
        ("IBADAN", 1, "Leading medical & industrial microbiology research"),
        ("OAU", 2, "Strong lab culture & respected science graduates"),
        ("LAGOS", 3, "Close links to Lagos pharma & FMCG quality labs"),
        ("UNN", 4, "Established microbiology & biotech pedigree"),
        ("ABU", 5, "Major Northern biosciences & research centre"),
        ("COVENANT", 6, "Well-equipped private biosciences laboratories"),
        ("BENIN", 7, "Strong applied & clinical microbiology"),
        ("FUTA", 8, "Strong applied technology & food microbiology"),
        ("ILORIN", 9, "Reliable, popular science department"),
    ],
    "medical laboratory science": [
        ("UNN", 1, "Pioneer, highly competitive B.MLS programme"),
        ("IBADAN", 2, "Premier clinical diagnostics & UCH training"),
        ("LAGOS", 3, "Strong LUTH diagnostic rotations"),
        ("BENIN", 4, "Respected clinical laboratory sciences faculty"),
        ("ABU", 5, "Leading Northern diagnostic sciences hub"),
        ("CALABAR", 6, "Long-standing MLS accreditation pedigree"),
        ("UNIZIK", 7, "Well-regarded Southeast MLS training"),
        ("BABCOCK", 8, "Leading private diagnostic science programme"),
    ],
    "dentistry and dental surgery": [
        ("IBADAN", 1, "Premier dental school & UCH clinical excellence"),
        ("LAGOS", 2, "Leading dental training at CMUL & LUTH"),
        ("OAU", 3, "Strong oral surgery & clinical dentistry"),
        ("BENIN", 4, "Established dental school & UBTH hospital"),
        ("UNN", 5, "Respected Southeast dental surgery programme"),
        ("BAYERO", 6, "Leading Northern dental surgery hub"),
    ],
    "physiotherapy": [
        ("IBADAN", 1, "Nigeria's premier physiotherapy programme"),
        ("LAGOS", 2, "Strong clinical rehabilitation at LUTH"),
        ("OAU", 3, "Pioneer medical rehabilitation & clinical training"),
        ("UNN", 4, "Established physiotherapy department at UNEC"),
        ("BAYERO", 5, "Leading Northern physiotherapy hub"),
        ("BENIN", 6, "Growing clinical rehabilitation faculty"),
    ],
    "veterinary medicine": [
        ("IBADAN", 1, "Nigeria's oldest & top-ranked Vet Medicine faculty"),
        ("ABU", 2, "Historic Northern livestock & veterinary powerhouse"),
        ("UNN", 3, "Premier Southeast veterinary medicine school"),
        ("FUNAAB", 4, "Strong specialized animal & veterinary health"),
        ("MAKURDI", 5, "Key agricultural-belt veterinary training"),
        ("UDU", 6, "Leading Northwest veterinary medicine hub"),
    ],
    "agriculture": [
        ("IBADAN", 1, "Premier Faculty of Agriculture & research institutes"),
        ("FUNAAB", 2, "Top specialized University of Agriculture in Nigeria"),
        ("ABU", 3, "Major Northern agricultural research hub (IAR)"),
        ("UNN", 4, "Established agricultural sciences pedigree"),
        ("OAU", 5, "Strong crop, animal & extension sciences"),
        ("FUTA", 6, "Applied agricultural technology focus"),
        ("UMUDIKE", 7, "Leading Southeast University of Agriculture"),
        ("MAKURDI", 8, "Strong Middle-Belt agricultural research"),
    ],
    "agricultural economics and extension": [
        ("IBADAN", 1, "Top agricultural economics & policy research"),
        ("FUNAAB", 2, "Specialized agribusiness & extension training"),
        ("ABU", 3, "Strong Northern rural economics & IAR linkage"),
        ("UNN", 4, "Well-established extension & agric economics"),
        ("OAU", 5, "Strong agricultural economics pedigree"),
        ("UMUDIKE", 6, "Specialized Southeast agric economics"),
    ],
    "political science": [
        ("IBADAN", 1, "Historic benchmark for political theory & policy"),
        ("OAU", 2, "Vibrant governance, theory & public affairs tradition"),
        ("LAGOS", 3, "Strong policy & corporate affairs connections"),
        ("UNN", 4, "Respected political & administrative studies"),
        ("ABU", 5, "Influential Northern governance & leadership alumni"),
        ("LASU", 6, "Strong urban politics & policy faculty"),
        ("BENIN", 7, "Established political science department"),
        ("ILORIN", 8, "Steady, high-demand social science programme"),
    ],
    "international relations": [
        ("OAU", 1, "Famed pioneer International Relations department"),
        ("LAGOS", 2, "Strong diplomacy & multinational network"),
        ("IBADAN", 3, "Top research-driven international studies"),
        ("COVENANT", 4, "Strong private diplomacy & policy programme"),
        ("ABU", 5, "Respected Northern diplomacy & foreign affairs hub"),
        ("BABCOCK", 6, "Popular private international relations track"),
    ],
    "psychology": [
        ("IBADAN", 1, "Premier psychological research & clinical training"),
        ("LAGOS", 2, "Strong industrial/organizational & Lagos HR links"),
        ("OAU", 3, "Well-regarded behavioural science pedigree"),
        ("UNN", 4, "Established psychology department"),
        ("BENIN", 5, "Strong applied psychology tradition"),
        ("COVENANT", 6, "Modern private psychology labs"),
    ],
    "estate management": [
        ("LAGOS", 1, "Prime Lagos property & valuation market access"),
        ("OAU", 2, "One of Nigeria's oldest Estate Management departments"),
        ("FUTA", 3, "Strong technical & environmental valuation school"),
        ("ABU", 4, "Leading Northern real estate & land management hub"),
        ("COVENANT", 5, "Strong private real estate & corporate links"),
        ("UNN", 6, "Established Southeast estate management faculty"),
    ],
    "quantity surveying": [
        ("ABU", 1, "Pioneer school of Quantity Surveying in Nigeria"),
        ("OAU", 2, "Top cost engineering & construction economics pedigree"),
        ("LAGOS", 3, "Strong Lagos construction & infrastructure pipeline"),
        ("FUTA", 4, "Leading federal technology QS department"),
        ("FUTO", 5, "Strong project cost & engineering focus"),
        ("MINNA", 6, "Established environmental technology training"),
    ],
    "surveying and geoinformatics": [
        ("LAGOS", 1, "Pioneer Surveying & Geoinformatics department"),
        ("ABU", 2, "Historic Northern geospatial & mapping hub"),
        ("UNN", 3, "Established geodesy & GIS pedigree"),
        ("FUTA", 4, "Top remote sensing & technology school"),
        ("OAU", 5, "Strong geospatial & urban surveying tradition"),
        ("MINNA", 6, "Specialized GIS & applied surveying focus"),
    ],
    "food science and technology": [
        ("FUTA", 1, "Top technology-driven food processing department"),
        ("FUNAAB", 2, "Leading food & agro-processing specialization"),
        ("UNN", 3, "Established food science & nutrition pedigree"),
        ("IBADAN", 4, "Strong food technology & research depth"),
        ("OAU", 5, "Respected food science & technology track"),
        ("UMUDIKE", 6, "Strong Southeast agro-food processing hub"),
    ],
}

# Institutions with consistently high overall admissions demand in Nigeria
TIER1_DEMAND_CODES = {
    "IBADAN", "LAGOS", "OAU", "UNN", "ABU", "BENIN", "ILORIN", "COVENANT",
    "LASU", "FUTA", "FUTO", "MINNA", "BAYERO", "ABUJA", "PHC", "UNIZIK",
    "ABUAD", "BABCOCK", "PAN-ATLANTIC", "FUPRE",
}
TIER2_DEMAND_CODES = {
    "CALABAR", "UYO", "JOS", "MAIDUGURI", "UDU", "FUNAAB", "LAUTECH",
    "RSU", "DELSU", "OOU", "EKSU", "AAUA", "KWASU", "ESUTECH", "UNIOSUN",
    "BOWEN", "REDEEMERS", "NILE", "BAZE", "LANDMARK", "ATBU", "BAUCHI",
    "FED-OYE EKITI", "FED-DUTSINMA", "UMUDIKE", "MAKURDI", "YABATECH",
    "AUCHIPOLY", "FEDPO-ILA", "KAD-POLY",
}


def compute_competitiveness_tier(course_comp: str, inst_code: str, course_rank) -> str:
    if course_rank is not None and course_rank <= 5:
        return "Very Competitive"
    if course_rank is not None:
        return "Highly Competitive"
    code = (inst_code or "").upper()
    if course_comp == "Very High":
        return "Very Competitive" if code in TIER1_DEMAND_CODES else "Highly Competitive"
    if course_comp == "High":
        if code in TIER1_DEMAND_CODES:
            return "Highly Competitive"
        return "Moderately Competitive"
    if course_comp == "Moderate":
        if code in TIER1_DEMAND_CODES:
            return "Highly Competitive"
        if code in TIER2_DEMAND_CODES:
            return "Moderately Competitive"
        return "Accessible"
    return "Moderately Competitive" if code in TIER1_DEMAND_CODES else "Accessible"


def default_duration_for_faculty(faculty_name: str, qualification: str) -> str:
    qual = (qualification or "").upper()
    fac = (faculty_name or "").lower()
    if "NCE" in qual or "education (nce)" in fac:
        return "3 years (NCE)"
    if "NID" in qual or "innovation" in fac:
        return "2 years (NID)"
    if "ND" in qual or "polytechnic" in fac:
        return "2 years (ND)"
    if "medical" in fac or "pharmacy" in fac:
        return "5–6 years"
    if "engineering" in fac or "agriculture" in fac or "veterinary" in fac:
        return "5 years"
    if "law" in fac:
        return "5 years (LL.B)"
    return "4 years"


def default_comp_for_faculty(faculty_name: str) -> str:
    fac = (faculty_name or "").lower()
    if "law" in fac:
        return "Very High"
    if "medical" in fac or "engineering" in fac:
        return "High"
    if "social" in fac or "admin" in fac or "science" in fac or "arts" in fac:
        return "Moderate"
    return "Accessible"


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")
    cur = conn.cursor()
    now = datetime.now(timezone.utc).isoformat()

    print("1/7 Ensuring schema columns...")
    ensure_columns(cur)

    print("2/7 Removing garbage courses, header-garbled rows, and duplicates...")
    # Remove explicit garbage courses (cascades to institution_programmes)
    for bad_id in (897, 991, 552):
        cur.execute("DELETE FROM courses WHERE id = ?", (bad_id,))

    # Remove any header-contaminated institution_programmes rows
    cur.execute(
        """
        DELETE FROM institution_programmes
        WHERE UPPER(TRIM(published_title)) = 'PROG'
           OR UPPER(published_title) LIKE 'PROGRAMMES/COURSES AVAILABLE AT THE NIGERIA%'
           OR TRIM(published_title) = ''
        """
    )

    print("3/7 Fixing and merging broken, abbreviated, and misspelled course names...")
    # ID-based targeted merges/renames
    id_fixes = [
        (495, "Electrical and Electronics Engineering"),
        (889, "International Relations and Diplomacy"),
        (75, "Fisheries and Aquaculture"),
        (82, "Agricultural Economics and Extension"),
        (78, "Agricultural Economics and Extension"),
        (83, "Agricultural Extension and Rural Sociology"),
        (86, "Agricultural Extension Services"),
        (171, "Agribusiness"),
        (151, "Forestry and Environmental Management"),
        (678, "Chemistry and Industrial Chemistry"),
        (464, "Chemical and Petrochemical Engineering"),
        (533, "Surveying and Geoinformatics"),
        (457, "Agricultural and Bio-Environmental Engineering"),
        (900, "Agricultural and Bio-Environmental Engineering Technology"),
        (290, "Modern Languages"),
        (1297, "Special Education / Fine Art (Double Major)"),
        (451, "Transport Planning, Management and Education"),
        (428, "Adult Education and Community Development"),
        (797, "Archaeology"),
        (244, "History and Archaeology"),
        (843, "Broadcast Journalism"),
        (1042, "Christian Religious Studies / Tiv"),
        (1403, "Cosmetology and Beauty Therapy"),
        (200, "Drama, Dramatic and Performing Arts"),
        (393, "Educational Foundations and Administration"),
        (652, "Electronics"),
        (520, "Entrepreneurship"),
        (729, "Environmental Science and Technology"),
        (76, "Fisheries and Aquatic Environment Management"),
        (675, "Industrial Mathematics and Computer Science"),
        (825, "Information and Media Studies"),
        (892, "International Relations and Strategic Studies"),
        (588, "Islamic / Sharia Law"),
        (1248, "Izon / Christian Religious Studies"),
        (365, "Mechanical Metalwork Technology Education"),
        (658, "Physics and Astronomy"),
        (863, "Political Science and International Law and Diplomacy"),
        (818, "Public Administration and Local Government"),
        (68, "Public Relations"),
        (278, "Religions and Intercultural Studies"),
        (883, "Sociology and Anthropology"),
        (300, "Sociology and Anthropology"),
        (482, "Water Resources and Environmental Engineering"),
    ]
    for cid, target_name in id_fixes:
        merge_course_by_id_and_name(cur, cid, target_name, now)

    # Deduplicate any (institution_id, course_id) pairs (e.g. duplicate Meteorology at FUTA)
    dups_removed = deduplicate_institution_programmes(cur)
    print(f"    Removed {dups_removed} duplicate (institution, course) programme rows")

    # Delete all courses with 0 institution_programmes
    zero_deleted = cur.execute(
        """
        DELETE FROM courses
        WHERE NOT EXISTS (
            SELECT 1 FROM institution_programmes ip WHERE ip.course_id = courses.id
        )
        """
    ).rowcount
    print(f"    Deleted {zero_deleted} zero-institution courses")

    # Delete orphan unverified institutions with 0 programmes
    orphan_inst = cur.execute(
        """
        DELETE FROM institutions
        WHERE state = 'Not in supplied documents'
          AND ownership = 'Unverified'
          AND NOT EXISTS (
              SELECT 1 FROM institution_programmes ip WHERE ip.institution_id = institutions.id
          )
        """
    ).rowcount
    print(f"    Deleted {orphan_inst} orphan unverified institutions")

    # Normalize slash spacing & capitalization on remaining courses with '/' or lowercase starts
    # Preserve canonical slugs for existing courses unless colliding or broken
    all_courses = cur.execute("SELECT id, name, slug FROM courses ORDER BY id ASC").fetchall()
    norm_updates = 0
    for cid, name, slug in all_courses:
        if "/" in name or re.search(r"^[a-z]", name) or "(double Major)" in name or "(arabic Medium)" in name:
            new_name = normalize_course_name_slashes(name)
            if new_name != name:
                conflict = cur.execute(
                    "SELECT id FROM courses WHERE LOWER(name) = LOWER(?) AND id != ?",
                    (new_name, cid),
                ).fetchone()
                if conflict:
                    merge_course_into(cur, cid, conflict[0])
                else:
                    cur.execute(
                        "UPDATE courses SET name = ?, updated_at = ? WHERE id = ?",
                        (new_name, now, cid),
                    )
                norm_updates += 1
    print(f"    Normalized formatting on {norm_updates} combined/lowercase course names")

    print("4/7 Cleaning PDF split-word and stray-letter typos across text columns...")
    prog_rows = cur.execute(
        """
        SELECT id, utme_subjects_text, olevel_summary_text, direct_entry_text,
               special_considerations_text, additional_notes
        FROM institution_programmes
        """
    ).fetchall()
    text_fixed = 0
    for pid, ut, ol, de, sp, notes in prog_rows:
        n_ut = clean_text_field(ut, "utme_subjects_text")
        n_ol = clean_text_field(ol, "olevel_summary_text")
        n_de = clean_text_field(de, "direct_entry_text")
        n_sp = clean_text_field(sp, "special_considerations_text")
        n_notes = clean_text_field(notes, "additional_notes")
        if (n_ut, n_ol, n_de, n_sp, n_notes) != (ut, ol, de, sp, notes):
            cur.execute(
                """
                UPDATE institution_programmes
                SET utme_subjects_text = ?,
                    olevel_summary_text = ?,
                    direct_entry_text = ?,
                    special_considerations_text = ?,
                    additional_notes = ?
                WHERE id = ?
                """,
                (n_ut, n_ol, n_de, n_sp, n_notes, pid),
            )
            text_fixed += 1
    print(f"    Cleaned text fields on {text_fixed} programme records")

    # Clean group_label in utme_requirements and olevel_requirements
    for tbl in ("utme_requirements", "olevel_requirements"):
        g_rows = cur.execute(
            f"SELECT id, group_label FROM {tbl} WHERE group_label IS NOT NULL AND group_label != ''"
        ).fetchall()
        g_fixed = 0
        for rid, gl in g_rows:
            new_gl = clean_text_field(gl, "group_label")
            if new_gl != gl:
                cur.execute(f"UPDATE {tbl} SET group_label = ? WHERE id = ?", (new_gl, rid))
                g_fixed += 1
        print(f"    Cleaned {g_fixed} group_label entries in {tbl}")

    print("5/7 Resolving additional verified Nigerian institution profiles...")
    inst_fixed = 0
    for code, (name, itype, own, state, loc, web) in EXTRA_VERIFIED_INSTITUTIONS.items():
        rows = cur.execute(
            "SELECT id, name, state FROM institutions WHERE UPPER(code) = ?",
            (code.upper(),),
        ).fetchall()
        for iid, cur_name, cur_state in rows:
            if (
                cur_state == "Not in supplied documents"
                or cur_name.upper() == code.upper()
                or (code == "FEDPO-ILA" and cur_name == "Federal Polytechnic")
            ):
                cur.execute(
                    """
                    UPDATE institutions
                    SET name = ?, institution_type = ?, ownership = ?, state = ?,
                        location = ?, website = ?, verification_status = 'Verified', updated_at = ?
                    WHERE id = ?
                    """,
                    (name, itype, own, state, loc, web, now, iid),
                )
                inst_fixed += 1
    print(f"    Resolved/updated {inst_fixed} institution profiles")

    print("6/7 Populating course summaries, competitiveness levels, and school rankings...")
    # Clear old ranks before re-applying idempotently
    cur.execute("UPDATE institution_programmes SET course_rank = NULL, ranking_note = ''")

    course_info = cur.execute(
        """
        SELECT c.id, c.name, COALESCE(f.name, 'General') as fac, c.qualification
        FROM courses c
        LEFT JOIN faculties f ON f.id = c.faculty_id
        """
    ).fetchall()

    course_comp_by_id = {}
    summarized = 0
    for cid, cname, fac, qual in course_info:
        key = cname.lower().strip()
        if key in COURSE_SUMMARIES:
            dur, comp, ov, careers = COURSE_SUMMARIES[key]
            summarized += 1
        else:
            dur = default_duration_for_faculty(fac, qual)
            comp = default_comp_for_faculty(fac)
            ov = ""
            careers = ""
        course_comp_by_id[cid] = comp
        cur.execute(
            """
            UPDATE courses
            SET duration_years = ?, competitiveness_level = ?, overview_summary = ?, career_opportunities = ?, updated_at = ?
            WHERE id = ?
            """,
            (dur, comp, ov, careers, now, cid),
        )
    print(f"    Populated detailed summaries for {summarized} major courses (defaults for all {len(course_info)} courses)")

    # Apply course-specific institution rankings
    ranked_count = 0
    for cname_lower, rankings in COURSE_RANKINGS.items():
        c_row = cur.execute(
            "SELECT id FROM courses WHERE LOWER(name) = ?", (cname_lower,)
        ).fetchone()
        if not c_row:
            continue
        cid = c_row[0]
        for code, rank, note in rankings:
            res = cur.execute(
                """
                UPDATE institution_programmes
                SET course_rank = ?, ranking_note = ?, updated_at = ?
                WHERE course_id = ?
                  AND institution_id IN (SELECT id FROM institutions WHERE UPPER(code) = ?)
                """,
                (rank, note, now, cid, code.upper()),
            )
            ranked_count += res.rowcount
    print(f"    Assigned {ranked_count} course-specific national rankings")

    # Compute competitiveness_tier for ALL institution_programmes
    all_progs = cur.execute(
        """
        SELECT ip.id, ip.course_id, i.code, ip.course_rank
        FROM institution_programmes ip
        JOIN institutions i ON i.id = ip.institution_id
        """
    ).fetchall()
    tier_updates = []
    for pid, cid, icode, crank in all_progs:
        comp = course_comp_by_id.get(cid, "Moderate")
        tier = compute_competitiveness_tier(comp, icode, crank)
        tier_updates.append((tier, pid))
    cur.executemany(
        "UPDATE institution_programmes SET competitiveness_tier = ? WHERE id = ?",
        tier_updates,
    )
    print(f"    Computed competitiveness tiers for {len(tier_updates)} programme records")

    # Ensure zero empty courses remain after any last merge
    cur.execute(
        "DELETE FROM courses WHERE NOT EXISTS (SELECT 1 FROM institution_programmes ip WHERE ip.course_id = courses.id)"
    )

    print("7/7 Rebuilding FTS5 search indexes...")
    cur.execute("DROP TABLE IF EXISTS institutions_fts")
    cur.execute(
        "CREATE VIRTUAL TABLE institutions_fts USING fts5(name, code, state, institution_type, tokenize='unicode61')"
    )
    cur.execute(
        "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) SELECT id, name, code, state, institution_type FROM institutions"
    )
    cur.execute("DROP TABLE IF EXISTS courses_fts")
    cur.execute(
        "CREATE VIRTUAL TABLE courses_fts USING fts5(name, aliases, faculty_name, tokenize='unicode61')"
    )
    cur.execute(
        """
        INSERT INTO courses_fts (rowid, name, aliases, faculty_name)
        SELECT c.id, c.name, c.aliases_json, COALESCE(f.name, 'General')
        FROM courses c LEFT JOIN faculties f ON f.id = c.faculty_id
        """
    )

    # Final summary log
    cur.execute(
        """
        INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, created_at)
        VALUES ('system', NULL, 'clean_and_rank', 'clean_and_rank_pipeline', ?, ?)
        """,
        (
            f"Cleaned text on {text_fixed} records, removed {zero_deleted} zero-school courses & {dups_removed} dupes, resolved {inst_fixed} institutions, ranked {ranked_count} programmes, summarized {summarized} courses.",
            now,
        ),
    )

    conn.commit()
    conn.close()
    print("\nDatabase cleanup, enrichment, and ranking completed successfully!")


if __name__ == "__main__":
    main()
