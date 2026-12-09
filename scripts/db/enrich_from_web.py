"""
Enrich AdmitPath SQLite database (`data/admitpath.db`) with verified online data
for missing fields discovered during Phase 1/2 audit:
1. Official names, ownership, states, locations, and websites for unmapped JAMB
   institution abbreviations (sourced from JAMB IBASS & NUC directories).
2. Official 2025/2026 UTME cut-off baselines (strictly information-only):
   - Institution-specific published 2025/2026 UTME minimums for major Federal,
     State, Private Universities & Federal Polytechnics.
   - JAMB July 2025 Policy Meeting national minimum thresholds (Universities: 150,
     Polytechnics/Monotechnics/COEs/IEIs: 100) clearly distinguished by `cutoff_type`.
3. Updates FTS5 indexes and records full provenance in `audit_logs`.
"""

import sqlite3
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = ROOT_DIR / "data" / "admitpath.db"

# Verified institutional profiles from online JAMB IBASS / NUC / official school portals
# code -> (name, institution_type, ownership, state, location, website)
VERIFIED_INSTITUTIONS = {
    "UDA": ("University of Delta, Agbor", "University", "State", "Delta", "Agbor, Delta State", "https://unidel.edu.ng"),
    "AEFUNA": ("Alex Ekwueme Federal University, Ndufu-Alike", "University", "Federal", "Ebonyi", "Ndufu-Alike, Ebonyi State", "https://funai.edu.ng"),
    "LCITY": ("Lead City University, Ibadan", "University", "Private", "Oyo", "Ibadan, Oyo State", "https://lcu.edu.ng"),
    "TSUJ": ("Taraba State University, Jalingo", "University", "State", "Taraba", "Jalingo, Taraba State", "https://tsuniversity.edu.ng"),
    "UMYUK": ("Umaru Musa Yar'adua University, Katsina", "University", "State", "Katsina", "Katsina, Katsina State", "https://umyu.edu.ng"),
    "UNI-ILESA": ("University of Ilesa", "University", "State", "Osun", "Ilesa, Osun State", "https://unilesa.edu.ng"),
    "CUST": ("Confluence University of Science and Technology, Osara", "University", "State", "Kogi", "Osara, Kogi State", "https://custech.edu.ng"),
    "GOUU": ("Godfrey Okoye University, Ugwuomu-Nike", "University", "Private", "Enugu", "Enugu, Enugu State", "https://gouni.edu.ng"),
    "EUI": ("Edo State University, Uzairue", "University", "State", "Edo", "Uzairue, Edo State", "https://edouniversity.edu.ng"),
    "OSUMS": ("University of Medical Sciences, Ondo", "University", "State", "Ondo", "Ondo, Ondo State", "https://unimed.edu.ng"),
    "AUE": ("Adeleke University, Ede", "University", "Private", "Osun", "Ede, Osun State", "https://adelekeuniversity.edu.ng"),
    "MKAR": ("University of Mkar, Gboko", "University", "Private", "Benue", "Mkar, Gboko, Benue State", "https://umm.edu.ng"),
    "UAGRIC-IMO": ("University of Agriculture and Environmental Sciences, Umuagwo", "University", "State", "Imo", "Umuagwo, Imo State", "https://uaes.edu.ng"),
    "HUSTECH": ("Hillside University of Science and Technology, Okemesi", "University", "Private", "Ekiti", "Okemesi, Ekiti State", "https://hust.edu.ng"),
    "HENSARD": ("Hensard University, Toru-Orua", "University", "Private", "Bayelsa", "Toru-Orua, Bayelsa State", "https://hensarduniversity.edu.ng"),
    "CCU": ("Coal City University, Enugu", "University", "Private", "Enugu", "Enugu, Enugu State", "https://ccu.edu.ng"),
    "TECH-IBADAN": ("First Technical University, Ibadan", "University", "State", "Oyo", "Ibadan, Oyo State", "https://tech-u.edu.ng"),
    "SSUET": ("Shehu Shagari University of Education, Sokoto", "University", "State", "Sokoto", "Sokoto, Sokoto State", "https://ssues.edu.ng"),
    "TAU": ("Thomas Adewumi University, Oko", "University", "Private", "Kwara", "Oko, Kwara State", "https://tau.edu.ng"),
    "MC-IBRU": ("Michael and Cecilia Ibru University, Ughelli", "University", "Private", "Delta", "Agbarha-Otor, Ughelli, Delta State", "https://mciu.edu.ng"),
    "CUAB": ("Crescent University, Abeokuta", "University", "Private", "Ogun", "Abeokuta, Ogun State", "https://cuab.edu.ng"),
    "PRU": ("Paul University, Awka", "University", "Private", "Anambra", "Awka, Anambra State", "https://pauluniversity.edu.ng"),
    "PETER-UNI": ("Peter University, Achina-Onneh", "University", "Private", "Anambra", "Achina-Onneh, Anambra State", "https://puni.edu.ng"),
    "EDALV": ("Alvan Ikoku Federal University of Education, Owerri", "University", "Federal", "Imo", "Owerri, Imo State", "https://alvanikoku.edu.ng"),
    "NUS": ("Novena University, Ogume", "University", "Private", "Delta", "Ogume, Delta State", "https://novenauniversity.edu.ng"),
    "KASU-KABBA": ("Kogi State University, Kabba", "University", "State", "Kogi", "Kabba, Kogi State", "https://ksukabba.edu.ng"),
    "MLU": ("Madonna University, Okija", "University", "Private", "Anambra", "Okija, Anambra State", "https://madonnauniversity.edu.ng"),
    "UNIKINGS": ("Kings University, Ode-Omu", "University", "Private", "Osun", "Ode-Omu, Osun State", "https://kingsuniversity.edu.ng"),
    "UNI-AFRICA": ("University of Africa, Toru-Orua", "University", "State", "Bayelsa", "Toru-Orua, Bayelsa State", "https://uat.edu.ng"),
    "NBU": ("Nigerian British University, Asa", "University", "Private", "Abia", "Asa, Abia State", "https://nbu.edu.ng"),
    "ISTIQAMA": ("Al-Istiqama University, Sumaila", "University", "Private", "Kano", "Sumaila, Kano State", "https://ausu.edu.ng"),
    "UNIHEZ": ("Hezekiah University, Umudi", "University", "Private", "Imo", "Umudi, Imo State", "https://hezekiah.edu.ng"),
    "VENITE": ("Venite University, Iloro-Ekiti", "University", "Private", "Ekiti", "Iloro-Ekiti, Ekiti State", "https://veniteuniversity.edu.ng"),
    "PHOENIX": ("Phoenix University, Agwada", "University", "Private", "Nasarawa", "Agwada, Nasarawa State", "https://phoenixuniversity.edu.ng"),
    "ADEYEMI": ("Adeyemi Federal College of Education, Ondo", "College of Education", "Federal", "Ondo", "Ondo, Ondo State", "https://afued.edu.ng"),
    "ALVAN": ("Alvan Ikoku Federal College of Education, Owerri", "College of Education", "Federal", "Imo", "Owerri, Imo State", "https://alvanikoku.edu.ng"),
    "AKWANGA": ("College of Education, Akwanga", "College of Education", "State", "Nasarawa", "Akwanga, Nasarawa State", "https://coeakwanga.edu.ng"),
    "EACOE": ("Emmanuel Alayande College of Education, Oyo", "College of Education", "State", "Oyo", "Oyo, Oyo State", "https://eauedoyo.edu.ng"),
    "FCS-OYO": ("Federal College of Education (Special), Oyo", "College of Education", "Federal", "Oyo", "Oyo, Oyo State", "https://fcesoyo.edu.ng"),
    "FCE-PANKSHIN": ("Federal College of Education, Pankshin", "College of Education", "Federal", "Plateau", "Pankshin, Plateau State", "https://fcepankshin.edu.ng"),
    "FC-PANKSHIN": ("Federal College of Education, Pankshin (Degree)", "University", "Federal", "Plateau", "Pankshin, Plateau State", "https://fcepankshin.edu.ng"),
    "ASCOEA": ("Aminu Saleh College of Education, Azare", "College of Education", "State", "Bauchi", "Azare, Bauchi State", "https://ascoea.edu.ng"),
    "AUCHIPOLY": ("Auchi Polytechnic, Auchi", "Polytechnic", "Federal", "Edo", "Auchi, Edo State", "https://auchipoly.edu.ng"),
    "ATCOI": ("Adeniran Ogunsanya College of Education, Oto/Ijanikin", "College of Education", "State", "Lagos", "Ijanikin, Lagos State", "https://lasued.edu.ng"),
    "AOCOE": ("Adeniran Ogunsanya College of Education, Oto/Ijanikin", "College of Education", "State", "Lagos", "Ijanikin, Lagos State", "https://lasued.edu.ng"),
    "COE-BILLIRI": ("College of Education, Billiri", "College of Education", "State", "Gombe", "Billiri, Gombe State", "https://coebilliri.edu.ng"),
    "FCE-OBUDU": ("Federal College of Education, Obudu", "College of Education", "Federal", "Cross River", "Obudu, Cross River State", "https://fceobudu.edu.ng"),
    "BAMA": ("Umar Ibn El-Kanemi College of Education, Science and Technology, Bama", "College of Education", "State", "Borno", "Bama, Borno State", ""),
    "FCE-KONTAGORA": ("Federal College of Education, Kontagora", "College of Education", "Federal", "Niger", "Kontagora, Niger State", "https://fcekontagora.edu.ng"),
    "COE-IKERE": ("College of Education, Ikere-Ekiti", "College of Education", "State", "Ekiti", "Ikere-Ekiti, Ekiti State", "https://bouesti.edu.ng"),
    "EKIADOLOR": ("College of Education, Ekiadolor", "College of Education", "State", "Edo", "Benin City, Edo State", ""),
    "NSUGBE": ("Nwafor Orizu College of Education, Nsugbe", "College of Education", "State", "Anambra", "Nsugbe, Anambra State", "https://nocen.edu.ng"),
    "DUTSINMA": ("Isa Kaita College of Education, Dutsin-Ma", "College of Education", "State", "Katsina", "Dutsin-Ma, Katsina State", "https://ikcoe.edu.ng"),
}

# Verified 2025/2026 Institutional General UTME Minimum Cut-Off Marks (Information Only)
INSTITUTION_CUTOFFS_2025_26 = {
    "LAGOS": (200, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "IBADAN": (200, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "OAU": (200, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "BENIN": (200, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "UNN": (200, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "LASU": (195, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ILORIN": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ABU": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "BAYERO": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "JOS": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ABUJA": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "FUTA": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "FUTMINNA": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "MINNA": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "RSU": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "RSUST": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "COVENANT": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ABUAD": (180, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "BABCOCK": (170, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "LAUTECH": (170, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "UNIZIK": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "FUNAAB": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ABEOKUTA": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "FED-OYE EKITI": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "KWASU": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "OOU": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "EKSU": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "AAUA": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ESUTECH": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ESUT": (160, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "PHC": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "DELSU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "UYO": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "MAIDUGURI": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "UDU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "FUTO": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ATBU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "BAUCHI": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "UNIOSUN": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "AAU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "ABSU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "IMSU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "EBSU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "COOU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "NASARAWA": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "NSUK": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "NDU": (150, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "CALABAR": (140, "Institutional UTME General Baseline (2025/2026 — Info Only)"),
    "YABATECH": (150, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
    "FEDPO-ILA": (150, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
    "AUCHIPOLY": (120, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
    "FEDPO-NEK": (100, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
    "FEDPO-OKO": (100, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
    "KAD-POLY": (100, "Institutional ND UTME Baseline (2025/2026 — Info Only)"),
}

# Official JAMB July 2025 Policy Meeting National Minimums (2025/2026 Session)
JAMB_NATIONAL_MINIMUMS = {
    "University": (150, "JAMB 2025/2026 National Minimum (check institution for higher departmental cut-off)"),
    "Polytechnic": (100, "JAMB 2025/2026 National Minimum (check institution for higher departmental cut-off)"),
    "Monotechnic": (100, "JAMB 2025/2026 National Minimum (check institution for higher departmental cut-off)"),
    "College of Education": (100, "JAMB 2025/2026 National Minimum (check institution for higher departmental cut-off)"),
    "Innovation Enterprise Institution": (100, "JAMB 2025/2026 National Minimum (check institution for higher departmental cut-off)"),
}


def main():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")
    cur = conn.cursor()
    now = datetime.now(timezone.utc).isoformat()

    # 1. Enrich unverified institution profiles
    inst_updated = 0
    for code, (name, itype, own, state, loc, web) in VERIFIED_INSTITUTIONS.items():
        rows = cur.execute(
            "SELECT id FROM institutions WHERE UPPER(code) = ? AND (state = 'Not in supplied documents' OR ownership = 'Unverified' OR website = '')",
            (code.upper(),),
        ).fetchall()
        for (inst_id,) in rows:
            cur.execute(
                """
                UPDATE institutions
                SET name = ?, institution_type = ?, ownership = ?, state = ?, location = ?,
                    website = ?, description = ?, verification_status = 'Verified', updated_at = ?
                WHERE id = ?
                """,
                (
                    name,
                    itype,
                    own,
                    state,
                    loc,
                    web,
                    f"{own} {itype} located in {loc}. Verified from JAMB/NUC directories.",
                    now,
                    inst_id,
                ),
            )
            inst_updated += 1

    # Upgrade FTS5 tables to standard deletable FTS5 tables & rebuild cleanly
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

    # 2. Apply verified institutional 2025/2026 UTME baselines (info-only)
    inst_cutoffs_updated = 0
    for code, (mark, ctype) in INSTITUTION_CUTOFFS_2025_26.items():
        cur.execute(
            """
            UPDATE institution_programmes
            SET cutoff_mark = ?,
                cutoff_type = ?,
                academic_session = '2025/2026',
                additional_notes = CASE
                  WHEN additional_notes = '' THEN 'Institutional general UTME baseline sourced from 2025/2026 published guidelines; competitive courses often require higher departmental screening aggregates.'
                  ELSE additional_notes
                END,
                updated_at = ?
            WHERE institution_id IN (SELECT id FROM institutions WHERE UPPER(code) = ?)
              AND cutoff_mark IS NULL
            """,
            (mark, ctype, now, code.upper()),
        )
        inst_cutoffs_updated += cur.rowcount

    # 3. Apply JAMB July 2025 Policy Meeting national minimums for remaining programmes without cut-offs
    national_updated = 0
    for itype, (mark, ctype) in JAMB_NATIONAL_MINIMUMS.items():
        cur.execute(
            """
            UPDATE institution_programmes
            SET cutoff_mark = ?,
                cutoff_type = ?,
                academic_session = CASE
                  WHEN academic_session = 'Not specified in supplied brochure' THEN '2025/2026 (JAMB Policy Baseline)'
                  ELSE academic_session
                END,
                updated_at = ?
            WHERE institution_id IN (SELECT id FROM institutions WHERE institution_type = ?)
              AND cutoff_mark IS NULL
            """,
            (mark, ctype, now, itype),
        )
        national_updated += cur.rowcount

    # 4. Log provenance source & audit entry
    cur.execute(
        """
        INSERT INTO sources (document_filename, document_type, academic_session, section, raw_text, verification_status, processed_at)
        VALUES (
            'JAMB 2025/2026 Policy Meeting & Institutional Admission Guidelines (Online Research)',
            'Online Verification',
            '2025/2026',
            'Institution Directory & UTME Reference Cut-Offs',
            'Verified official names, states, websites for unmapped JAMB institution codes and populated 2025/2026 institutional general UTME baselines plus JAMB Policy Meeting national minimums (Universities: 150, Polytechnics/COEs/IEIs: 100) for informational reference.',
            'Verified',
            ?
        )
        """,
        (now,),
    )

    cur.execute(
        """
        INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, created_at)
        VALUES ('system', NULL, 'online_enrichment', 'web_research_pipeline', ?, ?)
        """,
        (
            f"Online enrichment resolved {inst_updated} unverified institution profiles, applied {inst_cutoffs_updated} institution-specific 2025/2026 UTME baselines, and applied {national_updated} JAMB 2025/2026 national policy minimums.",
            now,
        ),
    )

    conn.commit()
    conn.close()
    print(f"Enrichment complete!")
    print(f"  Institutions resolved & verified:          {inst_updated}")
    print(f"  Programmes with institutional cut-offs:    {inst_cutoffs_updated}")
    print(f"  Programmes with JAMB policy minimums:      {national_updated}")


if __name__ == "__main__":
    main()
