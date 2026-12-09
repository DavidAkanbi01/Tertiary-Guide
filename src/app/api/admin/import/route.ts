import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, slugify } from "@/lib/db";

const importRowSchema = z.object({
  institution_code: z.string().trim().min(2),
  institution_name: z.string().trim().min(2),
  institution_type: z.string().trim().default("University"),
  ownership: z.enum(["Federal", "State", "Private", "Unverified"]).default("Unverified"),
  state: z.string().trim().default("Not in supplied documents"),
  course_name: z.string().trim().min(2),
  faculty_name: z.string().trim().default("General"),
  qualification: z.string().trim().default("B.Sc."),
  academic_session: z.string().trim().default("2025/2026"),
  olevel_summary_text: z.string().trim().min(3),
  olevel_min_credits: z.number().int().min(1).max(9).nullable().optional(),
  olevel_compulsory_subjects: z.array(z.string().trim().min(1)).optional().default([]),
  utme_subjects_text: z.string().trim().min(3),
  direct_entry_text: z.string().trim().optional().default("Not in supplied documents"),
  cutoff_mark: z.number().int().min(100).max(400).nullable().optional(),
  source_document: z.string().trim().default("Admin Bulk Import"),
  verification_status: z
    .enum(["Extracted", "Pending Review", "Verified", "Needs Correction", "Outdated"])
    .default("Verified"),
});

const bulkImportSchema = z.object({
  records: z.array(importRowSchema).min(1).max(500),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = bulkImportSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Bulk import validation failed.",
        details: parsed.error.issues.slice(0, 5),
      },
      { status: 400 }
    );
  }

  const db = await getDb();
  const now = new Date().toISOString();
  let inserted = 0;
  let updated = 0;

  for (const r of parsed.data.records) {
    // 1. Find or create institution
    let inst = await db.queryOne<{ id: number }>(
      "SELECT id FROM institutions WHERE UPPER(code) = ? OR LOWER(name) = ?",
      [r.institution_code.toUpperCase(), r.institution_name.toLowerCase()]
    );

    if (!inst) {
      let slug = slugify(r.institution_name);
      let n = 2;
      while (await db.queryOne("SELECT id FROM institutions WHERE slug = ?", [slug])) {
        slug = `${slugify(r.institution_name)}-${n++}`;
      }
      const iInfo = await db.execute(
        `INSERT INTO institutions (code, name, slug, institution_type, ownership, state, location, website, description, verification_status, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, '', '', ?, 'active', ?, ?)`,
        [
          r.institution_code.toUpperCase(),
          r.institution_name,
          slug,
          r.institution_type,
          r.ownership,
          r.state,
          r.state,
          r.verification_status,
          now,
          now,
        ]
      );
      inst = { id: iInfo.lastInsertRowid };
      if (db.mode === "turso") {
        try {
          await db.execute(
            "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) VALUES (?, ?, ?, ?, ?)",
            [inst.id, r.institution_name, r.institution_code.toUpperCase(), r.state, r.institution_type]
          );
        } catch {
          // Ignore FTS5 errors
        }
      }
    }

    // 2. Find or create faculty & course
    let fac = await db.queryOne<{ id: number }>("SELECT id FROM faculties WHERE name = ?", [
      r.faculty_name,
    ]);
    if (!fac) {
      const fInfo = await db.execute("INSERT INTO faculties (name, slug) VALUES (?, ?)", [
        r.faculty_name,
        slugify(r.faculty_name),
      ]);
      fac = { id: fInfo.lastInsertRowid };
    }

    const cSlug = slugify(r.course_name);
    let course = await db.queryOne<{ id: number }>("SELECT id FROM courses WHERE slug = ?", [cSlug]);
    if (!course) {
      const cInfo = await db.execute(
        `INSERT INTO courses (name, slug, faculty_id, qualification, description, aliases_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '[]', ?, ?)`,
        [
          r.course_name,
          cSlug,
          Number(fac.id),
          r.qualification,
          `Academic programme in ${r.course_name} (${r.faculty_name}).`,
          now,
          now,
        ]
      );
      course = { id: cInfo.lastInsertRowid };
      if (db.mode === "turso") {
        try {
          await db.execute(
            "INSERT INTO courses_fts (rowid, name, aliases, faculty_name) VALUES (?, ?, '', ?)",
            [course.id, r.course_name, r.faculty_name]
          );
        } catch {
          // Ignore FTS5 errors
        }
      }
    }

    // 3. Create traceable source record
    const sInfo = await db.execute(
      `INSERT INTO sources (document_filename, document_type, academic_session, section, raw_text, verification_status, processed_at)
       VALUES (?, 'Bulk Import', ?, ?, ?, ?, ?)`,
      [r.source_document, r.academic_session, r.faculty_name, r.olevel_summary_text, r.verification_status, now]
    );
    const sourceId = sInfo.lastInsertRowid;

    // 4. Upsert institution_programme
    const existing = await db.queryOne<{ id: number }>(
      "SELECT id FROM institution_programmes WHERE institution_id = ? AND course_id = ? AND qualification = ?",
      [Number(inst.id), Number(course.id), r.qualification]
    );

    let progId: number;
    if (existing) {
      progId = Number(existing.id);
      await db.execute(
        `UPDATE institution_programmes
         SET academic_session = ?, direct_entry_text = ?, olevel_summary_text = ?,
             olevel_min_credits = ?, utme_subjects_text = ?, cutoff_mark = ?,
             has_institution_override = 1, source_id = ?, verification_status = ?, updated_at = ?
         WHERE id = ?`,
        [
          r.academic_session,
          r.direct_entry_text,
          r.olevel_summary_text,
          r.olevel_min_credits ?? 5,
          r.utme_subjects_text,
          r.cutoff_mark ?? null,
          sourceId,
          r.verification_status,
          now,
          progId,
        ]
      );
      updated += 1;
    } else {
      const pInfo = await db.execute(
        `INSERT INTO institution_programmes (
          institution_id, course_id, published_title, programme_type, faculty_name,
          qualification, academic_session, direct_entry_text, olevel_summary_text,
          olevel_min_credits, accepted_exams_json, utme_subjects_text,
          special_considerations_text, cutoff_mark, has_institution_override,
          source_id, verification_status, created_at, updated_at
        ) VALUES (?, ?, ?, 'Full-time', ?, ?, ?, ?, ?, ?, '["WAEC","NECO"]', ?, '', ?, 1, ?, ?, ?, ?)`,
        [
          Number(inst.id),
          Number(course.id),
          r.course_name,
          r.faculty_name,
          r.qualification,
          r.academic_session,
          r.direct_entry_text,
          r.olevel_summary_text,
          r.olevel_min_credits ?? 5,
          r.utme_subjects_text,
          r.cutoff_mark ?? null,
          sourceId,
          r.verification_status,
          now,
          now,
        ]
      );
      progId = pInfo.lastInsertRowid;
      inserted += 1;
    }

    if (r.olevel_compulsory_subjects.length > 0) {
      await db.batch([
        {
          sql: "DELETE FROM olevel_requirements WHERE institution_programme_id = ?",
          args: [progId],
        },
        ...r.olevel_compulsory_subjects.map((subj) => ({
          sql: `INSERT INTO olevel_requirements (institution_programme_id, subject_name, min_grade, requirement_type, source_id)
                VALUES (?, ?, 'C6', 'compulsory', ?)`,
          args: [progId, subj, sourceId],
        })),
      ]);
    }
  }

  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, created_at)
     VALUES ('system', NULL, 'bulk_import', ?, ?, ?)`,
    [
      admin.email,
      `Bulk imported ${parsed.data.records.length} record(s): ${inserted} created, ${updated} updated.`,
      now,
    ]
  );

  return NextResponse.json({ ok: true, inserted, updated, total: parsed.data.records.length });
}
