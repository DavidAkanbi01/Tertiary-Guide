"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  Paper,
  Typography,
  Chip,
  Button,
  IconButton,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Alert,
  Skeleton,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
} from "@mui/material";
import {
  Plus,
  X,
  ArrowRight,
  ChevronDown,
  Info,
  Sparkles,
  GitCompareArrows,
} from "lucide-react";
import { OLEVEL_GRADES, type MatchingResult } from "@/lib/matching";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";
import { RevealOnScroll } from "./RevealOnScroll";
import { BRAND_NAVY, BRAND_NAVY_DARK } from "@/lib/muiTheme";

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
  const { theme } = useTheme();
  const isDark = theme === "dark";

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
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="overline"
            sx={{ color: "rgba(255,255,255,0.72)", fontWeight: 700, display: "block" }}
          >
            Help me discover what I can study
          </Typography>
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            {result ? "Your possible pathways" : "Discover my pathways"}
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.82)", mt: 1, maxWidth: 680, fontSize: { sm: "0.95rem" } }}
          >
            Enter your WAEC, NECO, or NABTEB subjects and grades. We compare them transparently
            against each institution&apos;s O&apos;Level requirements — no scores, no predictions,
            just clear academic options.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Grid container spacing={3} sx={{ alignItems: "flex-start" }}>
          {/* LEFT: Form Card */}
          <Grid size={{ xs: 12, lg: 5 }}>
            <Card component="form" onSubmit={handleSubmit} noValidate>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={2.5}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                    <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                      Your O&apos;Level results
                    </Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                      <Chip size="small" clickable label="Science sample" onClick={() => applyPreset("science")} />
                      <Chip size="small" clickable label="Commercial" onClick={() => applyPreset("commercial")} />
                      <Chip size="small" clickable label="Arts" onClick={() => applyPreset("arts")} />
                    </Stack>
                  </Stack>

                  <Box>
                    <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700, mb: 1 }}>
                      Examination type
                    </Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {EXAM_TYPES.map((t) => (
                        <Chip
                          key={t}
                          label={t}
                          clickable
                          color={examType === t ? "primary" : "default"}
                          variant={examType === t ? "filled" : "outlined"}
                          onClick={() => setExamType(t)}
                        />
                      ))}
                    </Stack>
                  </Box>

                  <Grid container spacing={1.5}>
                    <Grid size={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel id="disc-year-label">Exam year</InputLabel>
                        <Select
                          labelId="disc-year-label"
                          label="Exam year"
                          value={examYear}
                          onChange={(e) => setExamYear(Number(e.target.value))}
                        >
                          {EXAM_YEARS.map((y) => (
                            <MenuItem key={y} value={y}>
                              {y}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid size={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel id="disc-type-label">Institution type</InputLabel>
                        <Select
                          labelId="disc-type-label"
                          label="Institution type"
                          value={institutionType}
                          onChange={(e) => setInstitutionType(e.target.value)}
                        >
                          <MenuItem value="all">All institutions</MenuItem>
                          <MenuItem value="University">Universities</MenuItem>
                          <MenuItem value="Polytechnic">Polytechnics</MenuItem>
                          <MenuItem value="Monotechnic">Monotechnics</MenuItem>
                          <MenuItem value="College of Education">Colleges of Education</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                  </Grid>

                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={hasSecondSitting}
                          onChange={(e) => setHasSecondSitting(e.target.checked)}
                        />
                      }
                      label={
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          Combining two sittings?
                        </Typography>
                      }
                    />
                    {hasSecondSitting && (
                      <FormControl size="small" sx={{ minWidth: 110 }}>
                        <Select
                          value={secondExamType}
                          onChange={(e) => setSecondExamType(e.target.value)}
                        >
                          {EXAM_TYPES.map((t) => (
                            <MenuItem key={t} value={t}>
                              2nd: {t}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    )}
                  </Stack>

                  <Stack spacing={1.25}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                      <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700 }}>
                        Subjects and grades
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {rows.length} entered
                      </Typography>
                    </Stack>

                    {rows.map((row) => {
                      const rowErr = validation.rowErrors[row.uid];
                      const showErr = Boolean(rowErr && (touchedSubmit || rowErr.includes("already")));
                      return (
                        <Box key={row.uid}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <FormControl fullWidth size="small" error={showErr && rowErr?.includes("already")}>
                              <Select
                                displayEmpty
                                value={row.subject}
                                onChange={(e) => updateRow(row.uid, { subject: e.target.value })}
                                inputProps={{ "aria-label": "Subject" }}
                              >
                                <MenuItem value="">Select subject...</MenuItem>
                                {subjectOptions.map((s) => (
                                  <MenuItem key={s.id} value={s.name}>
                                    {s.name}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>

                            <FormControl size="small" sx={{ width: 96, flexShrink: 0 }} error={showErr && !row.grade}>
                              <Select
                                displayEmpty
                                value={row.grade}
                                onChange={(e) => updateRow(row.uid, { grade: e.target.value })}
                                inputProps={{ "aria-label": "Grade" }}
                              >
                                <MenuItem value="">Grade</MenuItem>
                                {OLEVEL_GRADES.map((g) => (
                                  <MenuItem key={g} value={g}>
                                    {g}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>

                            {hasSecondSitting && (
                              <FormControl size="small" sx={{ width: 68, flexShrink: 0 }}>
                                <Select
                                  value={row.sitting}
                                  onChange={(e) =>
                                    updateRow(row.uid, { sitting: Number(e.target.value) as 1 | 2 })
                                  }
                                >
                                  <MenuItem value={1}>S1</MenuItem>
                                  <MenuItem value={2}>S2</MenuItem>
                                </Select>
                              </FormControl>
                            )}

                            <IconButton
                              size="small"
                              onClick={() => removeRow(row.uid)}
                              aria-label={`Remove ${row.subject || "subject"}`}
                            >
                              <X size={16} />
                            </IconButton>
                          </Stack>
                          {showErr && (
                            <Typography variant="caption" color="error" sx={{ pl: 0.5, fontWeight: 600 }}>
                              {rowErr}
                            </Typography>
                          )}
                        </Box>
                      );
                    })}

                    <Button variant="outlined" fullWidth startIcon={<Plus size={16} />} onClick={() => addRow(1)}>
                      Add subject
                    </Button>
                  </Stack>

                  {touchedSubmit && !validation.isValid && (
                    <Alert severity="error">
                      <strong>
                        {validation.count} {validation.count === 1 ? "thing" : "things"} to fix
                        before we continue:
                      </strong>{" "}
                      {validation.messages.join(" ")}
                    </Alert>
                  )}

                  {apiError && <Alert severity="error">{apiError}</Alert>}

                  <Paper variant="outlined" sx={{ p: 1.5, bgcolor: "background.default" }}>
                    <Typography variant="caption" color="text.secondary">
                      Your grades are used only to find courses whose O&apos;Level subjects match.
                      This is course discovery, not an admission check.
                    </Typography>
                  </Paper>

                  <Button type="submit" variant="contained" size="large" fullWidth disabled={loading}>
                    {loading ? "Evaluating requirements..." : "Show possible pathways"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* RIGHT: Pathways Output */}
          <Grid size={{ xs: 12, lg: 7 }}>
            <Stack spacing={2}>
              {!result && !loading && (
                <>
                  <Card>
                    <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                      <Stack spacing={2}>
                        <Box>
                          <Chip size="small" color="primary" label="Transparent matching" />
                        </Box>
                        <Typography variant="h5" color="primary.main">
                          Enter your subjects and click &ldquo;Show possible pathways&rdquo;
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                          We compare your results against each school&apos;s own O&apos;Level
                          requirements separately rather than assuming one universal rule. For each
                          suggested course, you will see:
                        </Typography>
                        <Stack spacing={1}>
                          {[
                            "Exactly which of your subjects matched each requirement",
                            "Any required subjects missing or grades worth reviewing",
                            "Where institutions offering the same course disagree",
                            "JAMB / UTME subject combinations for every school",
                          ].map((line) => (
                            <Stack key={line} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                              <Sparkles size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                              <Typography variant="body2">{line}</Typography>
                            </Stack>
                          ))}
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>

                  <Accordion>
                    <AccordionSummary expandIcon={<ChevronDown size={18} />}>
                      <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 800 }}>
                        Not sure what to study? Quick Subject-to-Field Guide
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Grid container spacing={1.5}>
                        {[
                          {
                            title: "Medical & Health Sciences",
                            text: "Strong in Biology, Chemistry, Physics? Explore Medicine, Nursing, Pharmacy, Medical Lab Science, or Dentistry.",
                          },
                          {
                            title: "Engineering & Technology",
                            text: "Strong in Mathematics, Physics, Further Maths? Explore Computer Science, Software, Mechanical, Civil, or Electrical Engineering.",
                          },
                          {
                            title: "Business & Finance",
                            text: "Strong in Economics, Accounting, Mathematics? Explore Accounting, Economics, Banking & Finance, or Business Administration.",
                          },
                          {
                            title: "Law, Media & Humanities",
                            text: "Strong in Literature, Government, History, CRS/IRS? Explore Law, Mass Communication, International Relations, or Political Science.",
                          },
                        ].map((g) => (
                          <Grid key={g.title} size={{ xs: 12, sm: 6 }}>
                            <Paper variant="outlined" sx={{ p: 1.75, bgcolor: "background.default", height: "100%" }}>
                              <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700, mb: 0.5 }}>
                                {g.title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                                {g.text}
                              </Typography>
                            </Paper>
                          </Grid>
                        ))}
                      </Grid>
                    </AccordionDetails>
                  </Accordion>
                </>
              )}

              {loading &&
                Array.from({ length: 3 }).map((_, idx) => (
                  <Card key={idx}>
                    <CardContent>
                      <Skeleton variant="text" width="35%" height={28} />
                      <Skeleton variant="text" width="65%" height={20} />
                      <Skeleton variant="rounded" width="100%" height={48} sx={{ mt: 1.5 }} />
                    </CardContent>
                  </Card>
                ))}

              {result && !loading && (
                <>
                  <Card>
                    <CardContent sx={{ p: 2.5 }}>
                      <Stack spacing={1.5}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                          <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800 }}>
                            Subjects in your results
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {result.examTypesUsed.join(" + ")} · {examYear} ·{" "}
                            {result.totalCreditsAtC6OrBetter} credit
                            {result.totalCreditsAtC6OrBetter === 1 ? "" : "s"} (C6+)
                          </Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                          {result.normalizedSubjects.map((s) => (
                            <Chip key={s.subject} size="small" color="primary" variant="outlined" label={`${s.subject} ${s.grade}`} />
                          ))}
                        </Stack>
                        {(() => {
                          const strong = result.normalizedSubjects.filter((s) =>
                            ["A1", "B2", "B3"].includes(s.grade)
                          );
                          if (strong.length === 0) return null;
                          return (
                            <Alert severity="success" icon={<Sparkles size={16} />}>
                              <strong>Your strongest subjects (A1–B3):</strong>{" "}
                              {strong.map((s) => `${s.subject} (${s.grade})`).join(", ")}. Pathways
                              that build directly on these strengths are highlighted below.
                            </Alert>
                          );
                        })()}
                        <Typography variant="caption" color="text.secondary">
                          Evaluated {result.totalProgrammesEvaluated.toLocaleString()}{" "}
                          institution-specific programmes. This is course discovery, not an
                          admission check.
                        </Typography>
                      </Stack>
                    </CardContent>
                  </Card>

                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    Pathways to explore ({result.pathways.length})
                  </Typography>

                  {result.pathways.length === 0 ? (
                    <Card>
                      <CardContent sx={{ p: 3 }}>
                        <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 700 }}>
                          No close documented matches yet
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                          We do not invent alternative combinations to inflate suggestions. Try
                          adding more O&apos;Level subjects or explore all courses directly.
                        </Typography>
                        <Button component={Link} href="/courses" variant="outlined">
                          Explore all courses
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <Stack spacing={2}>
                      {result.pathways.map((pathway, idx) => {
                        const compareSampleIds = pathway.institutionEvaluations
                          .slice(0, 3)
                          .map((e) => e.programmeId);

                        return (
                          <RevealOnScroll key={pathway.courseId} delayMs={Math.min(idx * 45, 200)}>
                            <Card>
                              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                                <Stack spacing={1.5}>
                                  <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap" }}>
                                    <Box>
                                      <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                                        {pathway.courseName}
                                      </Typography>
                                      <Typography variant="caption" color="text.secondary">
                                        {pathway.facultyName} · {pathway.totalInstitutionsOffering}{" "}
                                        {pathway.totalInstitutionsOffering === 1
                                          ? "institution"
                                          : "institutions"}
                                      </Typography>
                                    </Box>
                                    <Chip
                                      size="small"
                                      color={pathway.overallStatus === "subjects_match" ? "primary" : "secondary"}
                                      label={pathway.statusLabel}
                                    />
                                  </Stack>

                                  <Stack spacing={0.75}>
                                    <Typography variant="body2">
                                      <strong>Why suggested:</strong> {pathway.whySuggested}
                                    </Typography>
                                    {pathway.matchingSubjects.length > 0 && (
                                      <Typography variant="body2">
                                        <strong>Matching subjects:</strong>{" "}
                                        {pathway.matchingSubjects
                                          .map((m) => `${m.subject} ${m.grade}`)
                                          .join(", ")}
                                      </Typography>
                                    )}
                                    {pathway.subjectsToPayAttentionTo.length > 0 && (
                                      <Typography variant="body2" color="secondary.main">
                                        <strong>May be missing:</strong>{" "}
                                        {pathway.subjectsToPayAttentionTo.join("; ")}
                                      </Typography>
                                    )}
                                    {pathway.gradesBelowDocumented.length > 0 && (
                                      <Typography variant="body2" color="secondary.main">
                                        <strong>Grades below minimum:</strong>{" "}
                                        {pathway.gradesBelowDocumented
                                          .map(
                                            (g) =>
                                              `${g.subject} (entered ${g.studentGrade}, min ${g.documentedMinGrade})`
                                          )
                                          .join(", ")}
                                      </Typography>
                                    )}
                                    <Typography variant="body2">
                                      <strong>JAMB combination:</strong>{" "}
                                      {pathway.jambCombinationSummary}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      <strong>Differences across schools:</strong>{" "}
                                      {pathway.differencesAcrossInstitutions}
                                    </Typography>
                                  </Stack>

                                  {pathway.limitations.length > 0 && (
                                    <Alert severity="info" icon={<Info size={16} />}>
                                      {pathway.limitations.join(" ")}
                                    </Alert>
                                  )}

                                  <Accordion>
                                    <AccordionSummary expandIcon={<ChevronDown size={16} />}>
                                      <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700 }}>
                                        Per-institution breakdown ({pathway.institutionsMatchingCount}{" "}
                                        matching, {pathway.institutionsNeedingAttentionCount} to review)
                                      </Typography>
                                    </AccordionSummary>
                                    <AccordionDetails sx={{ maxHeight: 260, overflowY: "auto" }}>
                                      <Stack divider={<Divider flexItem />} spacing={1}>
                                        {pathway.institutionEvaluations.slice(0, 15).map((ev) => (
                                          <Stack
                                            key={ev.programmeId}
                                            direction={{ xs: "column", sm: "row" }}
                                            spacing={1}
                                            sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, pt: 0.75 }}
                                          >
                                            <Box>
                                              <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700, display: "block" }}>
                                                {ev.institutionName}{" "}
                                                <Box component="span" sx={{ fontWeight: 400, color: "text.secondary" }}>
                                                  ({ev.ownership} · {ev.state})
                                                </Box>
                                              </Typography>
                                              <Typography variant="caption" color="text.secondary">
                                                {ev.category === "subjects_match"
                                                  ? "Entered subjects match O'Level requirements."
                                                  : ev.missingSubjects.length > 0
                                                  ? `Subject to add: ${ev.missingSubjects.join(", ")}`
                                                  : ev.gradesBelowDocumented.length > 0
                                                  ? `Grade to review: ${ev.gradesBelowDocumented
                                                      .map((g) => `${g.subject} (${g.studentGrade})`)
                                                      .join(", ")}`
                                                  : ev.creditCountNote ||
                                                    ev.sourceLimitationNote ||
                                                    "Confirm details with school"}
                                              </Typography>
                                            </Box>
                                            <Button
                                              component={Link}
                                              href={`/programmes/${ev.programmeId}`}
                                              size="small"
                                              color="secondary"
                                              sx={{ flexShrink: 0 }}
                                            >
                                              Requirements →
                                            </Button>
                                          </Stack>
                                        ))}
                                      </Stack>
                                    </AccordionDetails>
                                  </Accordion>

                                  <Grid container spacing={1.5} sx={{ pt: 0.5 }}>
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                      {compareSampleIds.length >= 2 ? (
                                        <Button
                                          fullWidth
                                          component={Link}
                                          href={`/compare?ids=${compareSampleIds.join(",")}`}
                                          onClick={() => setCompareIds(compareSampleIds)}
                                          variant="outlined"
                                          startIcon={<GitCompareArrows size={16} />}
                                        >
                                          Compare schools
                                        </Button>
                                      ) : (
                                        <Button
                                          fullWidth
                                          component={Link}
                                          href={`/programmes/${pathway.institutionEvaluations[0].programmeId}`}
                                          variant="outlined"
                                        >
                                          View school detail
                                        </Button>
                                      )}
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                      <Button
                                        fullWidth
                                        component={Link}
                                        href={`/courses/${pathway.courseSlug}`}
                                        variant="contained"
                                        endIcon={<ArrowRight size={16} />}
                                      >
                                        All institutions
                                      </Button>
                                    </Grid>
                                  </Grid>
                                </Stack>
                              </CardContent>
                            </Card>
                          </RevealOnScroll>
                        );
                      })}
                    </Stack>
                  )}
                </>
              )}
            </Stack>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
