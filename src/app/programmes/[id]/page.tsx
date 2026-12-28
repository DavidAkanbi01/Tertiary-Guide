import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Info, Sparkles, Trophy, Clock, Briefcase } from "lucide-react";
import { getProgrammeById, getCourseBySlug } from "@/lib/queries";
import { ProgrammeActions } from "@/components/ProgrammeActions";
import { RevealOnScroll } from "@/components/RevealOnScroll";

export const dynamic = "force-dynamic";

export default async function ProgrammeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const prog = await getProgrammeById(numericId);
  if (!prog) notFound();

  const courseData = await getCourseBySlug(prog.course_slug);
  const courseInfo = courseData?.course ?? null;

  const compulsoryUtme = prog.utme_clauses.filter((c) => c.requirement_type === "compulsory");
  const choiceUtmeGroups = Array.from(
    new Set(
      prog.utme_clauses
        .filter((c) => c.requirement_type === "choice_group" && c.group_label)
        .map((c) => c.group_label!)
    )
  );
  const hasUtmePills = compulsoryUtme.length > 0 || choiceUtmeGroups.length > 0;

  const compulsoryOlevel = prog.olevel_clauses.filter((c) => c.requirement_type === "compulsory");
  const choiceOlevelGroups = Array.from(
    new Set(
      prog.olevel_clauses
        .filter((c) => c.requirement_type === "choice_group" && c.group_label)
        .map((c) => c.group_label!)
    )
  );
  const hasOlevelPills = compulsoryOlevel.length > 0 || choiceOlevelGroups.length > 0;

  // Show raw UTME text only when pills don't exist or when there is an institution-specific nuance
  const utmeExtraNote =
    hasUtmePills && prog.has_institution_override && prog.utme_subjects_text.includes("Institution note:")
      ? prog.utme_subjects_text.split("Institution note:")[1]?.trim() || ""
      : "";

  const isCutoffMissing =
    !prog.cutoff_mark;

  const isDeMissing =
    !prog.direct_entry_text ||
    prog.direct_entry_text === "Not in supplied documents" ||
    prog.direct_entry_text === "Check directly with the institution.";

  return (
    <div>
      {/* Navy Header */}
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <Link
            href={`/courses/${prog.course_slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {prog.course_name}
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-white/75 mb-1">
                Admission &amp; Subject Requirements
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold">{prog.course_name}</h1>
              <p className="text-sm text-white/85 mt-1">{prog.institution_name}</p>
            </div>
            <ProgrammeActions
              programmeId={prog.id}
              course={{ id: prog.course_id, name: prog.course_name, slug: prog.course_slug }}
              institution={{
                id: prog.institution_id,
                name: prog.institution_name,
                slug: prog.institution_slug,
                state: prog.state,
                institution_type: prog.institution_type,
              }}
            />
          </div>
        </div>
      </div>

      {/* 7-Section Structured Requirement Cards */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {/* Status Banner */}
        <div className="rounded-2xl bg-burgundy-tint/65 border border-burgundy/20 px-4 py-3 text-xs sm:text-sm text-burgundy">
          Requirements shown are for <strong>{prog.institution_name}</strong> only. Other
          institutions offering {prog.course_name} may set different subject combinations or cut-offs.
        </div>

        {/* 1. Course Overview */}
        <RevealOnScroll>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-navy">1. Course overview</h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Link
                  href={`/institutions/${prog.institution_slug}`}
                  className="font-bold text-charcoal hover:text-burgundy underline-offset-2 hover:underline"
                >
                  {prog.institution_name}
                </Link>
                {prog.published_title.toLowerCase() !== prog.course_name.toLowerCase() && (
                  <p className="text-xs text-muted mt-0.5">
                    Programme title: {prog.published_title}
                  </p>
                )}
              </div>
              {prog.website && (
                <a
                  href={prog.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:text-burgundy"
                >
                  Official website <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {prog.course_rank !== null && (
              <div className="rounded-xl bg-navy-tint/65 border border-navy/15 px-3.5 py-2.5 flex items-start gap-2.5">
                <Trophy className="w-4 h-4 text-burgundy shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="text-navy">
                    Top Ranked #{prog.course_rank} for {prog.course_name}
                  </strong>
                  {prog.ranking_note && <span className="text-charcoal"> — {prog.ranking_note}</span>}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <span className="ap-badge-navy">{prog.ownership}</span>
              <span className="ap-badge-navy">{prog.institution_type}</span>
              <span className="ap-badge-navy">{prog.state}</span>
              <span className="ap-badge-navy">{prog.qualification || prog.programme_type}</span>
              {prog.competitiveness_tier && (
                <span className="ap-badge-burgundy">{prog.competitiveness_tier}</span>
              )}
              {courseInfo?.duration_years && (
                <span className="ap-badge-neutral">
                  <Clock className="w-3.5 h-3.5" /> {courseInfo.duration_years}
                </span>
              )}
            </div>

            {courseInfo?.career_opportunities && (
              <div className="pt-1 text-xs sm:text-sm text-muted flex items-start gap-2">
                <Briefcase className="w-4 h-4 text-navy shrink-0 mt-0.5" />
                <span>
                  <strong className="text-charcoal">Career paths:</strong>{" "}
                  {courseInfo.career_opportunities}
                </span>
              </div>
            )}
          </section>
        </RevealOnScroll>

        {/* 2. JAMB / UTME Subject Combination (deduplicated) */}
        <RevealOnScroll delayMs={60}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-navy">2. JAMB / UTME subject combination</h2>
            {hasUtmePills ? (
              <div className="flex flex-wrap gap-2">
                {compulsoryUtme.map((c) => (
                  <span key={c.id} className="ap-badge-navy">
                    {c.subject_name === "English Language" ? "Use of English" : c.subject_name}
                  </span>
                ))}
                {choiceUtmeGroups.map((lbl) => (
                  <span key={lbl} className="ap-badge-burgundy">
                    {lbl}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-charcoal leading-relaxed">{prog.utme_subjects_text}</p>
            )}
            {utmeExtraNote && (
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                <strong className="text-navy">Institution note:</strong> {utmeExtraNote}
              </p>
            )}
          </section>
        </RevealOnScroll>

        {/* 3. O'Level Requirements */}
        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-navy">3. O&apos;Level requirements</h2>
            {hasOlevelPills ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {compulsoryOlevel.map((c) => (
                    <span key={c.id} className="ap-badge-navy">
                      {c.subject_name} (min {c.min_grade})
                    </span>
                  ))}
                  {choiceOlevelGroups.map((lbl) => (
                    <span key={lbl} className="ap-badge-burgundy">
                      {lbl}
                    </span>
                  ))}
                </div>
                {prog.olevel_summary_text &&
                  !prog.olevel_summary_text.toLowerCase().includes("confirm exact subject") && (
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      {prog.olevel_summary_text}
                    </p>
                  )}
              </>
            ) : (
              <p className="text-sm text-charcoal leading-relaxed">{prog.olevel_summary_text}</p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {prog.olevel_min_credits && (
                <span className="ap-badge-navy">
                  Minimum {prog.olevel_min_credits} credit passes (C6 or better)
                </span>
              )}
              <span className="ap-badge-neutral">
                Accepted exams: {prog.accepted_exams.join(", ")}
              </span>
              <span className="ap-badge-neutral">
                {prog.olevel_max_sittings
                  ? `Maximum ${prog.olevel_max_sittings} sitting${prog.olevel_max_sittings > 1 ? "s" : ""}`
                  : "Number of sittings: check with the institution"}
              </span>
            </div>
          </section>
        </RevealOnScroll>

        {/* 4. UTME Cut-Off Mark (Information Only) */}
        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-extrabold text-navy">
              4. UTME cut-off mark (information only)
            </h2>
            {!isCutoffMissing ? (
              <>
                <div className="text-3xl font-extrabold text-navy">{prog.cutoff_mark}</div>
                <p className="text-sm text-muted">
                  Reference figure ({prog.cutoff_type || "UTME"}). Cut-off marks change every
                  session and competitive courses often require higher departmental screening scores.
                </p>
              </>
            ) : (
              <span className="ap-badge-neutral">Check directly with the institution</span>
            )}
          </section>
        </RevealOnScroll>

        {/* 5. Direct Entry */}
        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-extrabold text-navy">5. Direct Entry</h2>
            {!isDeMissing ? (
              <p className="text-sm text-charcoal leading-relaxed">{prog.direct_entry_text}</p>
            ) : (
              <span className="ap-badge-neutral">Check directly with the institution</span>
            )}
          </section>
        </RevealOnScroll>

        {/* 6. Institution-Specific Considerations & Screening */}
        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-navy">
              6. Institution-specific considerations &amp; screening
            </h2>
            {prog.special_considerations_text ? (
              <div className="p-4 rounded-xl bg-burgundy-tint/50 border border-burgundy/20 text-sm text-charcoal space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-burgundy uppercase">
                  <Sparkles className="w-3.5 h-3.5" /> Special Notes for {prog.institution_code}
                </div>
                <p className="whitespace-pre-line leading-relaxed">
                  {prog.special_considerations_text}
                </p>
              </div>
            ) : (
              <span className="ap-badge-burgundy">
                Post-UTME screening &amp; extra conditions: check directly with the institution
              </span>
            )}
            {prog.additional_notes && (
              <p className="text-sm text-charcoal">{prog.additional_notes}</p>
            )}
          </section>
        </RevealOnScroll>

        {/* 7. Important Notes */}
        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-extrabold text-navy flex items-center gap-2">
              <Info className="w-5 h-5 text-burgundy" /> 7. Important notes
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              This page lists subject requirements for{" "}
              <strong className="text-charcoal">{prog.institution_name}</strong> only. Requirements
              differ between institutions and may be updated for new academic sessions. Tertiary
              Guide is a course discovery and subject combination guide — not an admission decision
              or eligibility assessment.
            </p>
          </section>
        </RevealOnScroll>
      </div>
    </div>
  );
}
