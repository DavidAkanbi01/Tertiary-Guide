import { getDb, buildFtsQuery, type SqlParam } from "./db";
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
  duration_years: string;
  competitiveness_level: string;
  career_opportunities: string;
  overview_summary: string;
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
  course_rank: number | null;
  competitiveness_tier: string;
  ranking_note: string;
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

export async function getPlatformSummaryStats() {
  const db = await getDb();
  const [instRow, courseRow, progRow, srcRow, ovRow, byType] = await Promise.all([
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM institutions"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM courses"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM institution_programmes"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM sources"),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE has_institution_override = 1"
    ),
    db.queryAll<{ institution_type: string; ownership: string; count: number }>(
      `SELECT institution_type, ownership, COUNT(*) as count
       FROM institutions
       GROUP BY institution_type, ownership`
    ),
  ]);

  return {
    totalInstitutions: Number(instRow?.c ?? 0),
    totalCourses: Number(courseRow?.c ?? 0),
    totalProgrammes: Number(progRow?.c ?? 0),
    totalSources: Number(srcRow?.c ?? 0),
    withOverrides: Number(ovRow?.c ?? 0),
    byType: byType.map((r) => ({ ...r, count: Number(r.count) })),
  };
}

export async function searchCourses(params: {
  q?: string;
  faculty?: string;
  institutionType?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: CourseListItem[]; total: number; faculties: string[] }> {
  const db = await getDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: SqlParam[] = [];

  if (params.q && params.q.trim()) {
    const q = params.q.trim();
    const fts = db.mode === "turso" ? buildFtsQuery(q) : "";
    if (fts) {
      where.push(
        "(c.id IN (SELECT rowid FROM courses_fts WHERE courses_fts MATCH ?) OR LOWER(c.name) LIKE ? OR LOWER(c.aliases_json) LIKE ?)"
      );
      bind.push(fts, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    } else {
      where.push("(LOWER(c.name) LIKE ? OR LOWER(c.aliases_json) LIKE ? OR LOWER(COALESCE(f.name,'')) LIKE ?)");
      bind.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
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

  const [totalRow, rows, facultyRows] = await Promise.all([
    db.queryOne<{ total: number }>(
      `SELECT COUNT(*) as total
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ${whereSql}`,
      bind
    ),
    db.queryAll<Omit<CourseListItem, "aliases"> & { aliases_json: string }>(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.duration_years, c.competitiveness_level,
              c.career_opportunities, c.overview_summary, c.aliases_json,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ${whereSql}
       ORDER BY institution_count DESC, c.name ASC
       LIMIT ? OFFSET ?`,
      [...bind, limit, offset]
    ),
    db.queryAll<{ name: string }>("SELECT name FROM faculties ORDER BY name ASC"),
  ]);

  return {
    items: rows.map((r) => ({
      ...r,
      id: Number(r.id),
      institution_count: Number(r.institution_count),
      aliases: safeJsonParse<string[]>(r.aliases_json, []),
    })),
    total: Number(totalRow?.total ?? 0),
    faculties: facultyRows.map((r) => r.name),
  };
}

export async function getPopularCourses(limit = 10): Promise<CourseListItem[]> {
  const db = await getDb();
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
  const rows = await db.queryAll<Omit<CourseListItem, "aliases"> & { aliases_json: string }>(
    `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
            c.qualification, c.description, c.duration_years, c.competitiveness_level,
            c.career_opportunities, c.overview_summary, c.aliases_json,
            (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
     FROM courses c
     LEFT JOIN faculties f ON f.id = c.faculty_id
     WHERE c.slug IN (${placeholders})
     ORDER BY institution_count DESC
     LIMIT ?`,
    [...preferredSlugs, limit]
  );

  if (rows.length < limit) {
    const existingIds = new Set(rows.map((r) => Number(r.id)));
    const fallback = await db.queryAll<Omit<CourseListItem, "aliases"> & { aliases_json: string }>(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.duration_years, c.competitiveness_level,
              c.career_opportunities, c.overview_summary, c.aliases_json,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ORDER BY institution_count DESC
       LIMIT ?`,
      [limit + rows.length]
    );
    for (const r of fallback) {
      if (!existingIds.has(Number(r.id)) && rows.length < limit) {
        rows.push(r);
      }
    }
  }

  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    institution_count: Number(r.institution_count),
    aliases: safeJsonParse<string[]>(r.aliases_json, []),
  }));
}

export async function getCourseBySlug(
  slug: string,
  filters?: { state?: string; ownership?: string; institutionType?: string }
) {
  const db = await getDb();
  const course = await db.queryOne<{
    id: number;
    name: string;
    slug: string;
    faculty_name: string;
    qualification: string;
    description: string;
    duration_years: string;
    competitiveness_level: string;
    career_opportunities: string;
    overview_summary: string;
    aliases_json: string;
  }>(
    `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
            c.qualification, c.description, c.duration_years, c.competitiveness_level,
            c.career_opportunities, c.overview_summary, c.aliases_json
     FROM courses c
     LEFT JOIN faculties f ON f.id = c.faculty_id
     WHERE c.slug = ?`,
    [slug]
  );

  if (!course) return null;

  const where = ["ip.course_id = ?"];
  const bind: SqlParam[] = [Number(course.id)];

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

  const [programmes, stateRows, relatedCourses] = await Promise.all([
    db.queryAll<{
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
      course_rank: number | null;
      competitiveness_tier: string;
      ranking_note: string;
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
    }>(
      `SELECT ip.id, ip.published_title, ip.programme_type, ip.qualification,
              ip.academic_session, ip.olevel_min_credits, ip.olevel_max_sittings,
              ip.olevel_summary_text, ip.utme_subjects_text, ip.cutoff_mark,
              ip.has_institution_override, ip.course_rank, ip.competitiveness_tier,
              ip.ranking_note, ip.verification_status,
              i.id as institution_id, i.name as institution_name, i.slug as institution_slug,
              i.code as institution_code, i.institution_type, i.ownership, i.state, i.location,
              COALESCE(s.document_filename, 'Not supplied') as source_filename
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       LEFT JOIN sources s ON s.id = ip.source_id
       WHERE ${where.join(" AND ")}
       ORDER BY CASE WHEN ip.course_rank IS NOT NULL THEN 0 ELSE 1 END,
                ip.course_rank ASC,
                ip.has_institution_override DESC,
                CASE i.ownership WHEN 'Federal' THEN 1 WHEN 'State' THEN 2 WHEN 'Private' THEN 3 ELSE 4 END,
                i.name ASC`,
      bind
    ),
    db.queryAll<{ state: string }>(
      `SELECT DISTINCT i.state
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       WHERE ip.course_id = ? AND i.state != 'Not in supplied documents'
       ORDER BY i.state ASC`,
      [Number(course.id)]
    ),
    db.queryAll<{ id: number; name: string; slug: string; institution_count: number }>(
      `SELECT c.id, c.name, c.slug,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       JOIN faculties f ON f.id = c.faculty_id
       WHERE f.name = ? AND c.id != ?
       ORDER BY institution_count DESC
       LIMIT 6`,
      [course.faculty_name, Number(course.id)]
    ),
  ]);

  return {
    course: {
      ...course,
      id: Number(course.id),
      aliases: safeJsonParse<string[]>(course.aliases_json, []),
    },
    programmes: programmes.map((p) => ({
      ...p,
      id: Number(p.id),
      institution_id: Number(p.institution_id),
      olevel_min_credits: p.olevel_min_credits != null ? Number(p.olevel_min_credits) : null,
      olevel_max_sittings: p.olevel_max_sittings != null ? Number(p.olevel_max_sittings) : null,
      cutoff_mark: p.cutoff_mark != null ? Number(p.cutoff_mark) : null,
      course_rank: p.course_rank != null ? Number(p.course_rank) : null,
      competitiveness_tier: p.competitiveness_tier || "",
      ranking_note: p.ranking_note || "",
      has_institution_override: Boolean(p.has_institution_override),
    })),
    availableStates: stateRows.map((r) => r.state),
    relatedCourses: relatedCourses.map((rc) => ({
      ...rc,
      id: Number(rc.id),
      institution_count: Number(rc.institution_count),
    })),
  };
}

export async function getProgrammeById(id: number): Promise<ProgrammeDetail | null> {
  const db = await getDb();
  const row = await db.queryOne<
    Omit<
      ProgrammeDetail,
      "accepted_exams" | "has_institution_override" | "utme_clauses" | "olevel_clauses"
    > & {
      accepted_exams_json: string;
      has_institution_override: number;
    }
  >(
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
     WHERE ip.id = ?`,
    [id]
  );

  if (!row) return null;

  const [utmeClauses, olevelClauses] = await Promise.all([
    db.queryAll<ProgrammeDetail["utme_clauses"][number]>(
      `SELECT id, subject_name, requirement_type, group_label, group_pick_count, notes
       FROM utme_requirements
       WHERE institution_programme_id = ?
       ORDER BY CASE requirement_type WHEN 'compulsory' THEN 0 ELSE 1 END, id ASC`,
      [id]
    ),
    db.queryAll<ProgrammeDetail["olevel_clauses"][number]>(
      `SELECT id, subject_name, min_grade, requirement_type, group_label, group_pick_count, notes
       FROM olevel_requirements
       WHERE institution_programme_id = ?
       ORDER BY CASE requirement_type WHEN 'compulsory' THEN 0 ELSE 1 END, id ASC`,
      [id]
    ),
  ]);

  return {
    ...row,
    id: Number(row.id),
    institution_id: Number(row.institution_id),
    course_id: Number(row.course_id),
    olevel_min_credits: row.olevel_min_credits != null ? Number(row.olevel_min_credits) : null,
    olevel_max_sittings: row.olevel_max_sittings != null ? Number(row.olevel_max_sittings) : null,
    cutoff_mark: row.cutoff_mark != null ? Number(row.cutoff_mark) : null,
    course_rank: row.course_rank != null ? Number(row.course_rank) : null,
    competitiveness_tier: row.competitiveness_tier || "",
    ranking_note: row.ranking_note || "",
    source_id: row.source_id != null ? Number(row.source_id) : null,
    source_page: row.source_page != null ? Number(row.source_page) : null,
    source_page_end: row.source_page_end != null ? Number(row.source_page_end) : null,
    accepted_exams: safeJsonParse<string[]>(row.accepted_exams_json, ["WAEC", "NECO"]),
    has_institution_override: Boolean(row.has_institution_override),
    utme_clauses: utmeClauses.map((u) => ({ ...u, id: Number(u.id) })),
    olevel_clauses: olevelClauses.map((o) => ({ ...o, id: Number(o.id) })),
  };
}

export async function getProgrammesByIds(ids: number[]): Promise<ProgrammeDetail[]> {
  const results = await Promise.all(ids.slice(0, 6).map((id) => getProgrammeById(id)));
  return results.filter((p): p is ProgrammeDetail => p !== null);
}

export interface CompareOptionItem {
  id: number;
  institution_name: string;
  institution_code: string;
  state: string;
  ownership: string;
  institution_type: string;
  course_name: string;
  course_slug: string;
  course_rank: number | null;
  competitiveness_tier: string;
}

export async function getCompareOptions(params: {
  courseSlug?: string;
  q?: string;
  excludeIds?: number[];
  limit?: number;
}): Promise<CompareOptionItem[]> {
  const db = await getDb();
  const limit = Math.min(60, Math.max(1, params.limit || 40));
  const where: string[] = [];
  const bind: SqlParam[] = [];

  if (params.courseSlug && params.courseSlug.trim()) {
    where.push("c.slug = ?");
    bind.push(params.courseSlug.trim());
  }

  if (params.q && params.q.trim()) {
    const like = `%${params.q.trim().toLowerCase()}%`;
    where.push(
      "(LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ? OR LOWER(i.state) LIKE ? OR LOWER(c.name) LIKE ?)"
    );
    bind.push(like, like, like, like);
  }

  if (params.excludeIds && params.excludeIds.length > 0) {
    const ph = params.excludeIds.map(() => "?").join(",");
    where.push(`ip.id NOT IN (${ph})`);
    bind.push(...params.excludeIds);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const rows = await db.queryAll<CompareOptionItem>(
    `SELECT ip.id,
            i.name as institution_name,
            i.code as institution_code,
            i.state,
            i.ownership,
            i.institution_type,
            c.name as course_name,
            c.slug as course_slug,
            ip.course_rank,
            ip.competitiveness_tier
     FROM institution_programmes ip
     JOIN institutions i ON i.id = ip.institution_id
     JOIN courses c ON c.id = ip.course_id
     ${whereSql}
     ORDER BY CASE WHEN ip.course_rank IS NOT NULL THEN 0 ELSE 1 END,
              ip.course_rank ASC,
              CASE i.ownership WHEN 'Federal' THEN 1 WHEN 'State' THEN 2 WHEN 'Private' THEN 3 ELSE 4 END,
              i.name ASC
     LIMIT ?`,
    [...bind, limit]
  );

  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    course_rank: r.course_rank != null ? Number(r.course_rank) : null,
  }));
}

export async function searchInstitutions(params: {
  q?: string;
  state?: string;
  institutionType?: string;
  ownership?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: InstitutionListItem[];
  total: number;
  states: string[];
  types: string[];
}> {
  const db = await getDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: SqlParam[] = [];

  if (params.q && params.q.trim()) {
    const q = params.q.trim();
    const fts = db.mode === "turso" ? buildFtsQuery(q) : "";
    if (fts) {
      where.push(
        "(i.id IN (SELECT rowid FROM institutions_fts WHERE institutions_fts MATCH ?) OR LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ?)"
      );
      bind.push(fts, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    } else {
      where.push("(LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ? OR LOWER(i.state) LIKE ?)");
      bind.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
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

  const [totalRow, items, stateRows, typeRows] = await Promise.all([
    db.queryOne<{ total: number }>(
      `SELECT COUNT(*) as total FROM institutions i ${whereSql}`,
      bind
    ),
    db.queryAll<InstitutionListItem>(
      `SELECT i.id, i.code, i.name, i.slug, i.institution_type, i.ownership,
              i.state, i.location, i.website, i.verification_status,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.institution_id = i.id) as programme_count
       FROM institutions i
       ${whereSql}
       ORDER BY CASE WHEN i.state = 'Not in supplied documents' THEN 1 ELSE 0 END,
                programme_count DESC, i.name ASC
       LIMIT ? OFFSET ?`,
      [...bind, limit, offset]
    ),
    db.queryAll<{ state: string }>(
      "SELECT DISTINCT state FROM institutions WHERE state != 'Not in supplied documents' ORDER BY state ASC"
    ),
    db.queryAll<{ institution_type: string }>(
      "SELECT DISTINCT institution_type FROM institutions ORDER BY institution_type ASC"
    ),
  ]);

  return {
    items: items.map((i) => ({
      ...i,
      id: Number(i.id),
      programme_count: Number(i.programme_count),
    })),
    total: Number(totalRow?.total ?? 0),
    states: stateRows.map((r) => r.state),
    types: typeRows.map((r) => r.institution_type),
  };
}

export async function getInstitutionBySlug(slug: string) {
  const db = await getDb();
  const institution = await db.queryOne<{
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
  }>("SELECT * FROM institutions WHERE slug = ?", [slug]);

  if (!institution) return null;

  const programmes = await db.queryAll<{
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
    course_rank: number | null;
    competitiveness_tier: string;
    ranking_note: string;
    verification_status: string;
    course_name: string;
    course_slug: string;
    source_filename: string;
  }>(
    `SELECT ip.id, ip.published_title, ip.faculty_name, ip.qualification,
            ip.academic_session, ip.utme_subjects_text, ip.olevel_summary_text,
            ip.olevel_min_credits, ip.cutoff_mark, ip.has_institution_override,
            ip.course_rank, ip.competitiveness_tier, ip.ranking_note,
            ip.verification_status,
            c.name as course_name, c.slug as course_slug,
            COALESCE(s.document_filename, 'Not supplied') as source_filename
     FROM institution_programmes ip
     JOIN courses c ON c.id = ip.course_id
     LEFT JOIN sources s ON s.id = ip.source_id
     WHERE ip.institution_id = ?
     ORDER BY ip.faculty_name ASC, c.name ASC`,
    [Number(institution.id)]
  );

  return {
    institution: { ...institution, id: Number(institution.id) },
    programmes: programmes.map((p) => ({
      ...p,
      id: Number(p.id),
      olevel_min_credits: p.olevel_min_credits != null ? Number(p.olevel_min_credits) : null,
      cutoff_mark: p.cutoff_mark != null ? Number(p.cutoff_mark) : null,
      course_rank: p.course_rank != null ? Number(p.course_rank) : null,
      competitiveness_tier: p.competitiveness_tier || "",
      ranking_note: p.ranking_note || "",
      has_institution_override: Boolean(p.has_institution_override),
    })),
  };
}

export async function getAllSubjects(): Promise<
  Array<{
    id: number;
    name: string;
    slug: string;
    category: string;
    aliases: string[];
  }>
> {
  const db = await getDb();
  const rows = await db.queryAll<{
    id: number;
    name: string;
    slug: string;
    category: string;
    aliases_json: string;
  }>("SELECT id, name, slug, category, aliases_json FROM subjects ORDER BY category ASC, name ASC");
  return rows.map((r) => ({
    ...r,
    id: Number(r.id),
    aliases: safeJsonParse<string[]>(r.aliases_json, []),
  }));
}

export async function loadProgrammesForMatching(filters?: {
  institutionType?: string;
  faculty?: string;
}): Promise<{
  programmes: ProgrammeRequirementRecord[];
  subjects: SubjectDictionaryItem[];
}> {
  const db = await getDb();

  const where = ["ip.verification_status != 'Rejected'", "ip.verification_status != 'Outdated'"];
  const bind: SqlParam[] = [];

  if (filters?.institutionType && filters.institutionType !== "all") {
    where.push("i.institution_type = ?");
    bind.push(filters.institutionType);
  }
  if (filters?.faculty && filters.faculty !== "all") {
    where.push("ip.faculty_name = ?");
    bind.push(filters.faculty);
  }

  const [progRows, clauseRows, allSubjects] = await Promise.all([
    db.queryAll<
      Omit<ProgrammeRequirementRecord, "acceptedExams" | "hasInstitutionOverride" | "olevelClauses"> & {
        accepted_exams_json: string;
        has_institution_override: number;
      }
    >(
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
       WHERE ${where.join(" AND ")}`,
      bind
    ),
    db.queryAll<{
      institution_programme_id: number;
      subject_name: string;
      min_grade: string;
      requirement_type: "compulsory" | "choice_group";
      group_label: string | null;
      group_pick_count: number | null;
    }>(
      `SELECT institution_programme_id, subject_name, min_grade, requirement_type, group_label, group_pick_count
       FROM olevel_requirements`
    ),
    getAllSubjects(),
  ]);

  const clausesByProg = new Map<number, ProgrammeRequirementRecord["olevelClauses"]>();
  for (const cr of clauseRows) {
    const pid = Number(cr.institution_programme_id);
    if (!clausesByProg.has(pid)) {
      clausesByProg.set(pid, []);
    }
    clausesByProg.get(pid)!.push({
      subjectName: cr.subject_name,
      minGrade: cr.min_grade,
      requirementType: cr.requirement_type,
      groupLabel: cr.group_label,
      groupPickCount: cr.group_pick_count != null ? Number(cr.group_pick_count) : null,
    });
  }

  const programmes: ProgrammeRequirementRecord[] = progRows.map((p) => ({
    ...p,
    programmeId: Number(p.programmeId),
    courseId: Number(p.courseId),
    institutionId: Number(p.institutionId),
    olevelMinCredits: p.olevelMinCredits != null ? Number(p.olevelMinCredits) : null,
    olevelMaxSittings: p.olevelMaxSittings != null ? Number(p.olevelMaxSittings) : null,
    acceptedExams: safeJsonParse<string[]>(p.accepted_exams_json, ["WAEC", "NECO"]),
    hasInstitutionOverride: Boolean(p.has_institution_override),
    olevelClauses: clausesByProg.get(Number(p.programmeId)) ?? [],
  }));

  const subjects = allSubjects.map((s) => ({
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
