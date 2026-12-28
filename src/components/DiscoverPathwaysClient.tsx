"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  X,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
  GitCompareArrows,
} from "lucide-react";
import { OLEVEL_GRADES, type MatchingResult } from "@/lib/matching";
import { useShortlist } from "./ShortlistContext";
import { RevealOnScroll } from "./RevealOnScroll";

interface SubjectOption {
  id: number;
  name: string;
  category: string;
}

interface EntryRow {
  uid: string;
  subject: string;
  grade: string;
  sitting: 1 | 2;
}

const EXAM_TYPES = ["WAEC", "NECO", "NABTEB", "TC II", "Other"];
const EXAM_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export function DiscoverPathwaysClient({ subjectOptions }: { subjectOptions: SubjectOption[] }) {
  const { savedProfile, saveLocalProfile, setCompareIds } = useShortlist();

  const [examType, setExamType] = useState("WAEC");
  const [examYear, setExamYear] = useState(2025);
  const [hasSecondSitting, setHasSecondSitting] = useState(false);
  const [secondExamType, setSecondExamType] = useState("NECO");
  const [institutionType, setInstitutionType] = useState("all");

  const [rows, setRows] = useState<EntryRow[]>([
    { uid: "r1", subject: "English Language", grade: "B3", sitting: 1 },
    { uid: "r2", subject: "Mathematics", grade: "C4", sitting: 1 },
    { uid: "r3", subject: "Physics", grade: "B2", sitting: 1 },
    { uid: "r4", subject: "Chemistry", grade: "C5", sitting: 1 },
    { uid: "r5", subject: "Biology", grade: "C4", sitting: 1 },
  ]);

  const [touchedSubmit, setTouchedSubmit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchingResult | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);

  // Hydrate from previously saved profile if present
  useEffect(() => {
    if (savedProfile && savedProfile.subjects.length > 0) {
      setExamType(savedProfile.examType || "WAEC");
      setExamYear(savedProfile.examYear || 2025);
      if (savedProfile.secondExamType) {
        setHasSecondSitting(true);
        setSecondExamType(savedProfile.secondExamType);
      }
      setRows(
        savedProfile.subjects.map((s) => ({
          uid: uid(),
          subject: s.subject,
          grade: s.grade,
          sitting: s.sitting === 2 ? 2 : 1,
        }))
      );
    }
  }, [savedProfile]);

  // Real-time validation matching Result entry with validation.png
  const validation = useMemo(() => {
    const rowErrors: Record<string, string> = {};
    const seen = new Map<string, number>();

    for (const r of rows) {
      if (!r.subject) {
        rowErrors[r.uid] = "Choose a subject.";
        continue;
      }
      const key = `${r.sitting}:${r.subject.toLowerCase()}`;
      if (seen.has(key)) {
        rowErrors[r.uid] = `${r.subject} is already in your list${
          hasSecondSitting ? ` for sitting ${r.sitting}` : ""
        }.`;
      } else {
        seen.set(key, 1);
      }
      if (!r.grade) {
        rowErrors[r.uid] = `Choose a grade for ${r.subject}.`;
      }
    }

    const messages = Object.values(rowErrors);
    return {
      rowErrors,
      count: messages.length,
      messages,
      isValid: messages.length === 0 && rows.length > 0,
    };
  }, [rows, hasSecondSitting]);

  function applyPreset(preset: "science" | "commercial" | "arts") {
    setResult(null);
    setTouchedSubmit(false);
    if (preset === "science") {
      setRows([
        { uid: uid(), subject: "English Language", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Mathematics", grade: "B2", sitting: 1 },
        { uid: uid(), subject: "Physics", grade: "C4", sitting: 1 },
        { uid: uid(), subject: "Chemistry", grade: "C5", sitting: 1 },
        { uid: uid(), subject: "Biology", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Further Mathematics", grade: "C4", sitting: 1 },
      ]);
    } else if (preset === "commercial") {
      setRows([
        { uid: uid(), subject: "English Language", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Mathematics", grade: "C4", sitting: 1 },
        { uid: uid(), subject: "Economics", grade: "B2", sitting: 1 },
        { uid: uid(), subject: "Financial Accounting", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Commerce", grade: "C4", sitting: 1 },
        { uid: uid(), subject: "Government", grade: "C5", sitting: 1 },
      ]);
    } else {
      setRows([
        { uid: uid(), subject: "English Language", grade: "B2", sitting: 1 },
        { uid: uid(), subject: "Mathematics", grade: "C5", sitting: 1 },
        { uid: uid(), subject: "Literature in English", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Government", grade: "B3", sitting: 1 },
        { uid: uid(), subject: "Christian Religious Studies", grade: "C4", sitting: 1 },
        { uid: uid(), subject: "History", grade: "C4", sitting: 1 },
      ]);
    }
  }

  function addRow(sitting: 1 | 2 = 1) {
    setRows((prev) => [...prev, { uid: uid(), subject: "", grade: "", sitting }]);
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.uid !== id));
  }

  function updateRow(id: string, patch: Partial<EntryRow>) {
    setRows((prev) => prev.map((r) => (r.uid === id ? { ...r, ...patch } : r)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouchedSubmit(true);
    setApiError(null);

    if (!validation.isValid) return;

    setLoading(true);
    const payload = {
      examType,
      examYear,
      secondExamType: hasSecondSitting ? secondExamType : undefined,
      institutionType: institutionType !== "all" ? institutionType : undefined,
      subjects: rows.map((r) => ({
        subject: r.subject,
        grade: r.grade,
        sitting: r.sitting,
      })),
    };

    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || "Could not evaluate your results.");
      } else {
        setResult(data);
        saveLocalProfile({
          examType,
          examYear,
          secondExamType: hasSecondSitting ? secondExamType : undefined,
          subjects: payload.subjects,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      setApiError("We could not load results. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Navy Banner */}
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Help me discover what I can study
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            {result ? "Your possible pathways" : "Discover my pathways"}
          </h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            Enter your WAEC, NECO, or NABTEB subjects and grades. We compare them transparently
            against each institution&apos;s documented O&apos;Level requirements — no scores, no
            predictions, just clear academic options.
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Subject & Grade Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 ap-card p-5 sm:p-6 space-y-5"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-navy">Your O&apos;Level results</h2>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => applyPreset("science")}
                className="px-2.5 py-1 rounded-full bg-ground hover:bg-navy-tint text-navy font-semibold"
              >
                Science sample
              </button>
              <button
                type="button"
                onClick={() => applyPreset("commercial")}
                className="px-2.5 py-1 rounded-full bg-ground hover:bg-navy-tint text-navy font-semibold"
              >
                Commercial
              </button>
              <button
                type="button"
                onClick={() => applyPreset("arts")}
                className="px-2.5 py-1 rounded-full bg-ground hover:bg-navy-tint text-navy font-semibold"
              >
                Arts
              </button>
            </div>
          </div>

          {/* Examination type pills */}
          <div>
            <label className="block text-sm font-bold text-navy mb-2">Examination type</label>
            <div className="flex flex-wrap gap-2">
              {EXAM_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setExamType(t)}
                  className={`min-h-[38px] px-4 rounded-full text-xs font-bold transition-colors ${
                    examType === t
                      ? "bg-navy text-white"
                      : "bg-ground text-charcoal hover:bg-navy-tint"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-navy mb-1">Examination year</label>
              <select
                value={examYear}
                onChange={(e) => setExamYear(Number(e.target.value))}
                className="ap-input w-full"
              >
                {EXAM_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-navy mb-1">Institution type</label>
              <select
                value={institutionType}
                onChange={(e) => setInstitutionType(e.target.value)}
                className="ap-input w-full"
              >
                <option value="all">All institutions</option>
                <option value="University">Universities</option>
                <option value="Polytechnic">Polytechnics</option>
                <option value="Monotechnic">Monotechnics</option>
                <option value="College of Education">Colleges of Education</option>
              </select>
            </div>
          </div>

          {/* Optional Second Sitting */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={hasSecondSitting}
                onChange={(e) => setHasSecondSitting(e.target.checked)}
                className="w-4 h-4 accent-navy"
              />
              Combining two O&apos;Level sittings?
            </label>
            {hasSecondSitting && (
              <select
                aria-label="Second sitting exam type"
                value={secondExamType}
                onChange={(e) => setSecondExamType(e.target.value)}
                className="ap-input min-h-[36px] py-1 text-xs"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    2nd: {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Subjects and Grades List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-navy">Subjects and grades</label>
              <span className="text-xs text-muted">{rows.length} entered</span>
            </div>

            {rows.map((row) => {
              const rowErr = validation.rowErrors[row.uid];
              const showErr = Boolean(rowErr && (touchedSubmit || rowErr.includes("already")));
              return (
                <div key={row.uid} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Subject"
                      value={row.subject}
                      onChange={(e) => updateRow(row.uid, { subject: e.target.value })}
                      className={`ap-input flex-1 min-w-0 text-sm ${
                        showErr && rowErr?.includes("already") ? "border-burgundy" : ""
                      }`}
                    >
                      <option value="">Select subject...</option>
                      {subjectOptions.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Grade"
                      value={row.grade}
                      onChange={(e) => updateRow(row.uid, { grade: e.target.value })}
                      className={`ap-input w-24 text-sm ${
                        showErr && !row.grade ? "border-burgundy ring-1 ring-burgundy/30" : ""
                      }`}
                    >
                      <option value="">Grade</option>
                      {OLEVEL_GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    {hasSecondSitting && (
                      <select
                        aria-label="Sitting"
                        value={row.sitting}
                        onChange={(e) =>
                          updateRow(row.uid, { sitting: Number(e.target.value) as 1 | 2 })
                        }
                        className="ap-input w-16 px-2 text-xs"
                      >
                        <option value={1}>S1</option>
                        <option value={2}>S2</option>
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => removeRow(row.uid)}
                      aria-label={`Remove ${row.subject || "subject"}`}
                      className="min-w-[36px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-muted hover:text-burgundy hover:bg-burgundy-tint/50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {showErr && <p className="text-xs font-semibold text-burgundy pl-1">{rowErr}</p>}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addRow(1)}
              className="ap-btn-outline w-full text-sm mt-2"
            >
              <Plus className="w-4 h-4" /> Add subject
            </button>
          </div>

          {/* Validation Summary Callout matching Result entry with validation.png */}
          {touchedSubmit && !validation.isValid && (
            <div className="rounded-xl bg-burgundy-tint border border-burgundy/30 p-3.5 text-burgundy space-y-1">
              <div className="text-sm font-extrabold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {validation.count} {validation.count === 1 ? "thing" : "things"} to fix before we
                continue
              </div>
              <p className="text-xs leading-relaxed">{validation.messages.join(" ")}</p>
            </div>
          )}

          {apiError && (
            <div className="rounded-xl bg-burgundy-tint border border-burgundy/30 p-3.5 text-sm text-burgundy font-medium">
              {apiError}
            </div>
          )}

          {/* Non-eligibility transparency note */}
          <div className="rounded-xl bg-ground border border-border p-3 text-xs text-muted leading-relaxed">
            Your grades are used only to find courses whose documented O&apos;Level subjects match.
            This is course discovery, not an admission check.
          </div>

          <button type="submit" disabled={loading} className="ap-btn-primary w-full">
            {loading ? "Evaluating documented requirements..." : "Show possible pathways"}
          </button>
        </form>

        {/* RIGHT COLUMN: Explainable Course Pathways Output */}
        <div className="lg:col-span-7 space-y-4">
          {!result && !loading && (
            <div className="space-y-4">
              <div className="ap-card p-5 sm:p-7 space-y-4">
                <span className="ap-badge-navy">Transparent matching</span>
                <h2 className="text-xl font-extrabold text-navy">
                  Enter your subjects and click &ldquo;Show possible pathways&rdquo;
                </h2>
                <p className="text-sm text-muted leading-relaxed">
                  We compare your results against each school&apos;s own O&apos;Level requirements
                  separately rather than assuming one universal rule. For each suggested course, you
                  will see:
                </p>
                <ul className="space-y-2 text-sm text-charcoal">
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-burgundy mt-0.5 shrink-0" />
                    <span>Exactly which of your subjects matched each requirement</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-burgundy mt-0.5 shrink-0" />
                    <span>Any required subjects missing or grades worth reviewing</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-burgundy mt-0.5 shrink-0" />
                    <span>Where institutions offering the same course disagree</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-burgundy mt-0.5 shrink-0" />
                    <span>JAMB / UTME subject combinations for every school</span>
                  </li>
                </ul>
              </div>

              <details className="ap-card p-5 group">
                <summary className="cursor-pointer font-extrabold text-navy text-sm sm:text-base flex items-center justify-between gap-2 list-none">
                  <span>Not sure what to study? Quick Subject-to-Field Guide</span>
                  <ChevronDown className="w-4 h-4 text-burgundy shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="p-3 rounded-xl bg-ground border border-border">
                    <div className="font-bold text-navy mb-1">Medical &amp; Health Sciences</div>
                    <p className="text-muted leading-relaxed">
                      Strong in <strong>Biology, Chemistry, Physics</strong>? Explore Medicine,
                      Nursing, Pharmacy, Medical Lab Science, or Dentistry.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-ground border border-border">
                    <div className="font-bold text-navy mb-1">Engineering &amp; Technology</div>
                    <p className="text-muted leading-relaxed">
                      Strong in <strong>Mathematics, Physics, Further Maths</strong>? Explore
                      Computer Science, Software, Mechanical, Civil, or Electrical Engineering.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-ground border border-border">
                    <div className="font-bold text-navy mb-1">Business &amp; Finance</div>
                    <p className="text-muted leading-relaxed">
                      Strong in <strong>Economics, Accounting, Mathematics</strong>? Explore
                      Accounting, Economics, Banking &amp; Finance, or Business Administration.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-ground border border-border">
                    <div className="font-bold text-navy mb-1">Law, Media &amp; Humanities</div>
                    <p className="text-muted leading-relaxed">
                      Strong in <strong>Literature, Government, History, CRS/IRS</strong>? Explore
                      Law, Mass Communication, International Relations, or Political Science.
                    </p>
                  </div>
                </div>
              </details>
            </div>
          )}

          {loading && (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="ap-card p-6 animate-pulse space-y-3">
                  <div className="h-5 w-1/3 bg-border rounded" />
                  <div className="h-4 w-2/3 bg-border rounded" />
                  <div className="h-12 w-full bg-border rounded" />
                </div>
              ))}
            </div>
          )}

          {result && !loading && (
            <>
              {/* Entered Results Summary Card matching Analysis and recommendations.png */}
              <div className="ap-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-navy">Subjects in your results</h2>
                  <span className="text-xs text-muted">
                    {result.examTypesUsed.join(" + ")} · {examYear} ·{" "}
                    {result.totalCreditsAtC6OrBetter} credit
                    {result.totalCreditsAtC6OrBetter === 1 ? "" : "s"} (C6+)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.normalizedSubjects.map((s) => (
                    <span key={s.subject} className="ap-badge-navy text-xs">
                      {s.subject} {s.grade}
                    </span>
                  ))}
                </div>
                {(() => {
                  const strong = result.normalizedSubjects.filter((s) =>
                    ["A1", "B2", "B3"].includes(s.grade)
                  );
                  if (strong.length === 0) return null;
                  return (
                    <div className="rounded-xl bg-burgundy-tint/55 border border-burgundy/20 px-3.5 py-2.5 text-xs text-charcoal">
                      <strong className="text-burgundy">Your strongest subjects (A1–B3):</strong>{" "}
                      {strong.map((s) => `${s.subject} (${s.grade})`).join(", ")}. Pathways that
                      build directly on these strengths are highlighted below.
                    </div>
                  );
                })()}
                <p className="text-xs text-muted">
                  Evaluated {result.totalProgrammesEvaluated.toLocaleString()} institution-specific
                  programmes. This is course discovery, not an admission check.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-navy">
                  Pathways to explore ({result.pathways.length})
                </h2>
              </div>

              {result.pathways.length === 0 ? (
                <div className="ap-card p-6 space-y-2">
                  <h3 className="font-bold text-navy">No close documented matches yet</h3>
                  <p className="text-sm text-muted">
                    We do not invent alternative combinations to inflate suggestions. Try adding
                    more O&apos;Level subjects (most Nigerian courses document at least 5 credits
                    including English Language and Mathematics) or explore all courses directly.
                  </p>
                  <Link href="/courses" className="ap-btn-outline text-sm mt-2">
                    Explore all courses
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {result.pathways.map((pathway, idx) => {
                    const isExpanded = expandedCourseId === pathway.courseId;
                    const compareSampleIds = pathway.institutionEvaluations
                      .slice(0, 3)
                      .map((e) => e.programmeId);

                    return (
                      <RevealOnScroll key={pathway.courseId} delayMs={Math.min(idx * 55, 220)}>
                        <article className="ap-card p-5 sm:p-6 space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-xl font-extrabold text-navy">
                              {pathway.courseName}
                            </h3>
                            <p className="text-xs text-muted">
                              {pathway.facultyName} · {pathway.totalInstitutionsOffering}{" "}
                              {pathway.totalInstitutionsOffering === 1
                                ? "institution"
                                : "institutions"}{" "}
                              in database
                            </p>
                          </div>
                          <span
                            className={
                              pathway.overallStatus === "subjects_match"
                                ? "ap-badge-navy"
                                : "ap-badge-burgundy"
                            }
                          >
                            {pathway.statusLabel}
                          </span>
                        </div>

                        <div className="space-y-2 text-sm text-charcoal leading-relaxed">
                          <p>
                            <strong className="text-navy">Why suggested:</strong>{" "}
                            {pathway.whySuggested}
                          </p>
                          {pathway.matchingSubjects.length > 0 && (
                            <p>
                              <strong className="text-navy">Matching subjects:</strong>{" "}
                              {pathway.matchingSubjects
                                .map((m) => `${m.subject} ${m.grade}`)
                                .join(", ")}
                            </p>
                          )}
                          {pathway.subjectsToPayAttentionTo.length > 0 && (
                            <p>
                              <strong className="text-burgundy">May be missing:</strong>{" "}
                              {pathway.subjectsToPayAttentionTo.join("; ")}
                            </p>
                          )}
                          {pathway.gradesBelowDocumented.length > 0 && (
                            <p>
                              <strong className="text-burgundy">
                                Grades below documented minimum:
                              </strong>{" "}
                              {pathway.gradesBelowDocumented
                                .map(
                                  (g) =>
                                    `${g.subject} (entered ${g.studentGrade}, documented ${g.documentedMinGrade})`
                                )
                                .join(", ")}
                            </p>
                          )}
                          <p>
                            <strong className="text-navy">JAMB combination:</strong>{" "}
                            {pathway.jambCombinationSummary}
                          </p>
                          <p>
                            <strong className="text-navy">Differences across institutions:</strong>{" "}
                            {pathway.differencesAcrossInstitutions}
                          </p>
                        </div>

                        {pathway.limitations.length > 0 && (
                          <div className="rounded-xl bg-ground border border-border px-3 py-2 text-xs text-muted flex items-start gap-2">
                            <Info className="w-4 h-4 shrink-0 mt-0.5 text-navy" />
                            <span>{pathway.limitations.join(" ")}</span>
                          </div>
                        )}

                        {/* Per-Institution Breakdown Accordion */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCourseId(isExpanded ? null : pathway.courseId)
                          }
                          className="text-xs font-bold text-navy hover:text-burgundy inline-flex items-center gap-1"
                        >
                          {isExpanded ? (
                            <>
                              Hide institution breakdown <ChevronUp className="w-4 h-4" />
                            </>
                          ) : (
                            <>
                              See per-institution breakdown ({pathway.institutionsMatchingCount}{" "}
                              matching, {pathway.institutionsNeedingAttentionCount} with subjects or
                              grades to review) <ChevronDown className="w-4 h-4" />
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <div className="space-y-2 pt-2 border-t border-border max-h-72 overflow-y-auto pr-1">
                            {pathway.institutionEvaluations.slice(0, 15).map((ev) => (
                              <div
                                key={ev.programmeId}
                                className="p-3 rounded-xl bg-ground border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-bold text-navy">
                                    {ev.institutionName}{" "}
                                    <span className="font-normal text-muted">
                                      ({ev.ownership} · {ev.state})
                                    </span>
                                  </div>
                                  <div className="text-muted">
                                    {ev.category === "subjects_match"
                                      ? "Entered subjects match documented O'Level requirements."
                                      : ev.missingSubjects.length > 0
                                      ? `Subject to add: ${ev.missingSubjects.join(", ")}`
                                      : ev.gradesBelowDocumented.length > 0
                                      ? `Grade to review: ${ev.gradesBelowDocumented
                                          .map((g) => `${g.subject} (${g.studentGrade})`)
                                          .join(", ")}`
                                      : ev.creditCountNote ||
                                        ev.sourceLimitationNote ||
                                        "Confirm details with school"}
                                  </div>
                                </div>
                                <Link
                                  href={`/programmes/${ev.programmeId}`}
                                  className="font-bold text-burgundy hover:underline shrink-0"
                                >
                                  Requirements →
                                </Link>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {compareSampleIds.length >= 2 ? (
                            <Link
                              href={`/compare?ids=${compareSampleIds.join(",")}`}
                              onClick={() => setCompareIds(compareSampleIds)}
                              className="ap-btn-outline text-sm"
                            >
                              <GitCompareArrows className="w-4 h-4" /> Compare schools
                            </Link>
                          ) : (
                            <Link
                              href={`/programmes/${pathway.institutionEvaluations[0].programmeId}`}
                              className="ap-btn-outline text-sm"
                            >
                              View school detail
                            </Link>
                          )}
                          <Link
                            href={`/courses/${pathway.courseSlug}`}
                            className="ap-btn-primary text-sm"
                          >
                            All institutions &amp; requirements <ArrowRight className="w-4 h-4" />
                          </Link>
                        </div>
                        </article>
                      </RevealOnScroll>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
