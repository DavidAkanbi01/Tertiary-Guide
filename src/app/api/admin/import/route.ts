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

  const db = getDb();
  const now = new Date().toISOString();
  let inserted = 0;
  let updated = 0;

  const tx = db.transaction((records: z.infer<typeof importRowSchema>[]) => {
    for (const r of records) {
      // 1. Find or create institution
      let inst = db
        .prepare("SELECT id FROM institutions WHERE UPPER(code) = ? OR LOWER(name) = ?")
        .get(r.institution_code.toUpperCase(), r.institution_name.toLowerCase()) as
        | { id: number }
        | undefined;

      if (!inst) {
        let slug = slugify(r.institution_name);
        let n = 2;
        while (db.prepare("SELECT id FROM institutions WHERE slug = ?").get(slug)) {
          slug = `${slugify(r.institution_name)}-${n++}`;
        }
        const iInfo = db
          .prepare(
            `INSERT INTO institutions (code, name, slug, institution_type, ownership, state, location, website, description, verification_status, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, '', '', ?, 'active', ?, ?)`
          )
          .run(
            r.institution_code.toUpperCase(),
            r.institution_name,
            slug,
            r.institution_type,
            r.ownership,
            r.state,
            r.state,
            r.verification_status,
            now,
            now
          );
        inst = { id: Number(iInfo.lastInsertRowid) };
        db.prepare(
          "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) VALUES (?, ?, ?, ?, ?)"
        ).run(inst.id, r.institution_name, r.institution_code.toUpperCase(), r.state, r.institution_type);
      }

      // 2. Find or create faculty & course
      let fac = db.prepare("SELECT id FROM faculties WHERE name = ?").get(r.faculty_name) as
        | { id: number }
        | undefined;
      if (!fac) {
        const fInfo = db
          .prepare("INSERT INTO faculties (name, slug) VALUES (?, ?)")
          .run(r.faculty_name, slugify(r.faculty_name));
        fac = { id: Number(fInfo.lastInsertRowid) };
      }

      const cSlug = slugify(r.course_name);
      let course = db.prepare("SELECT id FROM courses WHERE slug = ?").get(cSlug) as
        | { id: number }
        | undefined;
      if (!course) {
        const cInfo = db
          .prepare(
            `INSERT INTO courses (name, slug, faculty_id, qualification, description, aliases_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, '[]', ?, ?)`
          )
          .run(
            r.course_name,
            cSlug,
            fac.id,
            r.qualification,
            `Academic programme in ${r.course_name} (${r.faculty_name}).`,
            now,
            now
          );
        course = { id: Number(cInfo.lastInsertRowid) };
        db.prepare("INSERT INTO courses_fts (rowid, name, aliases, faculty_name) VALUES (?, ?, '', ?)").run(
          course.id,
          r.course_name,
          r.faculty_name
        );
      }

      // 3. Create traceable source record
      const sInfo = db
        .prepare(
          `INSERT INTO sources (document_filename, document_type, academic_session, section, raw_text, verification_status, processed_at)
           VALUES (?, 'Bulk Import', ?, ?, ?, ?, ?)`
        )
        .run(r.source_document, r.academic_session, r.faculty_name, r.olevel_summary_text, r.verification_status, now);
      const sourceId = Number(sInfo.lastInsertRowid);

      // 4. Upsert institution_programme
      const existing = db
        .prepare(
          "SELECT id FROM institution_programmes WHERE institution_id = ? AND course_id = ? AND qualification = ?"
        )
        .get(inst.id, course.id, r.qualification) as { id: number } | undefined;

      let progId: number;
      if (existing) {
        progId = existing.id;
        db.prepare(
          `UPDATE institution_programmes
           SET academic_session = ?, direct_entry_text = ?, olevel_summary_text = ?,
               olevel_min_credits = ?, utme_subjects_text = ?, cutoff_mark = ?,
               has_institution_override = 1, source_id = ?, verification_status = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          r.academic_session,
          r.direct_entry_text,
          r.olevel_summary_text,
          r.olevel_min_credits ?? 5,
          r.utme_subjects_text,
          r.cutoff_mark ?? null,
          sourceId,
          r.verification_status,
          now,
          progId
        );
        updated += 1;
      } else {
        const pInfo = db
          .prepare(
            `INSERT INTO institution_programmes (
              institution_id, course_id, published_title, programme_type, faculty_name,
              qualification, academic_session, direct_entry_text, olevel_summary_text,
              olevel_min_credits, accepted_exams_json, utme_subjects_text,
              special_considerations_text, cutoff_mark, has_institution_override,
              source_id, verification_status, created_at, updated_at
            ) VALUES (?, ?, ?, 'Full-time', ?, ?, ?, ?, ?, ?, '["WAEC","NECO"]', ?, '', ?, 1, ?, ?, ?, ?)`
          )
          .run(
            inst.id,
            course.id,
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
            now
          );
        progId = Number(pInfo.lastInsertRowid);
        inserted += 1;
      }

      if (r.olevel_compulsory_subjects.length > 0) {
        db.prepare("DELETE FROM olevel_requirements WHERE institution_programme_id = ?").run(progId);
        const stmt = db.prepare(
          `INSERT INTO olevel_requirements (institution_programme_id, subject_name, min_grade, requirement_type, source_id)
           VALUES (?, ?, 'C6', 'compulsory', ?)`
        );
        for (const subj of r.olevel_compulsory_subjects) {
          stmt.run(progId, subj, sourceId);
        }
      }
    }

    db.prepare(
      `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, created_at)
       VALUES ('system', NULL, 'bulk_import', ?, ?, ?)`
    ).run(
      admin.email,
      `Bulk imported ${records.length} record(s): ${inserted} created, ${updated} updated.`,
      now
    );
  });

  tx(parsed.data.records);
  return NextResponse.json({ ok: true, inserted, updated, total: parsed.data.records.length });
}
