"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Paper,
  Grid,
  Card,
  CardContent,
  CardActions,
  TextField,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  Chip,
  Button,
  Alert,
  Stack,
  Divider,
  FormControlLabel,
  Checkbox,
} from "@mui/material";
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
import { useTheme } from "./ThemeContext";
import { RevealOnScroll } from "./RevealOnScroll";
import {
  BRAND_NAVY,
  BRAND_NAVY_DARK,
  BRAND_BURGUNDY,
  BRAND_BURGUNDY_HOVER,
} from "@/lib/muiTheme";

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
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [ownership, setOwnership] = useState("all");
  const [institutionType, setInstitutionType] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [rankedOnly, setRankedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  const saved = isCourseSaved(course.id);
  const rankedCount = programmes.filter((p) => p.course_rank !== null).length;
  const overrideCount = programmes.filter((p) => p.has_institution_override).length;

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

  return (
    <Box>
      {/* Header Banner */}
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Button
            component={Link}
            href="/courses"
            size="small"
            startIcon={<ArrowLeft size={15} />}
            sx={{ color: "rgba(255,255,255,0.8)", mb: 1, pl: 0, "&:hover": { color: "#fff" } }}
          >
            Back to Explore Courses
          </Button>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", md: "flex-end" } }}
          >
            <Box>
              <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontWeight: 600 }}>
                I know what I want to study · {course.faculty_name}
              </Typography>
              <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2.1rem" } }}>
                {course.name}
              </Typography>
              {course.aliases.length > 0 && (
                <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", display: "block", mt: 0.5 }}>
                  Also known as: {course.aliases.join(", ")}
                </Typography>
              )}
            </Box>

            <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button
                variant="contained"
                onClick={() =>
                  toggleSavedCourse({ id: course.id, name: course.name, slug: course.slug })
                }
                startIcon={saved ? <BookmarkCheck size={16} color={BRAND_BURGUNDY} /> : <Bookmark size={16} />}
                sx={{
                  bgcolor: "#fff",
                  color: BRAND_NAVY,
                  "&:hover": { bgcolor: "#E8EEF5" },
                }}
              >
                {saved ? "Saved to shortlist" : "Save course"}
              </Button>
              {programmes.length >= 2 && (
                <Button
                  component={Link}
                  href={`/compare?ids=${programmes
                    .slice(0, 3)
                    .map((p) => p.id)
                    .join(",")}`}
                  variant="contained"
                  startIcon={<GitCompareArrows size={16} />}
                  sx={{
                    bgcolor: BRAND_BURGUNDY,
                    color: "#fff",
                    "&:hover": { bgcolor: BRAND_BURGUNDY_HOVER },
                  }}
                >
                  Compare top schools
                </Button>
              )}
            </Stack>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Stack spacing={2.5}>
          {/* Course Snapshot Card */}
          {(course.overview_summary ||
            course.duration_years ||
            course.competitiveness_level ||
            course.career_opportunities) && (
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, mr: 0.5 }}>
                      Course Snapshot
                    </Typography>
                    {course.duration_years && (
                      <Chip
                        size="small"
                        color="primary"
                        variant="outlined"
                        icon={<Clock size={14} />}
                        label={course.duration_years}
                      />
                    )}
                    {course.competitiveness_level && (
                      <Chip
                        size="small"
                        color="secondary"
                        icon={<TrendingUp size={14} />}
                        label={`Competitiveness: ${course.competitiveness_level}`}
                      />
                    )}
                    {rankedCount > 0 && (
                      <Chip
                        size="small"
                        color="primary"
                        icon={<Trophy size={14} />}
                        label={`${rankedCount} top-ranked school${rankedCount === 1 ? "" : "s"}`}
                      />
                    )}
                  </Stack>
                  {course.overview_summary && (
                    <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                      {course.overview_summary}
                    </Typography>
                  )}
                  {course.career_opportunities && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                      <Briefcase size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                      <Typography variant="body2" color="text.secondary">
                        <strong>Job opportunities in Nigeria:</strong> {course.career_opportunities}
                      </Typography>
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>
          )}

          {/* Notice */}
          <Alert severity="warning" icon={<Sparkles size={18} />}>
            <strong>Requirements vary by institution.</strong> Each card below shows that
            institution&apos;s own UTME subjects and O&apos;Level requirements
            {overrideCount > 0
              ? ` (${overrideCount} school${overrideCount === 1 ? "" : "s"} list specific waiver or subject variations).`
              : "."}
            {rankedCount > 0 &&
              " Rankings reflect national reputation, accreditation pedigree, and admissions demand for guidance — always confirm current requirements with the school."}
          </Alert>

          {/* Filter Paper */}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <TextField
                  fullWidth
                  size="small"
                  value={schoolSearch}
                  onChange={(e) => {
                    setSchoolSearch(e.target.value);
                    setVisibleCount(24);
                  }}
                  placeholder="Filter by institution name, code, or state..."
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Search size={17} />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="cd-state-label">State</InputLabel>
                  <Select
                    labelId="cd-state-label"
                    label="State"
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setVisibleCount(24);
                    }}
                  >
                    <MenuItem value="all">Any state ({availableStates.length} states)</MenuItem>
                    {availableStates.map((st) => (
                      <MenuItem key={st} value={st}>
                        {st}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="cd-type-label">Institution type</InputLabel>
                  <Select
                    labelId="cd-type-label"
                    label="Institution type"
                    value={institutionType}
                    onChange={(e) => {
                      setInstitutionType(e.target.value);
                      setVisibleCount(24);
                    }}
                  >
                    <MenuItem value="all">All institution types</MenuItem>
                    <MenuItem value="University">Universities</MenuItem>
                    <MenuItem value="Polytechnic">Polytechnics</MenuItem>
                    <MenuItem value="Monotechnic">Monotechnics</MenuItem>
                    <MenuItem value="College of Education">Colleges of Education</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.75 }}>
              {["all", "Federal", "State", "Private"].map((own) => (
                <Chip
                  key={own}
                  label={own === "all" ? "All ownership" : own}
                  clickable
                  color={ownership === own ? "primary" : "default"}
                  variant={ownership === own ? "filled" : "outlined"}
                  onClick={() => {
                    setOwnership(own);
                    setVisibleCount(24);
                  }}
                />
              ))}
              {rankedCount > 0 && (
                <Chip
                  icon={<Trophy size={14} />}
                  label={`Top Ranked Only (${rankedCount})`}
                  clickable
                  color="secondary"
                  variant={rankedOnly ? "filled" : "outlined"}
                  onClick={() => {
                    setRankedOnly((prev) => !prev);
                    setVisibleCount(24);
                  }}
                />
              )}
            </Stack>
          </Paper>

          {/* Results Count */}
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
            <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
              {filtered.length}{" "}
              {filtered.length === 1 ? "institution offers" : "institutions offer"} {course.name}
            </Typography>
            {compareIds.length > 0 && (
              <Button
                component={Link}
                href={`/compare?ids=${compareIds.join(",")}`}
                color="secondary"
                size="small"
              >
                Compare selected ({compareIds.length}) →
              </Button>
            )}
          </Stack>

          {filtered.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 4 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "primary.main" }}>
                No institutions match these filters
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                Clear a filter or search a related course to see more options.
              </Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  setOwnership("all");
                  setInstitutionType("all");
                  setStateFilter("all");
                  setSchoolSearch("");
                  setRankedOnly(false);
                }}
              >
                Clear filters
              </Button>
            </Paper>
          ) : (
            <>
              <Grid container spacing={2}>
                {filtered.slice(0, visibleCount).map((p, idx) => {
                  const isSelectedCompare = compareIds.includes(p.id);
                  return (
                    <Grid key={p.id} size={{ xs: 12, md: 6 }}>
                      <RevealOnScroll delayMs={(idx % 4) * 45}>
                        <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                          <CardContent sx={{ flex: 1, pb: 1 }}>
                            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                              <Box>
                                <Typography
                                  component={Link}
                                  href={`/institutions/${p.institution_slug}`}
                                  variant="subtitle1"
                                  sx={{
                                    fontWeight: 800,
                                    color: "primary.main",
                                    textDecoration: "none",
                                    "&:hover": { color: "secondary.main" },
                                  }}
                                >
                                  {p.institution_name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                  {p.ownership} · {p.state} · {p.institution_type} · {p.qualification}
                                </Typography>
                              </Box>
                              {p.course_rank !== null && (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  icon={<Trophy size={13} />}
                                  label={`#${p.course_rank} Top Ranked`}
                                  sx={{ flexShrink: 0 }}
                                />
                              )}
                            </Stack>

                            {p.ranking_note && (
                              <Typography variant="caption" color="primary.main" sx={{ display: "block", fontWeight: 600, mt: 0.75 }}>
                                {p.ranking_note}
                              </Typography>
                            )}

                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                              {p.competitiveness_tier && (
                                <Chip
                                  size="small"
                                  label={p.competitiveness_tier}
                                  color={
                                    p.competitiveness_tier === "Very Competitive"
                                      ? "secondary"
                                      : "default"
                                  }
                                  variant="outlined"
                                />
                              )}
                              {p.cutoff_mark ? (
                                <Chip
                                  size="small"
                                  color="primary"
                                  variant="outlined"
                                  label={`UTME cut-off ${p.cutoff_mark} (info)`}
                                />
                              ) : (
                                <Chip size="small" variant="outlined" label="Cut-off: check school" />
                              )}
                              {p.olevel_min_credits && (
                                <Chip size="small" color="primary" variant="outlined" label={`${p.olevel_min_credits} credits`} />
                              )}
                              {p.has_institution_override && (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  icon={<Sparkles size={12} />}
                                  label="Institution-specific notes"
                                />
                              )}
                            </Stack>

                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.25 }}>
                              <strong>UTME:</strong> Use of English + {p.utme_subjects_text}
                            </Typography>
                          </CardContent>

                          <CardActions sx={{ px: 2, pb: 2, pt: 0.5, gap: 1 }}>
                            <Button
                              component={Link}
                              href={`/programmes/${p.id}`}
                              variant="outlined"
                              size="small"
                              sx={{ flex: 1 }}
                            >
                              View requirements
                            </Button>
                            <Paper variant="outlined" sx={{ px: 1.25, borderRadius: 2.5 }}>
                              <FormControlLabel
                                sx={{ m: 0 }}
                                control={
                                  <Checkbox
                                    size="small"
                                    checked={isSelectedCompare}
                                    onChange={() => toggleCompareId(p.id)}
                                  />
                                }
                                label={
                                  <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                    Compare
                                  </Typography>
                                }
                              />
                            </Paper>
                          </CardActions>
                        </Card>
                      </RevealOnScroll>
                    </Grid>
                  );
                })}
              </Grid>

              {filtered.length > visibleCount && (
                <Box sx={{ textAlign: "center", pt: 1 }}>
                  <Button variant="outlined" onClick={() => setVisibleCount((c) => c + 24)}>
                    Show more institutions ({filtered.length - visibleCount} remaining)
                  </Button>
                </Box>
              )}
            </>
          )}

          {relatedCourses.length > 0 && (
            <Box sx={{ pt: 2 }}>
              <Divider sx={{ mb: 2.5 }} />
              <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800, mb: 1.5 }}>
                Related courses in {course.faculty_name}
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                {relatedCourses.map((rc) => (
                  <Chip
                    key={rc.id}
                    component={Link}
                    href={`/courses/${rc.slug}`}
                    clickable
                    variant="outlined"
                    label={`${rc.name} (${rc.institution_count})`}
                    sx={{ bgcolor: "background.paper" }}
                  />
                ))}
              </Stack>
            </Box>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
