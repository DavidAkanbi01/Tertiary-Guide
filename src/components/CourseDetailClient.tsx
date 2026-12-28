"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  GitCompareArrows,
  Search,
  Sparkles,
  Trophy,
  Clock,
  Briefcase,
  TrendingUp,
} from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { RevealOnScroll } from "./RevealOnScroll";

interface CourseProgrammeItem {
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
  has_institution_override: boolean;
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
}

interface Props {
  course: {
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
  };
  programmes: CourseProgrammeItem[];
  availableStates: string[];
  relatedCourses: Array<{ id: number; name: string; slug: string; institution_count: number }>;
}

export function CourseDetailClient({
  course,
  programmes,
  availableStates,
  relatedCourses,
}: Props) {
  const { isCourseSaved, toggleSavedCourse, compareIds, toggleCompareId } = useShortlist();
  const [ownership, setOwnership] = useState("all");
  const [institutionType, setInstitutionType] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [rankedOnly, setRankedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  const saved = isCourseSaved(course.id);
  const rankedCount = programmes.filter((p) => p.course_rank !== null).length;

  const filtered = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return programmes.filter((p) => {
      if (rankedOnly && p.course_rank === null) return false;
      if (ownership !== "all" && p.ownership !== ownership) return false;
      if (institutionType !== "all" && p.institution_type !== institutionType) return false;
      if (stateFilter !== "all" && p.state !== stateFilter) return false;
      if (
        q &&
        !p.institution_name.toLowerCase().includes(q) &&
        !p.institution_code.toLowerCase().includes(q) &&
        !p.state.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [programmes, ownership, institutionType, stateFilter, schoolSearch, rankedOnly]);

  const overrideCount = programmes.filter((p) => p.has_institution_override).length;

  return (
    <div>
      {/* Navy Course Banner */}
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Explore Courses
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-white/75 mb-1">
                I know what I want to study · {course.faculty_name}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold">{course.name}</h1>
              {course.aliases.length > 0 && (
                <p className="text-xs sm:text-sm text-white/75 mt-1.5">
                  Also known as: {course.aliases.join(", ")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  toggleSavedCourse({ id: course.id, name: course.name, slug: course.slug })
                }
                className="ap-cta-light ap-pill-interactive inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white text-navy text-sm font-bold hover:bg-navy-tint"
              >
                {saved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 text-burgundy" /> Saved to shortlist
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" /> Save course
                  </>
                )}
              </button>
              {programmes.length >= 2 && (
                <Link
                  href={`/compare?ids=${programmes
                    .slice(0, 3)
                    .map((p) => p.id)
                    .join(",")}`}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-burgundy text-white text-sm font-bold hover:bg-burgundy-hover transition-colors"
                >
                  <GitCompareArrows className="w-4 h-4" /> Compare top schools
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Course Snapshot Card */}
        {(course.overview_summary ||
          course.duration_years ||
          course.competitiveness_level ||
          course.career_opportunities) && (
          <div className="ap-card p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted mr-1">
                Course Snapshot
              </span>
              {course.duration_years && (
                <span className="ap-badge-navy text-xs">
                  <Clock className="w-3.5 h-3.5" /> {course.duration_years}
                </span>
              )}
              {course.competitiveness_level && (
                <span className="ap-badge-burgundy text-xs">
                  <TrendingUp className="w-3.5 h-3.5" /> Competitiveness:{" "}
                  {course.competitiveness_level}
                </span>
              )}
              {rankedCount > 0 && (
                <span className="ap-badge-navy text-xs">
                  <Trophy className="w-3.5 h-3.5" /> {rankedCount} top-ranked school
                  {rankedCount === 1 ? "" : "s"} highlighted
                </span>
              )}
            </div>
            {course.overview_summary && (
              <p className="text-sm text-charcoal leading-relaxed">{course.overview_summary}</p>
            )}
            {course.career_opportunities && (
              <p className="text-xs sm:text-sm text-muted flex items-start gap-2">
                <Briefcase className="w-4 h-4 text-navy shrink-0 mt-0.5" />
                <span>
                  <strong className="text-charcoal">Job opportunities in Nigeria:</strong>{" "}
                  {course.career_opportunities}
                </span>
              </p>
            )}
          </div>
        )}

        {/* Institutional variation notice */}
        <div className="rounded-2xl bg-burgundy-tint/70 border border-burgundy/20 px-4 py-3 text-xs sm:text-sm text-burgundy">
          <strong>Requirements vary by institution.</strong> Each card below shows that
          institution&apos;s own UTME subjects and O&apos;Level requirements
          {overrideCount > 0
            ? ` (${overrideCount} school${overrideCount === 1 ? "" : "s"} list specific waiver or subject variations).`
            : "."}
          {rankedCount > 0 &&
            " Rankings reflect national reputation, accreditation pedigree, and admissions demand for guidance — always confirm current requirements with the school."}
        </div>

        {/* Filter Bar matching Course search results.png */}
        <div className="ap-card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={schoolSearch}
                onChange={(e) => {
                  setSchoolSearch(e.target.value);
                  setVisibleCount(24);
                }}
                placeholder="Filter by institution name, code, or state..."
                className="ap-input w-full pl-10"
              />
            </div>
            <div className="md:col-span-4">
              <select
                aria-label="Filter by state"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setVisibleCount(24);
                }}
                className="ap-input w-full"
              >
                <option value="all">Any state ({availableStates.length} states)</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by institution type"
                value={institutionType}
                onChange={(e) => {
                  setInstitutionType(e.target.value);
                  setVisibleCount(24);
                }}
                className="ap-input w-full"
              >
                <option value="all">All institution types</option>
                <option value="University">Universities</option>
                <option value="Polytechnic">Polytechnics</option>
                <option value="Monotechnic">Monotechnics</option>
                <option value="College of Education">Colleges of Education</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {["all", "Federal", "State", "Private"].map((own) => (
              <button
                key={own}
                type="button"
                onClick={() => {
                  setOwnership(own);
                  setVisibleCount(24);
                }}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition-colors ${
                  ownership === own
                    ? "bg-navy text-white"
                    : "bg-ground text-charcoal hover:bg-navy-tint/60"
                }`}
              >
                {own === "all" ? "All ownership" : own}
              </button>
            ))}
            {rankedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRankedOnly((prev) => !prev);
                  setVisibleCount(24);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition-colors ${
                  rankedOnly
                    ? "bg-burgundy text-white"
                    : "bg-burgundy-tint text-burgundy hover:bg-burgundy hover:text-white"
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                Top Ranked Only ({rankedCount})
              </button>
            )}
          </div>
        </div>

        {/* Count Heading */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-navy">
            {filtered.length}{" "}
            {filtered.length === 1 ? "institution offers" : "institutions offer"} {course.name}
          </h2>
          {compareIds.length > 0 && (
            <Link
              href={`/compare?ids=${compareIds.join(",")}`}
              className="text-sm font-bold text-burgundy hover:underline"
            >
              Compare selected ({compareIds.length}) →
            </Link>
          )}
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="ap-card p-8 text-center space-y-3">
            <h3 className="font-bold text-navy">No institutions match these filters</h3>
            <p className="text-sm text-muted">
              Clear a filter or search a related course to see more options.
            </p>
            <button
              type="button"
              onClick={() => {
                setOwnership("all");
                setInstitutionType("all");
                setStateFilter("all");
                setSchoolSearch("");
                setRankedOnly(false);
              }}
              className="ap-btn-outline text-sm"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.slice(0, visibleCount).map((p, idx) => {
                const isSelectedCompare = compareIds.includes(p.id);
                return (
                  <RevealOnScroll key={p.id} delayMs={(idx % 4) * 55}>
                    <div className="ap-card p-5 h-full flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/institutions/${p.institution_slug}`}
                            className="text-base sm:text-lg font-extrabold text-navy hover:text-burgundy transition-colors"
                          >
                            {p.institution_name}
                          </Link>
                          <div className="text-xs text-muted mt-0.5">
                            {p.ownership} · {p.state} · {p.institution_type} · {p.qualification}
                          </div>
                        </div>
                        {p.course_rank !== null && (
                          <span className="ap-badge-burgundy text-xs shrink-0 whitespace-nowrap">
                            <Trophy className="w-3 h-3" /> #{p.course_rank} Top Ranked
                          </span>
                        )}
                      </div>

                      {p.ranking_note && (
                        <p className="text-xs text-navy/85 font-medium">{p.ranking_note}</p>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {p.competitiveness_tier && (
                          <span
                            className={`text-xs ${
                              p.competitiveness_tier === "Very Competitive"
                                ? "ap-badge-burgundy"
                                : "ap-badge-neutral"
                            }`}
                          >
                            {p.competitiveness_tier}
                          </span>
                        )}
                        {p.cutoff_mark ? (
                          <span className="ap-badge-navy text-xs">
                            UTME cut-off {p.cutoff_mark} (info only)
                          </span>
                        ) : (
                          <span className="ap-badge-neutral text-xs">
                            Cut-off: check institution
                          </span>
                        )}
                        {p.olevel_min_credits && (
                          <span className="ap-badge-navy text-xs">
                            {p.olevel_min_credits} credits
                          </span>
                        )}
                        {p.has_institution_override && (
                          <span className="ap-badge-burgundy text-xs">
                            <Sparkles className="w-3 h-3" /> Institution-specific notes
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-charcoal line-clamp-2">
                        <strong className="text-navy">UTME:</strong> Use of English +{" "}
                        {p.utme_subjects_text}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <Link
                        href={`/programmes/${p.id}`}
                        className="ap-btn-outline flex-1 text-sm"
                      >
                        View requirements
                      </Link>
                      <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-border cursor-pointer hover:bg-ground text-sm font-semibold text-charcoal select-none">
                        <input
                          type="checkbox"
                          checked={isSelectedCompare}
                          onChange={() => toggleCompareId(p.id)}
                          className="w-4 h-4 accent-navy rounded"
                        />
                        Compare
                      </label>
                    </div>
                    </div>
                  </RevealOnScroll>
                );
              })}
            </div>

            {filtered.length > visibleCount && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 24)}
                  className="ap-btn-outline"
                >
                  Show more institutions ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}

        {/* Related Courses */}
        {relatedCourses.length > 0 && (
          <div className="pt-6 border-t border-border">
            <h3 className="text-base font-bold text-navy mb-3">
              Related courses in {course.faculty_name}
            </h3>
            <div className="flex flex-wrap gap-2">
              {relatedCourses.map((rc) => (
                <Link
                  key={rc.id}
                  href={`/courses/${rc.slug}`}
                  className="px-3.5 py-2 rounded-full bg-white border border-border text-sm font-semibold text-navy hover:border-navy"
                >
                  {rc.name} <span className="text-xs text-muted">({rc.institution_count})</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
