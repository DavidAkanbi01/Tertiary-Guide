"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { VerificationBadge } from "./VerificationBadge";
import { RevealOnScroll } from "./RevealOnScroll";

interface Props {
  institution: {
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
  };
  programmes: Array<{
    id: number;
    published_title: string;
    faculty_name: string;
    qualification: string;
    academic_session: string;
    utme_subjects_text: string;
    olevel_summary_text: string;
    olevel_min_credits: number | null;
    cutoff_mark: number | null;
    has_institution_override: boolean;
    verification_status: string;
    course_name: string;
    course_slug: string;
    source_filename: string;
  }>;
}

export function InstitutionDetailClient({ institution, programmes }: Props) {
  const { isInstitutionSaved, toggleSavedInstitution } = useShortlist();
  const [q, setQ] = useState("");
  const [faculty, setFaculty] = useState("all");

  const saved = isInstitutionSaved(institution.id);

  const faculties = useMemo(
    () => Array.from(new Set(programmes.map((p) => p.faculty_name))).sort(),
    [programmes]
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return programmes.filter((p) => {
      if (faculty !== "all" && p.faculty_name !== faculty) return false;
      if (
        term &&
        !p.course_name.toLowerCase().includes(term) &&
        !p.published_title.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [programmes, q, faculty]);

  return (
    <div>
      <div className="bg-navy text-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Link
            href="/institutions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Institutions Directory
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                <span>{institution.ownership}</span>
                <span>·</span>
                <span>{institution.institution_type}</span>
                <span>·</span>
                <span className="font-mono">Code: {institution.code}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold">{institution.name}</h1>
              <p className="text-sm text-white/80 inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                {institution.location || institution.state}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {institution.website && (
                <a
                  href={institution.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white/15 border border-white/25 text-white text-sm font-semibold hover:bg-white/25"
                >
                  Official website <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  toggleSavedInstitution({
                    id: institution.id,
                    name: institution.name,
                    slug: institution.slug,
                    state: institution.state,
                    institution_type: institution.institution_type,
                  })
                }
                className="ap-cta-light ap-pill-interactive inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white text-navy text-sm font-bold hover:bg-navy-tint"
              >
                {saved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 text-burgundy" /> Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" /> Save institution
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="ap-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${programmes.length} courses offered at ${institution.name}...`}
              className="ap-input w-full pl-10"
            />
          </div>
          <div className="md:col-span-5">
            <select
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              className="ap-input w-full"
            >
              <option value="all">All faculties ({faculties.length})</option>
              {faculties.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <h2 className="text-lg font-extrabold text-navy">
          Documented programmes ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <div className="ap-card p-8 text-center text-sm text-muted">
            No courses found for this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((p, idx) => (
              <RevealOnScroll key={p.id} delayMs={(idx % 4) * 50}>
                <div className="ap-card p-5 h-full flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/programmes/${p.id}`}
                        className="text-base font-extrabold text-navy hover:text-burgundy"
                      >
                        {p.course_name}
                      </Link>
                      <div className="text-xs text-muted">
                        {p.faculty_name} · {p.qualification} · Session: {p.academic_session}
                      </div>
                    </div>
                    <VerificationBadge status={p.verification_status} />
                  </div>

                  {p.has_institution_override && (
                    <span className="ap-badge-burgundy text-xs">
                      <Sparkles className="w-3 h-3" /> Institution-specific considerations
                    </span>
                  )}

                  <p className="text-xs text-charcoal line-clamp-2">
                    <strong className="text-navy">UTME:</strong> Use of English +{" "}
                    {p.utme_subjects_text}
                  </p>
                  <p className="text-xs text-muted line-clamp-2">
                    <strong className="text-charcoal">O&apos;Level:</strong> {p.olevel_summary_text}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                  <span className="text-xs text-muted">Source: {p.source_filename}</span>
                  <Link
                    href={`/programmes/${p.id}`}
                    className="text-sm font-bold text-navy hover:text-burgundy"
                  >
                    View requirements →
                  </Link>
                </div>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
