import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Administrator authentication required." }, { status: 403 });
  }

  const db = await getDb();
  const [
    totalInstitutions,
    totalCourses,
    totalProgrammes,
    totalOlevelClauses,
    totalUtmeClauses,
    totalSources,
    totalSubjects,
    pendingReview,
    verified,
    extracted,
    needsCorrection,
    outdated,
    withInstitutionOverrides,
    recentAuditLogs,
    sources,
  ] = await Promise.all([
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM institutions"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM courses"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM institution_programmes"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM olevel_requirements"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM utme_requirements"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM sources"),
    db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM subjects"),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Pending Review'"
    ),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Verified'"
    ),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Extracted'"
    ),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Needs Correction'"
    ),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE verification_status = 'Outdated'"
    ),
    db.queryOne<{ c: number }>(
      "SELECT COUNT(*) as c FROM institution_programmes WHERE has_institution_override = 1"
    ),
    db.queryAll(
      `SELECT id, entity_type, entity_id, action, changed_by, summary, created_at
       FROM audit_logs
       ORDER BY id DESC
       LIMIT 20`
    ),
    db.queryAll(
      `SELECT document_filename, document_type, academic_session,
              COUNT(*) as section_count,
              MIN(processed_at) as processed_at
       FROM sources
       GROUP BY document_filename, document_type, academic_session
       ORDER BY document_filename ASC`
    ),
  ]);

  const counts = {
    totalInstitutions: Number(totalInstitutions?.c ?? 0),
    totalCourses: Number(totalCourses?.c ?? 0),
    totalProgrammes: Number(totalProgrammes?.c ?? 0),
    totalOlevelClauses: Number(totalOlevelClauses?.c ?? 0),
    totalUtmeClauses: Number(totalUtmeClauses?.c ?? 0),
    totalSources: Number(totalSources?.c ?? 0),
    totalSubjects: Number(totalSubjects?.c ?? 0),
    pendingReview: Number(pendingReview?.c ?? 0),
    verified: Number(verified?.c ?? 0),
    extracted: Number(extracted?.c ?? 0),
    needsCorrection: Number(needsCorrection?.c ?? 0),
    outdated: Number(outdated?.c ?? 0),
    withInstitutionOverrides: Number(withInstitutionOverrides?.c ?? 0),
  };

  return NextResponse.json({
    counts,
    recentAuditLogs,
    sources,
    storage: {
      mode: db.mode,
      isPersistent: db.isPersistent,
    },
  });
}
