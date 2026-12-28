"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  GitCompareArrows,
  X,
  ArrowRight,
  Bookmark,
  Plus,
  Search,
  Trophy,
} from "lucide-react";
import type { ProgrammeDetail, CompareOptionItem } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";

interface Props {
  initialProgrammes: ProgrammeDetail[];
  popularCourses: Array<{ name: string; slug: string; institution_count: number }>;
}

const MAX_COMPARE = 4;

export function CompareSchoolsClient({ initialProgrammes, popularCourses }: Props) {
  const { compareIds, setCompareIds, clearCompare, toggleSavedInstitution, showToast } =
    useShortlist();
  const [programmes, setProgrammes] = useState<ProgrammeDetail[]>(initialProgrammes);
  const [loading, setLoading] = useState(false);

  // Add-school picker state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [options, setOptions] = useState<CompareOptionItem[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const activeCourseSlug = programmes[0]?.course_slug || "";
  const activeCourseName = programmes[0]?.course_name || "";

  // Sync URL cleanly whenever user adds/removes schools
  function syncUrlIds(ids: number[]) {
    if (typeof window === "undefined") return;
    const url = ids.length > 0 ? `/compare?ids=${ids.join(",")}` : "/compare";
    window.history.replaceState(null, "", url);
  }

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

  // Load candidate schools to compare with (same course by default when >= 1 selected, else searchable)
  useEffect(() => {
    const shouldFetch = pickerOpen || programmes.length === 0 || programmes.length < MAX_COMPARE;
    if (!shouldFetch) return;
    let active = true;
    const timer = setTimeout(() => {
      setOptionsLoading(true);
      const sp = new URLSearchParams({
        mode: "options",
        limit: "24",
      });
      if (activeCourseSlug && !pickerQuery.trim().includes(":")) {
        sp.set("courseSlug", activeCourseSlug);
      }
      if (pickerQuery.trim()) {
        sp.set("q", pickerQuery.trim());
      }
      if (programmes.length > 0) {
        sp.set("excludeIds", programmes.map((p) => p.id).join(","));
      }
      fetch(`/api/compare?${sp.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          if (active) setOptions(d.options || []);
        })
        .catch(() => {
          if (active) setOptions([]);
        })
        .finally(() => {
          if (active) setOptionsLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeCourseSlug, pickerQuery, programmes, pickerOpen]);

  async function addSchoolById(id: number) {
    if (programmes.some((p) => p.id === id) || programmes.length >= MAX_COMPARE) return;
    const nextIds = [...programmes.map((p) => p.id), id];
    setLoading(true);
    try {
      const res = await fetch(`/api/compare?ids=${nextIds.join(",")}`);
      const data = await res.json();
      const loaded: ProgrammeDetail[] = data.programmes || [];
      setProgrammes(loaded);
      setCompareIds(loaded.map((p) => p.id));
      syncUrlIds(loaded.map((p) => p.id));
      setPickerQuery("");
      if (loaded.length >= MAX_COMPARE) setPickerOpen(false);
      showToast("Added school to comparison");
    } finally {
      setLoading(false);
    }
  }

  function removeSchool(id: number) {
    const next = programmes.filter((p) => p.id !== id);
    const nextIds = next.map((p) => p.id);
    setProgrammes(next);
    setCompareIds(nextIds);
    syncUrlIds(nextIds);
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

  const quickAddRanked = useMemo(
    () => options.filter((o) => o.course_rank !== null).slice(0, 4),
    [options]
  );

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
            label: "National course rank",
            differs: valuesDiffer(
              programmes.map((p) => (p.course_rank ? `#${p.course_rank}` : "unranked"))
            ),
            values: programmes.map((p) =>
              p.course_rank ? (
                <div key={`rk-${p.id}`} className="space-y-1">
                  <span className="ap-badge-burgundy text-xs">
                    <Trophy className="w-3 h-3" /> #{p.course_rank} Top Ranked
                  </span>
                  {p.ranking_note && (
                    <div className="text-[11px] text-muted leading-snug">{p.ranking_note}</div>
                  )}
                </div>
              ) : (
                <span key={`rk-${p.id}`} className="text-xs text-muted">
                  Not in national top 10
                </span>
              )
            ),
          },
          {
            label: "Competitiveness",
            differs: valuesDiffer(programmes.map((p) => p.competitiveness_tier || "unknown")),
            values: programmes.map((p) =>
              p.competitiveness_tier ? (
                <span
                  key={`comp-${p.id}`}
                  className={`text-xs ${
                    p.competitiveness_tier === "Very Competitive"
                      ? "ap-badge-burgundy"
                      : "ap-badge-navy"
                  }`}
                >
                  {p.competitiveness_tier}
                </span>
              ) : (
                <span key={`comp-${p.id}`} className="text-xs text-muted">
                  Check institution
                </span>
              )
            ),
          },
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
                  Check with institution
                </span>
              )
            ),
          },
          {
            label: "Direct Entry",
            differs: valuesDiffer(programmes.map((p) => p.direct_entry_text)),
            values: programmes.map((p) => (
              <div key={`de-${p.id}`} className="text-xs leading-relaxed">
                {p.direct_entry_text &&
                p.direct_entry_text !== "Not in supplied documents"
                  ? p.direct_entry_text
                  : "Check with institution"}
              </div>
            )),
          },
          {
            label: "Institution-specific notes",
            differs: valuesDiffer(programmes.map((p) => p.special_considerations_text || "none")),
            values: programmes.map((p) =>
              p.special_considerations_text ? (
                <div key={`sp-${p.id}`} className="text-xs leading-relaxed text-burgundy">
                  {p.special_considerations_text.slice(0, 260)}
                  {p.special_considerations_text.length > 260 ? "..." : ""}
                </div>
              ) : (
                <span key={`sp-${p.id}`} className="text-xs text-muted">
                  None specified
                </span>
              )
            ),
          },
        ]
      : [];

  return (
    <div>
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Side-by-side institutional requirements
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Compare Schools</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            Compare up to {MAX_COMPARE} institutions side by side for course rank, competitiveness,
            UTME combinations, O&apos;Level subjects, and cut-off reference marks.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Inline School Picker when empty OR when user can still add another school */}
        {programmes.length === 0 && !loading && (
          <div className="ap-card p-5 sm:p-7 space-y-5">
            <div className="flex items-start gap-3">
              <GitCompareArrows className="w-7 h-7 text-burgundy shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xl font-extrabold text-navy">
                  Pick a school &amp; course to start comparing
                </h2>
                <p className="text-sm text-muted mt-1">
                  Search any school or course below to add it right away, or open one of these
                  popular courses:
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Search school or course, e.g. UI Medicine, ABU Law, UNILAG Computer Science..."
                className="ap-input w-full pl-10"
              />
            </div>

            {optionsLoading ? (
              <div className="text-xs text-muted">Searching institutions...</div>
            ) : (
              options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {options.slice(0, 12).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => addSchoolById(opt.id)}
                      className="text-left p-3 rounded-xl border border-border bg-ground hover:border-navy hover:bg-navy-tint/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-burgundy truncate">
                            {opt.course_name}
                          </div>
                          <div className="text-sm font-bold text-navy truncate">
                            {opt.institution_name}
                          </div>
                          <div className="text-[11px] text-muted">
                            {opt.ownership} · {opt.state}
                          </div>
                        </div>
                        <Plus className="w-4 h-4 text-navy shrink-0 mt-1" />
                      </div>
                    </button>
                  ))}
                </div>
              )
            )}

            <div className="pt-2 border-t border-border">
              <div className="text-xs font-bold uppercase tracking-wider text-muted mb-2.5">
                Popular courses
              </div>
              <div className="flex flex-wrap gap-2">
                {popularCourses.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/courses/${c.slug}`}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-full bg-ground border border-border text-xs sm:text-sm font-semibold text-navy hover:border-navy"
                  >
                    {c.name} <span className="text-xs text-muted">({c.institution_count})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {programmes.length > 0 && (
          <>
            {/* Add Another School to Compare Bar */}
            {programmes.length < MAX_COMPARE && (
              <div className="ap-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-navy inline-flex items-center gap-2">
                      <Plus className="w-4 h-4 text-burgundy" />
                      Add another school to compare ({programmes.length}/{MAX_COMPARE} selected)
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      Showing other schools offering{" "}
                      <strong className="text-charcoal">{activeCourseName}</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickerOpen((o) => !o)}
                    className="ap-btn-outline text-xs min-h-[36px] px-3"
                  >
                    {pickerOpen ? "Hide search" : "Search all schools"}
                  </button>
                </div>

                {/* Quick-add chips for top-ranked schools */}
                {quickAddRanked.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Quick add top-ranked:
                    </span>
                    {quickAddRanked.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => addSchoolById(opt.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-burgundy-tint/70 border border-burgundy/25 text-burgundy text-xs font-semibold hover:bg-burgundy hover:text-white transition-colors cursor-pointer"
                      >
                        <Trophy className="w-3 h-3" />#{opt.course_rank} {opt.institution_code}
                        <Plus className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Always-visible compact dropdown/search picker */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pickerQuery}
                      onFocus={() => setPickerOpen(true)}
                      onChange={(e) => {
                        setPickerQuery(e.target.value);
                        setPickerOpen(true);
                      }}
                      placeholder={`Search another school offering ${activeCourseName} (e.g. UNILAG, ABU, OAU, UI)...`}
                      className="ap-input w-full pl-10 text-sm"
                    />
                  </div>

                  {pickerOpen && (
                    <div className="rounded-xl border border-border bg-ground p-2.5 max-h-56 overflow-y-auto space-y-1.5">
                      {optionsLoading ? (
                        <div className="p-2 text-xs text-muted">Loading schools...</div>
                      ) : options.length === 0 ? (
                        <div className="p-2 text-xs text-muted">
                          No matching schools found. Try a different name or state.
                        </div>
                      ) : (
                        options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => addSchoolById(opt.id)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-white border border-border hover:border-navy flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-navy truncate">
                                {opt.institution_name}
                              </div>
                              <div className="text-xs text-muted">
                                {opt.ownership} · {opt.state}
                                {opt.course_rank ? ` · #${opt.course_rank} Top Ranked` : ""}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-burgundy shrink-0">
                              <Plus className="w-3.5 h-3.5" /> Add
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm text-charcoal">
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
                    syncUrlIds([]);
                  }}
                  className="text-xs font-semibold text-burgundy hover:underline px-2 cursor-pointer"
                >
                  Clear comparison
                </button>
              </div>
            </div>

            {loading ? (
              <div className="ap-card p-8 text-center text-sm text-muted">
                Updating comparison...
              </div>
            ) : (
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
                              className="p-1.5 rounded-lg hover:bg-white text-muted hover:text-burgundy shrink-0 cursor-pointer"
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
