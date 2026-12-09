import { describe, it, expect } from "vitest";
import {
  matchStudentProfileToPathways,
  type ProgrammeRequirementRecord,
  type SubjectDictionaryItem,
} from "../matching";

const SUBJECT_DICTIONARY: SubjectDictionaryItem[] = [
  { name: "English Language", aliases: ["English", "Use of English"] },
  { name: "Mathematics", aliases: ["Maths", "General Mathematics"] },
  { name: "Further Mathematics", aliases: ["Further Maths", "Additional Mathematics"] },
  { name: "Physics", aliases: ["Phys"] },
  { name: "Chemistry", aliases: ["Chem"] },
  { name: "Biology", aliases: ["Biol"] },
  { name: "Economics", aliases: ["Econs"] },
  { name: "Commerce", aliases: ["Comm"] },
  { name: "Literature in English", aliases: ["Lit in English", "Literature"] },
  { name: "Government", aliases: ["Govt"] },
];

function makeProgramme(
  overrides: Partial<ProgrammeRequirementRecord>
): ProgrammeRequirementRecord {
  return {
    programmeId: 1,
    courseId: 10,
    courseName: "Computer Science",
    courseSlug: "computer-science",
    facultyName: "Sciences",
    qualification: "B.Sc.",
    institutionId: 100,
    institutionName: "University of Lagos",
    institutionSlug: "university-of-lagos",
    institutionCode: "LAGOS",
    institutionType: "University",
    ownership: "Federal",
    state: "Lagos",
    olevelSummaryText:
      "Five (5) SSC credit passes in English Language, Mathematics, Physics, Chemistry and Further Mathematics.",
    olevelMinCredits: 5,
    olevelMaxSittings: 1,
    acceptedExams: ["WAEC", "NECO"],
    utmeSubjectsText: "Mathematics, Physics and one of Biology, Chemistry, Economics.",
    specialConsiderationsText: "",
    hasInstitutionOverride: false,
    verificationStatus: "Verified",
    academicSession: "2025/2026",
    sourceDocument: "brochure-degree-sciences.pdf",
    olevelClauses: [
      { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      { subjectName: "Chemistry", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      { subjectName: "Further Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
    ],
    ...overrides,
  };
}

describe("Tertiary Guide Course Matching Engine", () => {
  it("1. Matches a subject profile meeting all documented subjects and grades", () => {
    const prog = makeProgramme({
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Chemistry", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
      olevelMinCredits: 5,
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "B2" },
          { subject: "Physics", grade: "C4" },
          { subject: "Chemistry", grade: "C5" },
          { subject: "Biology", grade: "C6" },
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    expect(res.pathways[0].overallStatus).toBe("subjects_match");
    expect(res.pathways[0].institutionsMatchingCount).toBe(1);
    expect(res.pathways[0].matchingSubjects.map((m) => m.subject)).toEqual([
      "English Language",
      "Mathematics",
      "Physics",
      "Chemistry",
    ]);
    expect(res.pathways[0].whySuggested).toContain("English Language (B3)");
  });

  it("2. Identifies a missing required subject clearly without disqualifying the student", () => {
    const prog = makeProgramme({
      courseName: "Aerospace Engineering",
      courseSlug: "aerospace-engineering",
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Chemistry", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "C4" },
          { subject: "Physics", grade: "B2" },
          { subject: "Economics", grade: "C5" },
          { subject: "Geography", grade: "C4" },
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    expect(res.pathways[0].overallStatus).toBe("subjects_to_add");
    expect(res.pathways[0].statusLabel).toBe("Subject to add: Chemistry");
    expect(res.pathways[0].subjectsToPayAttentionTo).toContain("Chemistry");
  });

  it("3. Flags grades below the documented minimum grade accurately", () => {
    const prog = makeProgramme({
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
      olevelMinCredits: 3,
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "NECO",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "D7" },
          { subject: "Physics", grade: "C4" },
          { subject: "Chemistry", grade: "C5" },
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    expect(res.pathways[0].overallStatus).toBe("grade_attention");
    expect(res.pathways[0].gradesBelowDocumented).toEqual([
      { subject: "Mathematics", studentGrade: "D7", documentedMinGrade: "C6" },
    ]);
  });

  it("4. Preserves distinct requirements for the same course across two institutions", () => {
    const unilag = makeProgramme({
      programmeId: 1,
      institutionId: 100,
      institutionName: "University of Lagos",
      institutionCode: "LAGOS",
      hasInstitutionOverride: true,
      olevelSummaryText: "Five credits including English Language, Mathematics, Physics, Chemistry and Further Mathematics.",
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Further Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const unilorin = makeProgramme({
      programmeId: 2,
      institutionId: 101,
      institutionName: "University of Ilorin",
      institutionSlug: "university-of-ilorin",
      institutionCode: "ILORIN",
      state: "Kwara",
      olevelSummaryText: "Five credits including English Language, Mathematics, Physics and Chemistry.",
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Chemistry", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "B2" },
          { subject: "Physics", grade: "C4" },
          { subject: "Chemistry", grade: "C4" },
          { subject: "Biology", grade: "C5" },
        ],
      },
      [unilag, unilorin],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    const cs = res.pathways[0];
    expect(cs.totalInstitutionsOffering).toBe(2);
    expect(cs.institutionsMatchingCount).toBe(1);
    expect(cs.institutionsNeedingAttentionCount).toBe(1);
    expect(cs.differencesAcrossInstitutions).toContain("vary across 2 institutions");

    const ilorinEval = cs.institutionEvaluations.find((e) => e.institutionId === 101)!;
    const lagosEval = cs.institutionEvaluations.find((e) => e.institutionId === 100)!;
    expect(ilorinEval.category).toBe("subjects_match");
    expect(lagosEval.category).toBe("subjects_to_add");
    expect(lagosEval.missingSubjects).toEqual(["Further Mathematics"]);
  });

  it("5. Surfaces incomplete source information transparently", () => {
    const incompleteProg = makeProgramme({
      programmeId: 3,
      courseId: 20,
      courseName: "Cyber Security",
      courseSlug: "cyber-security",
      verificationStatus: "Pending Review",
      olevelClauses: [],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "C4" },
        ],
      },
      [incompleteProg],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    expect(res.pathways[0].overallStatus).toBe("incomplete_source");
    expect(res.pathways[0].institutionEvaluations[0].sourceLimitationNote).toContain("could not be cleanly mapped");
  });

  it("6. Notes unmentioned examination types without rejecting the student", () => {
    const prog = makeProgramme({
      acceptedExams: ["WAEC", "NECO"],
      olevelMinCredits: 3,
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "NABTEB",
        subjects: [
          { subject: "English Language", grade: "B3" },
          { subject: "Mathematics", grade: "C4" },
          { subject: "Physics", grade: "C5" },
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(1);
    expect(res.pathways[0].institutionEvaluations[0].examTypeNote).toContain("confirm whether NABTEB");
  });

  it("7. Normalizes subject aliases while keeping Mathematics != Further Mathematics and English != Literature", () => {
    const prog = makeProgramme({
      olevelMinCredits: 3,
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Literature in English", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English", grade: "B2" },
          { subject: "Maths", grade: "C4" },
          { subject: "Lit in English", grade: "C5" },
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways[0].overallStatus).toBe("subjects_match");
    // Ensure Further Mathematics does NOT silently match Mathematics
    const fmProg = makeProgramme({
      programmeId: 9,
      olevelMinCredits: 2,
      olevelClauses: [
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Further Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });
    const res2 = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "Maths", grade: "A1" },
          { subject: "English", grade: "B2" },
        ],
      },
      [fmProg],
      SUBJECT_DICTIONARY
    );
    expect(res2.pathways).toHaveLength(0); // Only 1 matched subject + missing Further Mathematics
  });

  it("8. Handles duplicate subject entries and multi-sitting limits transparently", () => {
    const prog = makeProgramme({
      olevelMinCredits: 3,
      olevelMaxSittings: 1,
      olevelClauses: [
        { subjectName: "English Language", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Mathematics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
        { subjectName: "Physics", minGrade: "C6", requirementType: "compulsory", groupLabel: null, groupPickCount: null },
      ],
    });

    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        secondExamType: "NECO",
        subjects: [
          { subject: "English Language", grade: "B3", sitting: 1 },
          { subject: "Mathematics", grade: "D7", sitting: 1 },
          { subject: "Mathematics", grade: "C4", sitting: 2 },
          { subject: "Physics", grade: "C5", sitting: 1 },
          { subject: "Physics", grade: "C6", sitting: 1 }, // duplicate in sitting 1
        ],
      },
      [prog],
      SUBJECT_DICTIONARY
    );

    expect(res.validationWarnings.some((w) => w.includes("Duplicate entry for Physics"))).toBe(true);
    expect(res.sittingsUsed).toBe(2);
    expect(res.pathways[0].overallStatus).toBe("subjects_match");
    expect(res.pathways[0].institutionEvaluations[0].sittingNote).toContain("maximum of 1 sitting");
  });

  it("9. Returns clear guidance for an empty or incomplete subject profile", () => {
    const res = matchStudentProfileToPathways(
      { examType: "WAEC", subjects: [{ subject: "Chemistry", grade: "" }] },
      [makeProgramme({})],
      SUBJECT_DICTIONARY
    );

    expect(res.pathways).toHaveLength(0);
    expect(res.validationWarnings.some((w) => w.includes("No valid grade entered for Chemistry"))).toBe(true);
    expect(res.validationWarnings.some((w) => w.includes("Add at least one O'Level subject"))).toBe(true);
  });

  it("10. Strictly avoids prohibited eligibility/probability language", () => {
    const res = matchStudentProfileToPathways(
      {
        examType: "WAEC",
        subjects: [
          { subject: "English Language", grade: "A1" },
          { subject: "Mathematics", grade: "A1" },
          { subject: "Physics", grade: "A1" },
          { subject: "Chemistry", grade: "A1" },
          { subject: "Further Mathematics", grade: "A1" },
        ],
      },
      [makeProgramme({})],
      SUBJECT_DICTIONARY
    );

    const serialized = JSON.stringify(res).toLowerCase();
    for (const forbidden of ["eligible", "disqualified", "you qualify", "probability", "chance of admission"]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});
