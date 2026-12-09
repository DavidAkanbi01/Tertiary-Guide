import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";

const olevelClauseSchema = z.object({
  subject_name: z.string().trim().min(1),
  min_grade: z.enum(["A1", "B2", "B3", "C4", "C5", "C6", "D7", "E8"]).default("C6"),
  requirement_type: z.enum(["compulsory", "choice_group"]).default("compulsory"),
  group_label: z.string().nullable().optional(),
  group_pick_count: z.number().int().positive().nullable().optional(),
});

const utmeClauseSchema = z.object({
  subject_name: z.string().trim().min(1),
  requirement_type: z.enum(["compulsory", "choice_group"]).default("compulsory"),
  group_label: z.string().nullable().optional(),
  group_pick_count: z.number().int().positive().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const updateProgrammeSchema = z.object({
  id: z.number().int().positive(),
  published_title: z.string().trim().min(2).max(200).optional(),
  academic_session: z.string().trim().max(80).optional(),
  direct_entry_text: z.string().max(4000).optional(),
  olevel_summary_text: z.string().max(4000).optional(),
  olevel_min_credits: z.number().int().min(1).max(9).nullable().optional(),
  olevel_max_sittings: z.number().int().min(1).max(2).nullable().optional(),
  accepted_exams: z.array(z.string()).optional(),
  utme_subjects_text: z.string().max(2000).optional(),
  special_considerations_text: z.string().max(5000).optional(),
  cutoff_mark: z.number().int().min(100).max(400).nullable().optional(),
  cutoff_type: z.string().max(60).nullable().optional(),
  additional_notes: z.string().max(2000).optional(),
  has_institution_override: z.boolean().optional(),
  verification_status: z
    .enum(["Extracted", "Pending Review", "Verified", "Needs Correction", "Outdated", "Rejected"])
    .optional(),
  olevel_clauses: z.array(olevelClauseSchema).optional(),
  utme_clauses: z.array(utmeClauseSchema).optional(),
});

const createProgrammeSchema = z.object({
  institution_id: z.number().int().positive(),
  course_id: z.number().int().positive(),
  published_title: z.string().trim().min(2).max(200),
  qualification: z.string().trim().max(80).default("B.Sc."),
  academic_session: z.string().trim().max(80).default("2025/2026"),
  direct_entry_text: z.string().max(4000).default("Not in supplied documents"),
  olevel_summary_text: z.string().min(5).max(4000),
  olevel_min_credits: z.number().int().min(1).max(9).nullable().optional(),
  olevel_max_sittings: z.number().int().min(1).max(2).nullable().optional(),
  accepted_exams: z.array(z.string()).default(["WAEC", "NECO"]),
  utme_subjects_text: z.string().min(3).max(2000),
  special_considerations_text: z.string().max(5000).default(""),
  cutoff_mark: z.number().int().min(100).max(400).nullable().optional(),
  cutoff_type: z.string().max(60).nullable().optional(),
  source_document: z.string().trim().max(200).default("Admin Manual Entry"),
  verification_status: z
    .enum(["Extracted", "Pending Review", "Verified", "Needs Correction", "Outdated"])
    .default("Verified"),
  olevel_clauses: z.array(olevelClauseSchema).optional(),
  utme_clauses: z.array(utmeClauseSchema).optional(),
});

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const db = getDb();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const status = sp.get("status") || "all";
  const page = Math.max(1, Number(sp.get("page") || "1"));
  const limit = 25;
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: unknown[] = [];

  if (q) {
    where.push("(LOWER(c.name) LIKE ? OR LOWER(i.name) LIKE ? OR LOWER(i.code) LIKE ? OR LOWER(ip.published_title) LIKE ?)");
    bind.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (status !== "all") {
    where.push("ip.verification_status = ?");
    bind.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = (
    db
      .prepare(
        `SELECT COUNT(*) as c
         FROM institution_programmes ip
         JOIN institutions i ON i.id = ip.institution_id
         JOIN courses c ON c.id = ip.course_id
         ${whereSql}`
      )
      .get(...bind) as { c: number }
  ).c;

  const items = db
    .prepare(
      `SELECT ip.id, ip.published_title, ip.qualification, ip.academic_session,
              ip.olevel_summary_text, ip.olevel_min_credits, ip.olevel_max_sittings,
              ip.utme_subjects_text, ip.direct_entry_text, ip.special_considerations_text,
              ip.cutoff_mark, ip.cutoff_type, ip.additional_notes,
              ip.has_institution_override, ip.verification_status, ip.updated_at,
              i.id as institution_id, i.name as institution_name, i.code as institution_code, i.state,
              c.id as course_id, c.name as course_name,
              COALESCE(s.document_filename, 'Not supplied') as source_filename,
              s.page_number as source_page,
              COALESCE(s.raw_text, '') as source_raw_text
       FROM institution_programmes ip
       JOIN institutions i ON i.id = ip.institution_id
       JOIN courses c ON c.id = ip.course_id
       LEFT JOIN sources s ON s.id = ip.source_id
       ${whereSql}
       ORDER BY CASE ip.verification_status
                  WHEN 'Needs Correction' THEN 1
                  WHEN 'Pending Review' THEN 2
                  WHEN 'Extracted' THEN 3
                  WHEN 'Verified' THEN 4
                  ELSE 5
                END,
                ip.updated_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...bind, limit, offset);

  return NextResponse.json({ items, total, page, limit });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = createProgrammeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid programme data." }, { status: 400 });
  }

  const db = getDb();
  const d = parsed.data;
  const now = new Date().toISOString();

  const srcInfo = db
    .prepare(
      `INSERT INTO sources (document_filename, document_type, academic_session, section, raw_text, verification_status, processed_at)
       VALUES (?, 'Admin Entry', ?, 'Manual Verification', ?, ?, ?)`
    )
    .run(d.source_document, d.academic_session, d.olevel_summary_text, d.verification_status, now);
  const sourceId = Number(srcInfo.lastInsertRowid);

  const courseRow = db
    .prepare("SELECT f.name as faculty_name FROM courses c LEFT JOIN faculties f ON f.id = c.faculty_id WHERE c.id = ?")
    .get(d.course_id) as { faculty_name: string } | undefined;

  const info = db
    .prepare(
      `INSERT INTO institution_programmes (
        institution_id, course_id, published_title, programme_type, faculty_name,
        qualification, academic_session, direct_entry_text, olevel_summary_text,
        olevel_min_credits, olevel_max_sittings, accepted_exams_json,
        utme_subjects_text, special_considerations_text, cutoff_mark, cutoff_type,
        additional_notes, has_institution_override, source_id, verification_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, 'Full-time', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?, ?, ?, ?)`
    )
    .run(
      d.institution_id,
      d.course_id,
      d.published_title,
      courseRow?.faculty_name || "General",
      d.qualification,
      d.academic_session,
      d.direct_entry_text,
      d.olevel_summary_text,
      d.olevel_min_credits ?? 5,
      d.olevel_max_sittings ?? null,
      JSON.stringify(d.accepted_exams),
      d.utme_subjects_text,
      d.special_considerations_text,
      d.cutoff_mark ?? null,
      d.cutoff_type ?? null,
      sourceId,
      d.verification_status,
      now,
      now
    );

  const pid = Number(info.lastInsertRowid);

  if (d.olevel_clauses?.length) {
    const stmt = db.prepare(
      `INSERT INTO olevel_requirements (institution_programme_id, subject_name, min_grade, requirement_type, group_label, group_pick_count, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of d.olevel_clauses) {
      stmt.run(pid, c.subject_name, c.min_grade, c.requirement_type, c.group_label ?? null, c.group_pick_count ?? null, sourceId);
    }
  }
  if (d.utme_clauses?.length) {
    const stmt = db.prepare(
      `INSERT INTO utme_requirements (institution_programme_id, subject_name, requirement_type, group_label, group_pick_count, notes, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of d.utme_clauses) {
      stmt.run(pid, c.subject_name, c.requirement_type, c.group_label ?? null, c.group_pick_count ?? null, c.notes ?? null, sourceId);
    }
  }

  db.prepare(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, new_json, created_at)
     VALUES ('programme', ?, 'create', ?, ?, ?, ?)`
  ).run(pid, admin.email, `Created institution programme ${d.published_title}`, JSON.stringify(d), now);

  return NextResponse.json({ id: pid }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = updateProgrammeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update payload." }, { status: 400 });
  }

  const db = getDb();
  const { id, olevel_clauses, utme_clauses, ...fields } = parsed.data;
  const prev = db.prepare("SELECT * FROM institution_programmes WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  if (!prev) return NextResponse.json({ error: "Programme record not found." }, { status: 404 });

  const now = new Date().toISOString();

  db.prepare(
    `UPDATE institution_programmes
     SET published_title = ?,
         academic_session = ?,
         direct_entry_text = ?,
         olevel_summary_text = ?,
         olevel_min_credits = ?,
         olevel_max_sittings = ?,
         accepted_exams_json = ?,
         utme_subjects_text = ?,
         special_considerations_text = ?,
         cutoff_mark = ?,
         cutoff_type = ?,
         additional_notes = ?,
         has_institution_override = ?,
         verification_status = ?,
         updated_at = ?
     WHERE id = ?`
  ).run(
    fields.published_title ?? prev.published_title,
    fields.academic_session ?? prev.academic_session,
    fields.direct_entry_text ?? prev.direct_entry_text,
    fields.olevel_summary_text ?? prev.olevel_summary_text,
    fields.olevel_min_credits !== undefined ? fields.olevel_min_credits : prev.olevel_min_credits,
    fields.olevel_max_sittings !== undefined ? fields.olevel_max_sittings : prev.olevel_max_sittings,
    fields.accepted_exams ? JSON.stringify(fields.accepted_exams) : prev.accepted_exams_json,
    fields.utme_subjects_text ?? prev.utme_subjects_text,
    fields.special_considerations_text ?? prev.special_considerations_text,
    fields.cutoff_mark !== undefined ? fields.cutoff_mark : prev.cutoff_mark,
    fields.cutoff_type !== undefined ? fields.cutoff_type : prev.cutoff_type,
    fields.additional_notes ?? prev.additional_notes,
    fields.has_institution_override !== undefined
      ? fields.has_institution_override
        ? 1
        : 0
      : prev.has_institution_override,
    fields.verification_status ?? prev.verification_status,
    now,
    id
  );

  if (olevel_clauses) {
    db.prepare("DELETE FROM olevel_requirements WHERE institution_programme_id = ?").run(id);
    const stmt = db.prepare(
      `INSERT INTO olevel_requirements (institution_programme_id, subject_name, min_grade, requirement_type, group_label, group_pick_count, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of olevel_clauses) {
      stmt.run(id, c.subject_name, c.min_grade, c.requirement_type, c.group_label ?? null, c.group_pick_count ?? null, prev.source_id ?? null);
    }
  }

  if (utme_clauses) {
    db.prepare("DELETE FROM utme_requirements WHERE institution_programme_id = ?").run(id);
    const stmt = db.prepare(
      `INSERT INTO utme_requirements (institution_programme_id, subject_name, requirement_type, group_label, group_pick_count, notes, source_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of utme_clauses) {
      stmt.run(id, c.subject_name, c.requirement_type, c.group_label ?? null, c.group_pick_count ?? null, c.notes ?? null, prev.source_id ?? null);
    }
  }

  const action =
    fields.verification_status && fields.verification_status !== prev.verification_status
      ? `status_${fields.verification_status.toLowerCase().replace(/\s+/g, "_")}`
      : "update";

  db.prepare(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, previous_json, new_json, created_at)
     VALUES ('programme', ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    action,
    admin.email,
    `Updated programme #${id} (${String(fields.published_title ?? prev.published_title)}) -> ${String(fields.verification_status ?? prev.verification_status)}`,
    JSON.stringify(prev),
    JSON.stringify(fields),
    now
  );

  return NextResponse.json({ ok: true });
}
