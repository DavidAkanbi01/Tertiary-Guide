import { getDb, buildFtsQuery } from "./db";
import type {
  ProgrammeRequirementRecord,
  SubjectDictionaryItem,
} from "./matching";

export interface CourseListItem {
  id: number;
  name: string;
  slug: string;
  faculty_name: string;
  qualification: string;
  description: string;
  aliases: string[];
  institution_count: number;
}

export interface InstitutionListItem {
  id: number;
  code: string;
  name: string;
  slug: string;
  institution_type: string;
  ownership: string;
  state: string;
  location: string;
  website: string;
  verification_status: string;
  programme_count: number;
}

export interface ProgrammeDetail {
  id: number;
  institution_id: number;
  institution_name: string;
  institution_slug: string;
  institution_code: string;
  institution_type: string;
  ownership: string;
  state: string;
  location: string;
  website: string;
  course_id: number;
  course_name: string;
  course_slug: string;
  published_title: string;
  programme_type: string;
  faculty_name: string;
  qualification: string;
  academic_session: string;
  direct_entry_text: string;
  olevel_summary_text: string;
  olevel_min_credits: number | null;
  olevel_max_sittings: number | null;
  accepted_exams: string[];
  utme_subjects_text: string;
  special_considerations_text: string;
  cutoff_mark: number | null;
  cutoff_type: string | null;
  additional_notes: string;
  has_institution_override: boolean;
  verification_status: string;
  source_id: number | null;
  source_filename: string;
  source_type: string;
  source_page: number | null;
  source_page_end: number | null;
  source_section: string;
  source_raw_text: string;
  source_processed_at: string;
  utme_clauses: Array<{
    id: number;
    subject_name: string;
    requirement_type: string;
    group_label: string | null;
    group_pick_count: number | null;
    notes: string | null;
  }>;
  olevel_clauses: Array<{
    id: number;
    subject_name: string;
    min_grade: string;
    requirement_type: string;
    group_label: string | null;
    group_pick_count: number | null;
    notes: string | null;
  }>;
}

export function getPlatformSummaryStats() {
  const db = getDb();
  const totalInstitutions = (db.prepare("SELECT COUNT(*) as c FROM institutions").get() as { c: number }).c;
  const totalCourses = (db.prepare("SELECT COUNT(*) as c FROM courses").get() as { c: number }).c;
  const totalProgrammes = (db.prepare("SELECT COUNT(*) as c FROM institution_programmes").get() as { c: number }).c;
  const totalSources = (db.prepare("SELECT COUNT(*) as c FROM sources").get() as { c: number }).c;
  const withOverrides = (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE has_institution_override = 1").get() as { c: number }).c;

  const byType = db
    .prepare(
      `SELECT institution_type, ownership, COUNT(*) as count
       FROM institutions
       GROUP BY institution_type, ownership`
    )
    .all() as Array<{ institution_type: string; ownership: string; count: number }>;

  return {
    totalInstitutions,
    totalCourses,
    totalProgrammes,
    totalSources,
    withOverrides,
    byType,
  };
}

export function searchCourses(params: {
  q?: string;
  faculty?: string;
  institutionType?: string;
  page?: number;
  limit?: number;
}): { items: CourseListItem[]; total: number; faculties: string[] } {
  const db = getDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: unknown[] = [];

  if (params.q && params.q.trim()) {
    const q = params.q.trim();
    const fts = buildFtsQuery(q);
    if (fts) {
      where.push(
        "(c.id IN (SELECT rowid FROM courses_fts WHERE courses_fts MATCH ?) OR LOWER(c.name) LIKE ? OR LOWER(c.aliases_json) LIKE ?)"
      );
      bind.push(fts, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    } else {
      where.push("(LOWER(c.name) LIKE ? OR LOWER(c.aliases_json) LIKE ?)");
      bind.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    }
  }

  if (params.faculty && params.faculty !== "all") {
    where.push("f.name = ?");
    bind.push(params.faculty);
  }

  if (params.institutionType && params.institutionType !== "all") {
    where.push(
      "EXISTS (SELECT 1 FROM institution_programmes ip2 JOIN institutions i2 ON i2.id = ip2.institution_id WHERE ip2.course_id = c.id AND i2.institution_type = ?)"
    );
    bind.push(params.institutionType);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) as total
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ${whereSql}`
    )
    .get(...bind) as { total: number };

  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.aliases_json,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ${whereSql}
       ORDER BY institution_count DESC, c.name ASC
       LIMIT ? OFFSET ?`
    )
    .all(...bind, limit, offset) as Array<
    Omit<CourseListItem, "aliases"> & { aliases_json: string }
  >;

  const faculties = (
    db.prepare("SELECT name FROM faculties ORDER BY name ASC").all() as Array<{ name: string }>
  ).map((r) => r.name);

  return {
    items: rows.map((r) => ({
      ...r,
      aliases: safeJsonParse<string[]>(r.aliases_json, []),
    })),
    total: totalRow.total,
    faculties,
  };
}

export function getPopularCourses(limit = 10): CourseListItem[] {
  const db = getDb();
  const preferredSlugs = [
    "computer-science",
    "medicine-and-surgery",
    "law",
    "nursing-science",
    "accounting",
    "mechanical-engineering",
    "mass-communication",
    "economics",
    "civil-engineering",
    "biochemistry",
    "aerospace-engineering",
  ];
  const placeholders = preferredSlugs.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.aliases_json,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       WHERE c.slug IN (${placeholders})
       ORDER BY institution_count DESC
       LIMIT ?`
    )
    .all(...preferredSlugs, limit) as Array<
    Omit<CourseListItem, "aliases"> & { aliases_json: string }
  >;

  if (rows.length < limit) {
    const existingIds = new Set(rows.map((r) => r.id));
    const fallback = db
      .prepare(
        `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
                c.qualification, c.description, c.aliases_json,
                (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
         FROM courses c
         LEFT JOIN faculties f ON f.id = c.faculty_id
         ORDER BY institution_count DESC
         LIMIT ?`
      )
      .all(limit + rows.length) as Array<
      Omit<CourseListItem, "aliases"> & { aliases_json: string }
    >;
    for (const r of fallback) {
      if (!existingIds.has(r.id) && rows.length < limit) {
        rows.push(r);
      }
    }
  }

  return rows.map((r) => ({
    ...r,
    aliases: safeJsonParse<string[]>(r.aliases_json, []),
  }));
}

export function getCourseBySlug(
  slug: string,
  filters?: { state?: string; ownership?: string; institutionType?: string }
) {
  const db = getDb();
  const course = db
    .prepare(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.aliases_json
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       WHERE c.slug = ?`
    )
    .get(slug) as
    | {
        id: number;
        name: string;
        slug: string;
        faculty_name: string;
        qualification: string;
        description: string;
        aliases_json: string;
      }
    | undefined;

  if (!course) return null;

  const where = ["ip.course_id = ?"];
  const bind: unknown[] = [course.id];

  if (filters?.state && filters.state !== "all") {
    where.push("i.state = ?");
    bind.push(filters.state);
  }
  if (filters?.ownership && filters.ownership !== "all") {
    where.push("i.ownership = ?");
    bind.push(filters.ownership);
  }
  if (filters?.institutionType && filters.institutionType !== "all") {
    where.push("i.institution_type = ?");
    bind.push(filters.institutionType);
  }

  const programmes = db
    .prepare(
      `SELECT ip.id, ip.published_title, ip.programme_type, ip.qualification,
              ip.academic_session, ip.olevel_min_credits, ip.olevel_max_sittings,
              ip.olevel_summary_text, ip.utme_subjects_text, ip.cutoff_mark,
              ip.has_institution_override, ip.verification_status,
              i.id as institution_id, i.name as institution_name, i.slug as institution_slug,
              i.code as institution_code, i.institution_type, i.ownership, i.state, i.location,
              COALESCE(s.document_filename, 'Not supplied') as source_filename
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       LEFT JOIN sources s ON s.id = ip.source_id
       WHERE ${where.join(" AND ")}
       ORDER BY ip.has_institution_override DESC,
                CASE i.ownership WHEN 'Federal' THEN 1 WHEN 'State' THEN 2 WHEN 'Private' THEN 3 ELSE 4 END,
                i.name ASC`
    )
    .all(...bind) as Array<{
    id: number;
    published_title: string;
    programme_type: string;
    qualification: string;
    academic_session: string;
    olevel_min_credits: number | null;
    olevel_max_sittings: number | null;
    olevel_summary_text: string;
    utme_subjects_text: string;
    cutoff_mark: number | null;
    has_institution_override: number;
    verification_status: string;
    institution_id: number;
    institution_name: string;
    institution_slug: string;
    institution_code: string;
    institution_type: string;
    ownership: string;
    state: string;
    location: string;
    source_filename: string;
  }>;

  const availableStates = (
    db
      .prepare(
        `SELECT DISTINCT i.state
         FROM institution_programmes ip
         JOIN institutions i ON i.id = ip.institution_id
         WHERE ip.course_id = ? AND i.state != 'Not in supplied documents'
         ORDER BY i.state ASC`
      )
      .all(course.id) as Array<{ state: string }>
  ).map((r) => r.state);

  const relatedCourses = db
    .prepare(
      `SELECT c.id, c.name, c.slug,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       JOIN faculties f ON f.id = c.faculty_id
       WHERE f.name = ? AND c.id != ?
       ORDER BY institution_count DESC
       LIMIT 6`
    )
    .all(course.faculty_name, course.id) as Array<{
    id: number;
    name: string;
    slug: string;
    institution_count: number;
  }>;

  return {
    course: {
      ...course,
      aliases: safeJsonParse<string[]>(course.aliases_json, []),
    },
    programmes: programmes.map((p) => ({
      ...p,
      has_institution_override: Boolean(p.has_institution_override),
    })),
    availableStates,
    relatedCourses,
  };
}

export function getProgrammeById(id: number): ProgrammeDetail | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT ip.*,
              i.name as institution_name, i.slug as institution_slug, i.code as institution_code,
              i.institution_type, i.ownership, i.state, i.location, i.website,
              c.name as course_name, c.slug as course_slug,
              COALESCE(s.document_filename, 'Not supplied') as source_filename,
              COALESCE(s.document_type, '') as source_type,
              s.page_number as source_page,
              s.page_end as source_page_end,
              COALESCE(s.section, '') as source_section,
              COALESCE(s.raw_text, '') as source_raw_text,
              COALESCE(s.processed_at, '') as source_processed_at
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       JOIN courses c ON c.id = ip.course_id
       LEFT JOIN sources s ON s.id = ip.source_id
       WHERE ip.id = ?`
    )
    .get(id) as (Omit<ProgrammeDetail, "accepted_exams" | "has_institution_override" | "utme_clauses" | "olevel_clauses"> & {
    accepted_exams_json: string;
    has_institution_override: number;
  }) | undefined;

  if (!row) return null;

  const utmeClauses = db
    .prepare(
      `SELECT id, subject_name, requirement_type, group_label, group_pick_count, notes
       FROM utme_requirements
       WHERE institution_programme_id = ?
       ORDER BY CASE requirement_type WHEN 'compulsory' THEN 0 ELSE 1 END, id ASC`
    )
    .all(id) as ProgrammeDetail["utme_clauses"];

  const olevelClauses = db
    .prepare(
      `SELECT id, subject_name, min_grade, requirement_type, group_label, group_pick_count, notes
       FROM olevel_requirements
       WHERE institution_programme_id = ?
       ORDER BY CASE requirement_type WHEN 'compulsory' THEN 0 ELSE 1 END, id ASC`
    )
    .all(id) as ProgrammeDetail["olevel_clauses"];

  return {
    ...row,
    accepted_exams: safeJsonParse<string[]>(row.accepted_exams_json, ["WAEC", "NECO"]),
    has_institution_override: Boolean(row.has_institution_override),
    utme_clauses: utmeClauses,
    olevel_clauses: olevelClauses,
  };
}

export function getProgrammesByIds(ids: number[]): ProgrammeDetail[] {
  return ids
    .slice(0, 6)
    .map((id) => getProgrammeById(id))
    .filter((p): p is ProgrammeDetail => p !== null);
}

export function searchInstitutions(params: {
  q?: string;
  state?: string;
  institutionType?: string;
  ownership?: string;
  page?: number;
  limit?: number;
}): {
  items: InstitutionListItem[];
  total: number;
  states: string[];
  types: string[];
} {
  const db = getDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: unknown[] = [];

  if (params.q && params.q.trim()) {
    const q = params.q.trim();
    const fts = buildFtsQuery(q);
    if (fts) {
      where.push(
        "(i.id IN (SELECT rowid FROM institutions_fts WHERE institutions_fts MATCH ?) OR LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ?)"
      );
      bind.push(fts, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    } else {
      where.push("(LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ?)");
      bind.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    }
  }
  if (params.state && params.state !== "all") {
    where.push("i.state = ?");
    bind.push(params.state);
  }
  if (params.institutionType && params.institutionType !== "all") {
    where.push("i.institution_type = ?");
    bind.push(params.institutionType);
  }
  if (params.ownership && params.ownership !== "all") {
    where.push("i.ownership = ?");
    bind.push(params.ownership);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = db
    .prepare(`SELECT COUNT(*) as total FROM institutions i ${whereSql}`)
    .get(...bind) as { total: number };

  const items = db
    .prepare(
      `SELECT i.id, i.code, i.name, i.slug, i.institution_type, i.ownership,
              i.state, i.location, i.website, i.verification_status,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.institution_id = i.id) as programme_count
       FROM institutions i
       ${whereSql}
       ORDER BY CASE WHEN i.state = 'Not in supplied documents' THEN 1 ELSE 0 END,
                programme_count DESC, i.name ASC
       LIMIT ? OFFSET ?`
    )
    .all(...bind, limit, offset) as InstitutionListItem[];

  const states = (
    db
      .prepare(
        "SELECT DISTINCT state FROM institutions WHERE state != 'Not in supplied documents' ORDER BY state ASC"
      )
      .all() as Array<{ state: string }>
  ).map((r) => r.state);

  const types = (
    db
      .prepare("SELECT DISTINCT institution_type FROM institutions ORDER BY institution_type ASC")
      .all() as Array<{ institution_type: string }>
  ).map((r) => r.institution_type);

  return { items, total: totalRow.total, states, types };
}

export function getInstitutionBySlug(slug: string) {
  const db = getDb();
  const institution = db
    .prepare("SELECT * FROM institutions WHERE slug = ?")
    .get(slug) as
    | {
        id: number;
        code: string;
        name: string;
        slug: string;
        institution_type: string;
        ownership: string;
        state: string;
        location: string;
        website: string;
        description: string;
        verification_status: string;
      }
    | undefined;

  if (!institution) return null;

  const programmes = db
    .prepare(
      `SELECT ip.id, ip.published_title, ip.faculty_name, ip.qualification,
              ip.academic_session, ip.utme_subjects_text, ip.olevel_summary_text,
              ip.olevel_min_credits, ip.cutoff_mark, ip.has_institution_override,
              ip.verification_status,
              c.name as course_name, c.slug as course_slug,
              COALESCE(s.document_filename, 'Not supplied') as source_filename
       FROM institution_programmes ip
       JOIN courses c ON c.id = ip.course_id
       LEFT JOIN sources s ON s.id = ip.source_id
       WHERE ip.institution_id = ?
       ORDER BY ip.faculty_name ASC, c.name ASC`
    )
    .all(institution.id) as Array<{
    id: number;
    published_title: string;
    faculty_name: string;
    qualification: string;
    academic_session: string;
    utme_subjects_text: string;
    olevel_summary_text: string;
    olevel_min_credits: number | null;
    cutoff_mark: number | null;
    has_institution_override: number;
    verification_status: string;
    course_name: string;
    course_slug: string;
    source_filename: string;
  }>;

  return {
    institution,
    programmes: programmes.map((p) => ({
      ...p,
      has_institution_override: Boolean(p.has_institution_override),
    })),
  };
}

export function getAllSubjects(): Array<{
  id: number;
  name: string;
  slug: string;
  category: string;
  aliases: string[];
}> {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, name, slug, category, aliases_json FROM subjects ORDER BY category ASC, name ASC")
    .all() as Array<{
    id: number;
    name: string;
    slug: string;
    category: string;
    aliases_json: string;
  }>;
  return rows.map((r) => ({
    ...r,
    aliases: safeJsonParse<string[]>(r.aliases_json, []),
  }));
}

/**
 * Load programmes and structured O'Level clauses for the matching engine.
 * Optional filters keep queries ultra-fast and focused when the student filters
 * by institution type or faculty.
 */
export function loadProgrammesForMatching(filters?: {
  institutionType?: string;
  faculty?: string;
}): {
  programmes: ProgrammeRequirementRecord[];
  subjects: SubjectDictionaryItem[];
} {
  const db = getDb();

  const where = ["ip.verification_status != 'Rejected'", "ip.verification_status != 'Outdated'"];
  const bind: unknown[] = [];

  if (filters?.institutionType && filters.institutionType !== "all") {
    where.push("i.institution_type = ?");
    bind.push(filters.institutionType);
  }
  if (filters?.faculty && filters.faculty !== "all") {
    where.push("ip.faculty_name = ?");
    bind.push(filters.faculty);
  }

  const progRows = db
    .prepare(
      `SELECT ip.id as programmeId,
              ip.course_id as courseId,
              c.name as courseName,
              c.slug as courseSlug,
              ip.faculty_name as facultyName,
              ip.qualification,
              ip.institution_id as institutionId,
              i.name as institutionName,
              i.slug as institutionSlug,
              i.code as institutionCode,
              i.institution_type as institutionType,
              i.ownership,
              i.state,
              ip.olevel_summary_text as olevelSummaryText,
              ip.olevel_min_credits as olevelMinCredits,
              ip.olevel_max_sittings as olevelMaxSittings,
              ip.accepted_exams_json,
              ip.utme_subjects_text as utmeSubjectsText,
              ip.special_considerations_text as specialConsiderationsText,
              ip.has_institution_override,
              ip.verification_status as verificationStatus,
              ip.academic_session as academicSession,
              COALESCE(s.document_filename, 'Not supplied') as sourceDocument
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       JOIN courses c ON c.id = ip.course_id
       LEFT JOIN sources s ON s.id = ip.source_id
       WHERE ${where.join(" AND ")}`
    )
    .all(...bind) as Array<
    Omit<ProgrammeRequirementRecord, "acceptedExams" | "hasInstitutionOverride" | "olevelClauses"> & {
      accepted_exams_json: string;
      has_institution_override: number;
    }
  >;

  const clauseRows = db
    .prepare(
      `SELECT institution_programme_id, subject_name, min_grade, requirement_type, group_label, group_pick_count
       FROM olevel_requirements`
    )
    .all() as Array<{
    institution_programme_id: number;
    subject_name: string;
    min_grade: string;
    requirement_type: "compulsory" | "choice_group";
    group_label: string | null;
    group_pick_count: number | null;
  }>;

  const clausesByProg = new Map<number, ProgrammeRequirementRecord["olevelClauses"]>();
  for (const cr of clauseRows) {
    if (!clausesByProg.has(cr.institution_programme_id)) {
      clausesByProg.set(cr.institution_programme_id, []);
    }
    clausesByProg.get(cr.institution_programme_id)!.push({
      subjectName: cr.subject_name,
      minGrade: cr.min_grade,
      requirementType: cr.requirement_type,
      groupLabel: cr.group_label,
      groupPickCount: cr.group_pick_count,
    });
  }

  const programmes: ProgrammeRequirementRecord[] = progRows.map((p) => ({
    ...p,
    acceptedExams: safeJsonParse<string[]>(p.accepted_exams_json, ["WAEC", "NECO"]),
    hasInstitutionOverride: Boolean(p.has_institution_override),
    olevelClauses: clausesByProg.get(p.programmeId) ?? [],
  }));

  const subjects = getAllSubjects().map((s) => ({
    name: s.name,
    aliases: s.aliases,
  }));

  return { programmes, subjects };
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
