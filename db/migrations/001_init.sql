-- AdmitPath Relational Database Schema (SQLite + FTS5)
-- Version: 001_init
-- Design: Preserves institution-specific requirements, full source provenance,
-- course & subject aliases, verification workflow, and audit logs.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS institutions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    institution_type TEXT NOT NULL,
    ownership TEXT NOT NULL DEFAULT 'Unverified',
    state TEXT NOT NULL DEFAULT 'Not in supplied documents',
    location TEXT NOT NULL DEFAULT 'Not in supplied documents',
    website TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'Extracted',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS faculties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'General',
    aliases_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    faculty_id INTEGER REFERENCES faculties(id) ON DELETE SET NULL,
    qualification TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    aliases_json TEXT NOT NULL DEFAULT '[]',
    duration_years TEXT NOT NULL DEFAULT '',
    competitiveness_level TEXT NOT NULL DEFAULT '',
    career_opportunities TEXT NOT NULL DEFAULT '',
    overview_summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_filename TEXT NOT NULL,
    document_type TEXT NOT NULL,
    academic_session TEXT NOT NULL DEFAULT 'Not specified in supplied brochure',
    page_number INTEGER,
    page_end INTEGER,
    section TEXT NOT NULL DEFAULT '',
    raw_text TEXT NOT NULL DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'Extracted',
    processed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS institution_programmes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    published_title TEXT NOT NULL,
    programme_type TEXT NOT NULL DEFAULT 'Full-time',
    faculty_name TEXT NOT NULL DEFAULT '',
    qualification TEXT NOT NULL DEFAULT '',
    academic_session TEXT NOT NULL DEFAULT 'Not specified in supplied brochure',
    direct_entry_text TEXT NOT NULL DEFAULT 'Not in supplied documents',
    olevel_summary_text TEXT NOT NULL DEFAULT 'Not in supplied documents',
    olevel_min_credits INTEGER,
    olevel_max_sittings INTEGER,
    accepted_exams_json TEXT NOT NULL DEFAULT '["WAEC","NECO"]',
    utme_subjects_text TEXT NOT NULL DEFAULT 'Not in supplied documents',
    special_considerations_text TEXT NOT NULL DEFAULT '',
    cutoff_mark INTEGER,
    cutoff_type TEXT,
    additional_notes TEXT NOT NULL DEFAULT '',
    has_institution_override INTEGER NOT NULL DEFAULT 0,
    course_rank INTEGER,
    competitiveness_tier TEXT NOT NULL DEFAULT '',
    ranking_note TEXT NOT NULL DEFAULT '',
    source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'Extracted',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(institution_id, course_id, qualification)
);

CREATE TABLE IF NOT EXISTS utme_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_programme_id INTEGER NOT NULL REFERENCES institution_programmes(id) ON DELETE CASCADE,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name TEXT NOT NULL,
    requirement_type TEXT NOT NULL DEFAULT 'compulsory',
    group_label TEXT,
    group_pick_count INTEGER,
    notes TEXT,
    source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS olevel_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_programme_id INTEGER NOT NULL REFERENCES institution_programmes(id) ON DELETE CASCADE,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name TEXT NOT NULL,
    min_grade TEXT NOT NULL DEFAULT 'C6',
    requirement_type TEXT NOT NULL DEFAULT 'compulsory',
    group_label TEXT,
    group_pick_count INTEGER,
    notes TEXT,
    source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'student',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL,
    item_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, item_type, item_id)
);

CREATE TABLE IF NOT EXISTS student_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    exam_type TEXT NOT NULL DEFAULT 'WAEC',
    exam_year INTEGER,
    subjects_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    action TEXT NOT NULL,
    changed_by TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    previous_json TEXT,
    new_json TEXT,
    created_at TEXT NOT NULL
);

-- Indexes for fast querying, filtering, and matching
CREATE INDEX IF NOT EXISTS idx_institutions_type ON institutions(institution_type);
CREATE INDEX IF NOT EXISTS idx_institutions_ownership ON institutions(ownership);
CREATE INDEX IF NOT EXISTS idx_institutions_state ON institutions(state);
CREATE INDEX IF NOT EXISTS idx_institutions_code ON institutions(code);

CREATE INDEX IF NOT EXISTS idx_courses_faculty ON courses(faculty_id);
CREATE INDEX IF NOT EXISTS idx_courses_name ON courses(name);

CREATE INDEX IF NOT EXISTS idx_prog_course ON institution_programmes(course_id);
CREATE INDEX IF NOT EXISTS idx_prog_inst ON institution_programmes(institution_id);
CREATE INDEX IF NOT EXISTS idx_prog_verif ON institution_programmes(verification_status);
CREATE INDEX IF NOT EXISTS idx_prog_override ON institution_programmes(has_institution_override);
CREATE INDEX IF NOT EXISTS idx_prog_course_rank ON institution_programmes(course_id, course_rank);

CREATE INDEX IF NOT EXISTS idx_utme_prog ON utme_requirements(institution_programme_id);
CREATE INDEX IF NOT EXISTS idx_utme_subj ON utme_requirements(subject_name);

CREATE INDEX IF NOT EXISTS idx_olevel_prog ON olevel_requirements(institution_programme_id);
CREATE INDEX IF NOT EXISTS idx_olevel_subj ON olevel_requirements(subject_name);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

-- Full-text search tables (FTS5) for instant partial & alias search
CREATE VIRTUAL TABLE IF NOT EXISTS courses_fts USING fts5(
    name,
    aliases,
    faculty_name,
    tokenize='unicode61'
);

CREATE VIRTUAL TABLE IF NOT EXISTS institutions_fts USING fts5(
    name,
    code,
    state,
    institution_type,
    tokenize='unicode61'
);
