"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GitCompareArrows, X, ArrowRight, Bookmark } from "lucide-react";
import type { ProgrammeDetail } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";
import { VerificationBadge } from "./VerificationBadge";

interface Props {
  initialProgrammes: ProgrammeDetail[];
  popularCourses: Array<{ name: string; slug: string; institution_count: number }>;
}

export function CompareSchoolsClient({ initialProgrammes, popularCourses }: Props) {
  const { compareIds, toggleCompareId, clearCompare, toggleSavedInstitution, showToast } =
    useShortlist();
  const [programmes, setProgrammes] = useState<ProgrammeDetail[]>(initialProgrammes);
  const [loading, setLoading] = useState(false);

  // If URL had no ?ids= but context has compareIds, load those automatically
  useEffect(() => {
    if (initialProgrammes.length > 0) {
      setProgrammes(initialProgrammes);
      return;
    }
    if (compareIds.length === 0) {
      setProgrammes([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/compare?ids=${compareIds.join(",")}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setProgrammes(d.programmes || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialProgrammes, compareIds]);

  function removeSchool(id: number) {
    setProgrammes((prev) => prev.filter((p) => p.id !== id));
    if (compareIds.includes(id)) toggleCompareId(id);
  }

  function saveAllToShortlist() {
    for (const p of programmes) {
      toggleSavedInstitution({
        id: p.institution_id,
        name: p.institution_name,
        slug: p.institution_slug,
        state: p.state,
        institution_type: p.institution_type,
      });
    }
    showToast("Saved shortlist");
  }

  const valuesDiffer = (vals: string[]) => {
    const normalized = vals.map((v) => v.trim().toLowerCase());
    return new Set(normalized).size > 1;
  };

  const rows: Array<{
    label: string;
    differs: boolean;
    values: Array<React.ReactNode>;
  }> =
    programmes.length > 0
      ? [
          {
            label: "Ownership & Type",
            differs: valuesDiffer(programmes.map((p) => `${p.ownership} ${p.institution_type}`)),
            values: programmes.map((p) => `${p.ownership} ${p.institution_type}`),
          },
          {
            label: "Location / State",
            differs: valuesDiffer(programmes.map((p) => p.state)),
            values: programmes.map((p) => p.state),
          },
          {
            label: "Qualification",
            differs: valuesDiffer(programmes.map((p) => p.qualification || p.programme_type)),
            values: programmes.map((p) => p.qualification || p.programme_type),
          },
          {
            label: "UTME subjects",
            differs: valuesDiffer(programmes.map((p) => p.utme_subjects_text)),
            values: programmes.map((p) => (
              <div key={`u-${p.id}`} className="text-xs leading-relaxed">
                <strong className="text-navy">Use of English</strong> + {p.utme_subjects_text}
              </div>
            )),
          },
          {
            label: "O'Level requirements",
            differs: valuesDiffer(programmes.map((p) => p.olevel_summary_text)),
            values: programmes.map((p) => (
              <div key={`o-${p.id}`} className="text-xs leading-relaxed">
                {p.olevel_summary_text}
              </div>
            )),
          },
          {
            label: "Required credits & sittings",
            differs: valuesDiffer(
              programmes.map(
                (p) => `${p.olevel_min_credits ?? "?"}-${p.olevel_max_sittings ?? "?"}`
              )
            ),
            values: programmes.map((p) => (
              <div key={`cs-${p.id}`} className="text-xs space-y-1">
                <div>
                  {p.olevel_min_credits
                    ? `${p.olevel_min_credits} credits (C6+)`
                    : "Not specified"}
                </div>
                <div className="text-muted">
                  {p.olevel_max_sittings
                    ? `Max ${p.olevel_max_sittings} sitting(s)`
                    : "Sittings: check institution"}
                </div>
              </div>
            )),
          },
          {
            label: "Cut-off (info only)",
            differs: valuesDiffer(programmes.map((p) => String(p.cutoff_mark ?? "none"))),
            values: programmes.map((p) =>
              p.cutoff_mark ? (
                <span key={`co-${p.id}`} className="font-bold text-navy">
                  {p.cutoff_mark}
                </span>
              ) : (
                <span key={`co-${p.id}`} className="text-muted text-xs">
                  Not in supplied documents
                </span>
              )
            ),
          },
          {
            label: "Direct Entry",
            differs: valuesDiffer(programmes.map((p) => p.direct_entry_text)),
            values: programmes.map((p) => (
              <div key={`de-${p.id}`} className="text-xs leading-relaxed">
                {p.direct_entry_text}
              </div>
            )),
          },
          {
            label: "Institution-specific remarks",
            differs: valuesDiffer(programmes.map((p) => p.special_considerations_text || "none")),
            values: programmes.map((p) =>
              p.special_considerations_text ? (
                <div key={`sp-${p.id}`} className="text-xs leading-relaxed text-burgundy">
                  {p.special_considerations_text.slice(0, 260)}
                  {p.special_considerations_text.length > 260 ? "..." : ""}
                </div>
              ) : (
                <span key={`sp-${p.id}`} className="text-xs text-muted">
                  None listed in brochure
                </span>
              )
            ),
          },
          {
            label: "Source & verification",
            differs: valuesDiffer(
              programmes.map((p) => `${p.source_filename}-${p.verification_status}`)
            ),
            values: programmes.map((p) => (
              <div key={`src-${p.id}`} className="space-y-1.5">
                <VerificationBadge status={p.verification_status} />
                <div className="text-xs text-muted">
                  {p.source_filename}
                  {p.source_page ? ` (p.${p.source_page})` : ""}
                </div>
                <div className="text-xs text-muted">Session: {p.academic_session}</div>
              </div>
            )),
          },
        ]
      : [];

  return (
    <div>
      <div className="bg-navy text-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Side-by-side institutional requirements
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">Compare Schools</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            Two universities offering the same course can document different UTME combinations,
            O&apos;Level subjects, or Direct Entry conditions. Differences are marked clearly below.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {loading && (
          <div className="ap-card p-8 text-center text-sm text-muted">Loading comparison...</div>
        )}

        {!loading && programmes.length === 0 && (
          <div className="ap-card p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <GitCompareArrows className="w-7 h-7 text-burgundy shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xl font-extrabold text-navy">
                  Choose a course to compare institutions
                </h2>
                <p className="text-sm text-muted mt-1">
                  Open any course page and check the <strong>Compare</strong> box on 2 to 4 schools,
                  or jump straight into one of these popular courses:
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {popularCourses.map((c) => (
                <Link
                  key={c.slug}
                  href={`/courses/${c.slug}`}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full bg-ground border border-border text-sm font-semibold text-navy hover:border-navy"
                >
                  {c.name} <span className="text-xs text-muted">({c.institution_count})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {!loading && programmes.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm text-charcoal">
                <span className="ap-badge-burgundy">Differs</span>
                <span>marks rows where the selected schools disagree.</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={saveAllToShortlist}
                  className="ap-btn-outline text-xs min-h-[38px] px-3.5"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Save shortlist
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearCompare();
                    setProgrammes([]);
                  }}
                  className="text-xs font-semibold text-burgundy hover:underline px-2"
                >
                  Clear comparison
                </button>
              </div>
            </div>

            <div className="ap-card overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border bg-ground/70">
                    <th className="p-4 text-left text-xs font-bold uppercase tracking-wider text-muted w-48 align-top">
                      Requirement field
                    </th>
                    {programmes.map((p) => (
                      <th key={p.id} className="p-4 text-left align-top min-w-[210px]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-burgundy">
                              {p.course_name}
                            </div>
                            <Link
                              href={`/programmes/${p.id}`}
                              className="text-base font-extrabold text-navy hover:underline"
                            >
                              {p.institution_name}
                            </Link>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeSchool(p.id)}
                            aria-label={`Remove ${p.institution_name}`}
                            className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-burgundy shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.label} className={row.differs ? "bg-burgundy-tint/15" : ""}>
                      <td className="p-4 align-top font-bold text-navy">
                        <div>{row.label}</div>
                        {row.differs && (
                          <span className="ap-badge-burgundy text-[11px] mt-1.5">Differs</span>
                        )}
                      </td>
                      {row.values.map((val, idx) => (
                        <td key={idx} className="p-4 align-top text-charcoal">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className="p-4 font-bold text-navy">Full detail</td>
                    {programmes.map((p) => (
                      <td key={`link-${p.id}`} className="p-4">
                        <Link
                          href={`/programmes/${p.id}`}
                          className="ap-btn-primary text-xs w-full min-h-[40px]"
                        >
                          View full requirements
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
