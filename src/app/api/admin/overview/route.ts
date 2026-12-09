import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Administrator authentication required." }, { status: 403 });
  }

  const db = getDb();
  const counts = {
    totalInstitutions: (db.prepare("SELECT COUNT(*) as c FROM institutions").get() as { c: number }).c,
    totalCourses: (db.prepare("SELECT COUNT(*) as c FROM courses").get() as { c: number }).c,
    totalProgrammes: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes").get() as { c: number }).c,
    totalOlevelClauses: (db.prepare("SELECT COUNT(*) as c FROM olevel_requirements").get() as { c: number }).c,
    totalUtmeClauses: (db.prepare("SELECT COUNT(*) as c FROM utme_requirements").get() as { c: number }).c,
    totalSources: (db.prepare("SELECT COUNT(*) as c FROM sources").get() as { c: number }).c,
    totalSubjects: (db.prepare("SELECT COUNT(*) as c FROM subjects").get() as { c: number }).c,
    pendingReview: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Pending Review'").get() as { c: number }).c,
    verified: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Verified'").get() as { c: number }).c,
    extracted: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Extracted'").get() as { c: number }).c,
    needsCorrection: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Needs Correction'").get() as { c: number }).c,
    outdated: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Outdated'").get() as { c: number }).c,
    withInstitutionOverrides: (db.prepare("SELECT COUNT(*) as c FROM institution_programmes WHERE has_institution_override = 1").get() as { c: number }).c,
  };

  const recentAuditLogs = db
    .prepare(
      `SELECT id, entity_type, entity_id, action, changed_by, summary, created_at
       FROM audit_logs
       ORDER BY id DESC
       LIMIT 20`
    )
    .all();

  const sources = db
    .prepare(
      `SELECT document_filename, document_type, academic_session,
              COUNT(*) as section_count,
              MIN(processed_at) as processed_at
       FROM sources
       GROUP BY document_filename, document_type, academic_session
       ORDER BY document_filename ASC`
    )
    .all();

  return NextResponse.json({ counts, recentAuditLogs, sources });
}
