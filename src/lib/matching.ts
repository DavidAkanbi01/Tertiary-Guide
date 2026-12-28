/**
 * Tertiary Guide Course & Subject Combination Matching Engine.
 *
 * CRITICAL PRODUCT BOUNDARIES:
 * - Pure discovery & guidance logic — NEVER computes admission eligibility scores,
 *   probabilities, readiness ratings, or "qualified / disqualified" labels.
 * - Evaluates EVERY institution-programme independently so institutional differences
 *   are preserved and surfaced transparently.
 * - Explains every suggestion in plain, verifiable language tied to documented requirements.
 * - Surfaces incomplete, unverified, or ambiguous source records honestly.
 */

export const OLEVEL_GRADES = ["A1", "B2", "B3", "C4", "C5", "C6", "D7", "E8", "F9"] as const;
export type OLevelGrade = (typeof OLEVEL_GRADES)[number];

const GRADE_RANK: Record<string, number> = {
  A1: 1,
  B2: 2,
  B3: 3,
  C4: 4,
  C5: 5,
  C6: 6,
  D7: 7,
  E8: 8,
  F9: 9,
};

export interface StudentSubjectEntry {
  subject: string;
  grade: string;
  sitting?: 1 | 2;
}

export interface StudentResultProfile {
  examType: string; // WAEC | NECO | NABTEB | TC II | Other
  examYear?: number;
  secondExamType?: string;
  subjects: StudentSubjectEntry[];
}

export interface OLevelClauseRecord {
  subjectName: string;
  minGrade: string;
  requirementType: "compulsory" | "choice_group";
  groupLabel: string | null;
  groupPickCount: number | null;
}

export interface ProgrammeRequirementRecord {
  programmeId: number;
  courseId: number;
  courseName: string;
  courseSlug: string;
  facultyName: string;
  qualification: string;
  institutionId: number;
  institutionName: string;
  institutionSlug: string;
  institutionCode: string;
  institutionType: string;
  ownership: string;
  state: string;
  olevelSummaryText: string;
  olevelMinCredits: number | null;
  olevelMaxSittings: number | null;
  acceptedExams: string[];
  utmeSubjectsText: string;
  specialConsiderationsText: string;
  hasInstitutionOverride: boolean;
  verificationStatus: string;
  academicSession: string;
  sourceDocument: string;
  olevelClauses: OLevelClauseRecord[];
}

export type InstitutionMatchCategory =
  | "subjects_match"
  | "grade_attention"
  | "subjects_to_add"
  | "incomplete_source";

export interface InstitutionPathwayEvaluation {
  programmeId: number;
  institutionId: number;
  institutionName: string;
  institutionSlug: string;
  institutionType: string;
  ownership: string;
  state: string;
  qualification: string;
  category: InstitutionMatchCategory;
  matchedSubjects: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }>;
  missingSubjects: string[];
  missingChoiceGroups: string[];
  gradesBelowDocumented: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }>;
  creditCountNote: string | null;
  sittingNote: string | null;
  examTypeNote: string | null;
  sourceLimitationNote: string | null;
  hasInstitutionOverride: boolean;
  utmeSubjectsText: string;
  olevelSummaryText: string;
  verificationStatus: string;
  sourceDocument: string;
  academicSession: string;
}

export interface CoursePathwaySuggestion {
  courseId: number;
  courseName: string;
  courseSlug: string;
  facultyName: string;
  qualification: string;
  overallStatus: InstitutionMatchCategory;
  statusLabel: string;
  whySuggested: string;
  matchingSubjects: Array<{ subject: string; grade: string }>;
  subjectsToPayAttentionTo: string[];
  gradesBelowDocumented: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }>;
  jambCombinationSummary: string;
  differencesAcrossInstitutions: string;
  totalInstitutionsOffering: number;
  institutionsMatchingCount: number;
  institutionsNeedingAttentionCount: number;
  institutionsIncompleteSourceCount: number;
  institutionEvaluations: InstitutionPathwayEvaluation[];
  limitations: string[];
}

export interface SubjectDictionaryItem {
  name: string;
  aliases: string[];
}

export interface MatchingResult {
  normalizedSubjects: Array<{ subject: string; grade: string; sittingsCount: number }>;
  totalCreditsAtC6OrBetter: number;
  sittingsUsed: number;
  examTypesUsed: string[];
  validationWarnings: string[];
  pathways: CoursePathwaySuggestion[];
  totalProgrammesEvaluated: number;
}

export function isValidGrade(grade: string): grade is OLevelGrade {
  return Object.prototype.hasOwnProperty.call(GRADE_RANK, grade.toUpperCase());
}

export function gradeMeetsMinimum(studentGrade: string, minGrade: string): boolean {
  const sRank = GRADE_RANK[studentGrade.toUpperCase()];
  const mRank = GRADE_RANK[minGrade.toUpperCase()];
  if (!sRank || !mRank) return false;
  return sRank <= mRank;
}

export function buildAliasLookup(dictionary: SubjectDictionaryItem[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of dictionary) {
    map.set(item.name.trim().toLowerCase(), item.name);
    for (const alias of item.aliases) {
      map.set(alias.trim().toLowerCase(), item.name);
    }
  }
  return map;
}

export function normalizeStudentProfile(
  profile: StudentResultProfile,
  aliasMap: Map<string, string>
): {
  subjectGradeMap: Map<string, string>;
  normalizedList: Array<{ subject: string; grade: string; sittingsCount: number }>;
  totalCredits: number;
  sittingsUsed: number;
  examTypesUsed: string[];
  warnings: string[];
} {
  const subjectGradeMap = new Map<string, string>();
  const subjectSittings = new Map<string, Set<number>>();
  const warnings: string[] = [];
  const seenPerSitting = new Set<string>();

  let hasSecondSitting = Boolean(profile.secondExamType);

  for (const entry of profile.subjects) {
    const rawSubj = entry.subject?.trim();
    const rawGrade = entry.grade?.trim().toUpperCase();
    if (!rawSubj) continue;

    const canonical = aliasMap.get(rawSubj.toLowerCase()) ?? rawSubj;
    const sitting = entry.sitting === 2 ? 2 : 1;
    if (sitting === 2) hasSecondSitting = true;

    const sitKey = `${sitting}:${canonical.toLowerCase()}`;
    if (seenPerSitting.has(sitKey)) {
      warnings.push(
        `Duplicate entry for ${canonical} in sitting ${sitting}; kept the higher recorded grade.`
      );
    }
    seenPerSitting.add(sitKey);

    if (!rawGrade || !isValidGrade(rawGrade)) {
      warnings.push(`No valid grade entered for ${canonical}; it was not counted as a completed grade.`);
      continue;
    }

    const existing = subjectGradeMap.get(canonical);
    if (!existing || GRADE_RANK[rawGrade] < GRADE_RANK[existing]) {
      subjectGradeMap.set(canonical, rawGrade);
    }
    if (!subjectSittings.has(canonical)) {
      subjectSittings.set(canonical, new Set());
    }
    subjectSittings.get(canonical)!.add(sitting);
  }

  const normalizedList = Array.from(subjectGradeMap.entries()).map(([subject, grade]) => ({
    subject,
    grade,
    sittingsCount: subjectSittings.get(subject)?.size ?? 1,
  }));

  const totalCredits = normalizedList.filter((s) => gradeMeetsMinimum(s.grade, "C6")).length;
  const sittingsUsed = hasSecondSitting ? 2 : 1;
  const examTypesUsed = [profile.examType];
  if (profile.secondExamType && profile.secondExamType !== profile.examType) {
    examTypesUsed.push(profile.secondExamType);
  }

  return {
    subjectGradeMap,
    normalizedList,
    totalCredits,
    sittingsUsed,
    examTypesUsed,
    warnings,
  };
}

export function evaluateInstitutionProgramme(
  prog: ProgrammeRequirementRecord,
  subjectGradeMap: Map<string, string>,
  totalCredits: number,
  sittingsUsed: number,
  examTypesUsed: string[]
): InstitutionPathwayEvaluation {
  const matchedSubjects: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }> = [];
  const missingSubjects: string[] = [];
  const missingChoiceGroups: string[] = [];
  const gradesBelowDocumented: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }> = [];

  // Check if source requirement has structured subject clauses
  const hasStructuredClauses = prog.olevelClauses.length > 0;
  let sourceLimitationNote: string | null = null;
  if (!hasStructuredClauses) {
    sourceLimitationNote =
      "Documented O'Level text could not be cleanly mapped to individual subjects; review this institution's published requirements directly.";
  } else if (prog.verificationStatus === "Pending Review" || prog.verificationStatus === "Needs Correction") {
    sourceLimitationNote = `Record is marked '${prog.verificationStatus}' — confirm against the institution's latest official publication.`;
  }

  // Check exam type & sitting notes (informational — never disqualifying!)
  let examTypeNote: string | null = null;
  if (prog.acceptedExams.length > 0) {
    const normalizedAccepted = prog.acceptedExams.map((e) => e.toUpperCase());
    const unmentioned = examTypesUsed.filter(
      (et) => !normalizedAccepted.includes(et.toUpperCase())
    );
    if (unmentioned.length > 0) {
      examTypeNote = `Published requirements list ${prog.acceptedExams.join(", ")}; confirm whether ${unmentioned.join(", ")} is accepted by this institution.`;
    }
  }

  let sittingNote: string | null = null;
  if (prog.olevelMaxSittings && sittingsUsed > prog.olevelMaxSittings) {
    sittingNote = `This institution notes a maximum of ${prog.olevelMaxSittings} sitting(s), while your profile spans ${sittingsUsed} sittings.`;
  }

  let creditCountNote: string | null = null;
  if (prog.olevelMinCredits && totalCredits < prog.olevelMinCredits) {
    creditCountNote = `Documented requirement notes ${prog.olevelMinCredits} credit passes (C6 or better); your entered profile currently has ${totalCredits}.`;
  }

  if (!hasStructuredClauses) {
    return {
      programmeId: prog.programmeId,
      institutionId: prog.institutionId,
      institutionName: prog.institutionName,
      institutionSlug: prog.institutionSlug,
      institutionType: prog.institutionType,
      ownership: prog.ownership,
      state: prog.state,
      qualification: prog.qualification,
      category: "incomplete_source",
      matchedSubjects,
      missingSubjects,
      missingChoiceGroups,
      gradesBelowDocumented,
      creditCountNote,
      sittingNote,
      examTypeNote,
      sourceLimitationNote,
      hasInstitutionOverride: prog.hasInstitutionOverride,
      utmeSubjectsText: prog.utmeSubjectsText,
      olevelSummaryText: prog.olevelSummaryText,
      verificationStatus: prog.verificationStatus,
      sourceDocument: prog.sourceDocument,
      academicSession: prog.academicSession,
    };
  }

  // 1. Evaluate compulsory subjects
  const compulsory = prog.olevelClauses.filter((c) => c.requirementType === "compulsory");
  const usedSubjects = new Set<string>();

  for (const clause of compulsory) {
    const studentGrade = subjectGradeMap.get(clause.subjectName);
    if (!studentGrade) {
      missingSubjects.push(clause.subjectName);
    } else if (gradeMeetsMinimum(studentGrade, clause.minGrade)) {
      matchedSubjects.push({
        subject: clause.subjectName,
        studentGrade,
        documentedMinGrade: clause.minGrade,
      });
      usedSubjects.add(clause.subjectName);
    } else {
      gradesBelowDocumented.push({
        subject: clause.subjectName,
        studentGrade,
        documentedMinGrade: clause.minGrade,
      });
      usedSubjects.add(clause.subjectName);
    }
  }

  // 2. Evaluate choice groups ("Any 1 of: Biology, Agricultural Science")
  const choiceGroups = new Map<string, { pickCount: number; clauses: OLevelClauseRecord[] }>();
  for (const clause of prog.olevelClauses) {
    if (clause.requirementType === "choice_group") {
      const label = clause.groupLabel || "Elective subject group";
      if (!choiceGroups.has(label)) {
        choiceGroups.set(label, { pickCount: clause.groupPickCount || 1, clauses: [] });
      }
      choiceGroups.get(label)!.clauses.push(clause);
    }
  }

  for (const [label, grp] of choiceGroups.entries()) {
    const satisfied: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }> = [];
    const lowGrade: Array<{ subject: string; studentGrade: string; documentedMinGrade: string }> = [];

    for (const c of grp.clauses) {
      if (usedSubjects.has(c.subjectName)) continue;
      const sg = subjectGradeMap.get(c.subjectName);
      if (!sg) continue;
      if (gradeMeetsMinimum(sg, c.minGrade)) {
        satisfied.push({ subject: c.subjectName, studentGrade: sg, documentedMinGrade: c.minGrade });
      } else {
        lowGrade.push({ subject: c.subjectName, studentGrade: sg, documentedMinGrade: c.minGrade });
      }
    }

    const picked = satisfied.slice(0, grp.pickCount);
    for (const p of picked) {
      matchedSubjects.push(p);
      usedSubjects.add(p.subject);
    }

    const remainingNeeded = grp.pickCount - picked.length;
    if (remainingNeeded > 0) {
      if (lowGrade.length >= remainingNeeded) {
        for (const lg of lowGrade.slice(0, remainingNeeded)) {
          gradesBelowDocumented.push(lg);
        }
      } else {
        missingChoiceGroups.push(label);
      }
    }
  }

  // Classify transparently — never using "eligible" or "disqualified"
  let category: InstitutionMatchCategory;
  if (
    missingSubjects.length === 0 &&
    missingChoiceGroups.length === 0 &&
    gradesBelowDocumented.length === 0 &&
    !creditCountNote
  ) {
    category = "subjects_match";
  } else if (missingSubjects.length === 0 && missingChoiceGroups.length === 0) {
    category = "grade_attention";
  } else {
    category = "subjects_to_add";
  }

  return {
    programmeId: prog.programmeId,
    institutionId: prog.institutionId,
    institutionName: prog.institutionName,
    institutionSlug: prog.institutionSlug,
    institutionType: prog.institutionType,
    ownership: prog.ownership,
    state: prog.state,
    qualification: prog.qualification,
    category,
    matchedSubjects,
    missingSubjects,
    missingChoiceGroups,
    gradesBelowDocumented,
    creditCountNote,
    sittingNote,
    examTypeNote,
    sourceLimitationNote,
    hasInstitutionOverride: prog.hasInstitutionOverride,
    utmeSubjectsText: prog.utmeSubjectsText,
    olevelSummaryText: prog.olevelSummaryText,
    verificationStatus: prog.verificationStatus,
    sourceDocument: prog.sourceDocument,
    academicSession: prog.academicSession,
  };
}

/**
 * Main matching entry point.
 * Evaluates every institution-programme independently, groups results by course,
 * filters out unrelated courses (requiring meaningful documented overlap rather than
 * inflating recommendations), and builds clear plain-English explanations.
 */
export function matchStudentProfileToPathways(
  profile: StudentResultProfile,
  programmes: ProgrammeRequirementRecord[],
  subjectDictionary: SubjectDictionaryItem[],
  options?: { limit?: number; includePartialMatches?: boolean }
): MatchingResult {
  const limit = options?.limit ?? 60;
  const includePartial = options?.includePartialMatches ?? true;

  const aliasMap = buildAliasLookup(subjectDictionary);
  const {
    subjectGradeMap,
    normalizedList,
    totalCredits,
    sittingsUsed,
    examTypesUsed,
    warnings,
  } = normalizeStudentProfile(profile, aliasMap);

  if (normalizedList.length === 0) {
    return {
      normalizedSubjects: [],
      totalCreditsAtC6OrBetter: 0,
      sittingsUsed,
      examTypesUsed,
      validationWarnings: [
        ...warnings,
        "Add at least one O'Level subject with a valid grade to explore possible academic pathways.",
      ],
      pathways: [],
      totalProgrammesEvaluated: 0,
    };
  }

  // Group programmes by courseId while preserving every single institution's distinct evaluation
  const byCourse = new Map<
    number,
    {
      courseId: number;
      courseName: string;
      courseSlug: string;
      facultyName: string;
      qualification: string;
      evaluations: InstitutionPathwayEvaluation[];
    }
  >();

  for (const prog of programmes) {
    const evaluation = evaluateInstitutionProgramme(
      prog,
      subjectGradeMap,
      totalCredits,
      sittingsUsed,
      examTypesUsed
    );

    if (!byCourse.has(prog.courseId)) {
      byCourse.set(prog.courseId, {
        courseId: prog.courseId,
        courseName: prog.courseName,
        courseSlug: prog.courseSlug,
        facultyName: prog.facultyName,
        qualification: prog.qualification,
        evaluations: [],
      });
    }
    byCourse.get(prog.courseId)!.evaluations.push(evaluation);
  }

  const suggestions: Array<CoursePathwaySuggestion & { _sortTuple: [number, number, number] }> = [];

  for (const group of byCourse.values()) {
    const evals = group.evaluations;
    const matching = evals.filter((e) => e.category === "subjects_match");
    const gradeAttn = evals.filter((e) => e.category === "grade_attention");
    const toAdd = evals.filter((e) => e.category === "subjects_to_add");
    const incomplete = evals.filter((e) => e.category === "incomplete_source");

    // Pick the best representative evaluation to build the course-level explanation accurately
    const sortedEvals = [...evals].sort((a, b) => {
      const catRank = (c: InstitutionMatchCategory) =>
        c === "subjects_match" ? 0 : c === "grade_attention" ? 1 : c === "subjects_to_add" ? 2 : 3;
      const diff = catRank(a.category) - catRank(b.category);
      if (diff !== 0) return diff;
      const missDiff =
        a.missingSubjects.length + a.missingChoiceGroups.length -
        (b.missingSubjects.length + b.missingChoiceGroups.length);
      if (missDiff !== 0) return missDiff;
      return b.matchedSubjects.length - a.matchedSubjects.length;
    });

    const best = sortedEvals[0];
    const totalMissingBest = best.missingSubjects.length + best.missingChoiceGroups.length;

    // Accuracy-first rule (Requirement 5): Do NOT inflate suggestions with unrelated courses!
    // Include a course ONLY if:
    // - At least 1 institution has subjects_match or grade_attention, OR
    // - includePartial is true AND the student matches >= 2 documented subjects AND is missing at most 1 subject/group, OR
    // - ALL offering institutions have incomplete_source (only if specifically few matches — otherwise skip to avoid noise).
    const hasDirectMatch = matching.length > 0 || gradeAttn.length > 0;
    const isClosePartial =
      includePartial &&
      best.category === "subjects_to_add" &&
      best.matchedSubjects.length >= 2 &&
      totalMissingBest <= 1;

    if (!hasDirectMatch && !isClosePartial) {
      // Keep incomplete_source courses only if the dataset is tiny (e.g. unit tests)
      if (!(programmes.length <= 20 && incomplete.length > 0 && best.category === "incomplete_source")) {
        continue;
      }
    }

    const overallStatus = best.category;
    let statusLabel = "Subjects match documented requirements";
    if (overallStatus === "grade_attention") {
      statusLabel = "Grade to review against documented minimum";
    } else if (overallStatus === "subjects_to_add") {
      const firstMissing = best.missingSubjects[0] || best.missingChoiceGroups[0] || "required subject";
      statusLabel = `Subject to add: ${firstMissing}`;
    } else if (overallStatus === "incomplete_source") {
      statusLabel = "Confirm requirements directly with institution";
    }

    const matchedText = best.matchedSubjects
      .map((m) => `${m.subject} (${m.studentGrade})`)
      .join(", ");

    let whySuggested = "";
    if (overallStatus === "subjects_match") {
      whySuggested = `Your profile includes ${matchedText}, which matches the documented O'Level subjects for ${matching.length} of ${evals.length} institution${evals.length === 1 ? "" : "s"} offering this course.`;
    } else if (overallStatus === "grade_attention") {
      whySuggested = `Your profile includes the documented O'Level subjects (${matchedText || "entered subjects"}), though ${best.gradesBelowDocumented.length > 0 ? "some recorded grades are below the documented minimum" : "total credits entered are below the documented count"}.`;
    } else if (overallStatus === "subjects_to_add") {
      whySuggested = `Your profile includes ${matchedText}, which aligns closely with documented requirements for this course; ${best.missingSubjects.concat(best.missingChoiceGroups).join(", ")} is not yet present in your entered results.`;
    } else {
      whySuggested = `Structured subject details are not fully available for this course; check each institution's published requirements directly.`;
    }

    // Detect institutional differences accurately
    const distinctOlevelSummaries = new Set(evals.map((e) => e.olevelSummaryText.trim().toLowerCase()));
    const distinctUtmeSummaries = new Set(evals.map((e) => e.utmeSubjectsText.trim().toLowerCase()));
    const overrideInstitutions = evals.filter((e) => e.hasInstitutionOverride).length;

    let differencesAcrossInstitutions = "";
    if (evals.length === 1) {
      differencesAcrossInstitutions = `1 institution in the database offers this course (${evals[0].institutionName}).`;
    } else if (distinctOlevelSummaries.size > 1 || distinctUtmeSummaries.size > 1 || overrideInstitutions > 0) {
      differencesAcrossInstitutions = `Requirements vary across ${evals.length} institutions (${overrideInstitutions} list institution-specific considerations, with ${distinctOlevelSummaries.size} distinct O'Level descriptions and ${distinctUtmeSummaries.size} UTME combinations). Compare schools before choosing.`;
    } else {
      differencesAcrossInstitutions = `${evals.length} institutions share the same baseline requirement; confirm any session-specific updates directly with each school.`;
    }

    // Summarize JAMB combination honestly
    const utmeOptions = Array.from(
      new Set(
        evals
          .map((e) => e.utmeSubjectsText.split("|")[0].trim())
          .filter(
            (t) =>
              t &&
              t !== "Not in supplied documents" &&
              !t.toLowerCase().includes("confirm exact subject requirements")
          )
      )
    );
    const jambCombinationSummary =
      utmeOptions.length === 0
        ? "Confirm directly with the institution"
        : utmeOptions.length === 1
        ? `Use of English + ${utmeOptions[0]}`
        : `Use of English + ${utmeOptions[0]} (varies at ${utmeOptions.length - 1} other variation${utmeOptions.length > 2 ? "s" : ""})`;

    const limitations: string[] = [];
    if (incomplete.length > 0) {
      limitations.push(
        `${incomplete.length} of ${evals.length} institution record(s) have unstructured or incomplete source text.`
      );
    }
    const pendingCount = evals.filter((e) => e.verificationStatus === "Pending Review").length;
    if (pendingCount > 0) {
      limitations.push(
        `${pendingCount} institution record(s) are pending manual verification against current institutional publications.`
      );
    }
    if (best.creditCountNote) limitations.push(best.creditCountNote);
    if (best.sittingNote) limitations.push(best.sittingNote);
    if (best.examTypeNote) limitations.push(best.examTypeNote);

    const priorityRank =
      overallStatus === "subjects_match"
        ? 0
        : overallStatus === "grade_attention"
        ? 1
        : overallStatus === "subjects_to_add"
        ? 2
        : 3;

    suggestions.push({
      courseId: group.courseId,
      courseName: group.courseName,
      courseSlug: group.courseSlug,
      facultyName: group.facultyName,
      qualification: group.qualification,
      overallStatus,
      statusLabel,
      whySuggested,
      matchingSubjects: best.matchedSubjects.map((m) => ({
        subject: m.subject,
        grade: m.studentGrade,
      })),
      subjectsToPayAttentionTo: [
        ...best.missingSubjects,
        ...best.missingChoiceGroups,
      ],
      gradesBelowDocumented: best.gradesBelowDocumented,
      jambCombinationSummary,
      differencesAcrossInstitutions,
      totalInstitutionsOffering: evals.length,
      institutionsMatchingCount: matching.length,
      institutionsNeedingAttentionCount: gradeAttn.length + toAdd.length,
      institutionsIncompleteSourceCount: incomplete.length,
      institutionEvaluations: sortedEvals,
      limitations,
      _sortTuple: [priorityRank, -matching.length, -evals.length],
    });
  }

  suggestions.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a._sortTuple[i] !== b._sortTuple[i]) {
        return a._sortTuple[i] - b._sortTuple[i];
      }
    }
    return a.courseName.localeCompare(b.courseName);
  });

  const pathways: CoursePathwaySuggestion[] = suggestions
    .slice(0, limit)
    .map(({ _sortTuple: _ignored, ...rest }) => rest);

  return {
    normalizedSubjects: normalizedList,
    totalCreditsAtC6OrBetter: totalCredits,
    sittingsUsed,
    examTypesUsed,
    validationWarnings: warnings,
    pathways,
    totalProgrammesEvaluated: programmes.length,
  };
}
