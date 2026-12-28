"use client";

import React, { useState, useEffect, useCallback } from "react";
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
  IconButton,
  Button,
  Skeleton,
  Pagination,
  Alert,
  Stack,
} from "@mui/material";
import { Search, Bookmark, BookmarkCheck, ArrowRight, Filter, BookOpen } from "lucide-react";
import type { CourseListItem } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";
import { RevealOnScroll } from "./RevealOnScroll";
import { BRAND_NAVY, BRAND_NAVY_DARK, BRAND_BURGUNDY } from "@/lib/muiTheme";

interface Props {
  initialItems: CourseListItem[];
  initialTotal: number;
  faculties: string[];
  initialQuery: string;
  initialFaculty: string;
  initialInstitutionType: string;
  initialPage: number;
}

export function CoursesExplorerClient({
  initialItems,
  initialTotal,
  faculties,
  initialQuery,
  initialFaculty,
  initialInstitutionType,
  initialPage,
}: Props) {
  const { isCourseSaved, toggleSavedCourse, recordRecentSearch } = useShortlist();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [q, setQ] = useState(initialQuery);
  const [faculty, setFaculty] = useState(initialFaculty);
  const [institutionType, setInstitutionType] = useState(initialInstitutionType);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<CourseListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCourses = useCallback(async (sq: string, sf: string, st: string, sp: number) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: sq,
        faculty: sf,
        institutionType: st,
        page: String(sp),
        limit: "24",
      });
      const res = await fetch(`/api/courses?${params}`);
      if (!res.ok) throw new Error("Failed to load courses");
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch {
      setError("We could not load courses. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCourses(q, faculty, institutionType, page);
    }, 180);
    return () => clearTimeout(timer);
  }, [q, faculty, institutionType, page, fetchCourses]);

  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <Box>
      {/* Navy Page Header */}
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="overline"
            sx={{ color: "rgba(255,255,255,0.72)", fontWeight: 700, display: "block" }}
          >
            I know what I want to study
          </Typography>
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            Explore Courses
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.82)", mt: 1, maxWidth: 680, fontSize: { sm: "0.95rem" } }}
          >
            Search by course name or common alternative names (for example, Accountancy for
            Accounting). Select a course to view every Nigerian institution offering it and compare
            institution-specific requirements.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Stack spacing={3}>
          {/* Filters */}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search courses or aliases, e.g. Computer Science, Medicine..."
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
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="courses-faculty-label">Faculty</InputLabel>
                  <Select
                    labelId="courses-faculty-label"
                    label="Faculty"
                    value={faculty}
                    onChange={(e) => {
                      setFaculty(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="all">All faculties &amp; categories</MenuItem>
                    {faculties.map((f) => (
                      <MenuItem key={f} value={f}>
                        {f}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="courses-type-label">Institution type</InputLabel>
                  <Select
                    labelId="courses-type-label"
                    label="Institution type"
                    value={institutionType}
                    onChange={(e) => {
                      setInstitutionType(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="all">All institution types</MenuItem>
                    <MenuItem value="University">Universities</MenuItem>
                    <MenuItem value="Polytechnic">Polytechnics</MenuItem>
                    <MenuItem value="Monotechnic">Monotechnics</MenuItem>
                    <MenuItem value="College of Education">Colleges of Education</MenuItem>
                    <MenuItem value="Innovation Enterprise Institution">
                      Innovation Enterprise Institutions
                    </MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Stack
              direction="row"
              sx={{ mt: 1.5, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}
            >
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                <Filter size={14} />
                <Typography variant="caption" color="text.secondary">
                  Showing <strong>{items.length}</strong> of{" "}
                  <strong>{total.toLocaleString()}</strong> courses
                </Typography>
              </Stack>
              {(q || faculty !== "all" || institutionType !== "all") && (
                <Button
                  size="small"
                  color="secondary"
                  onClick={() => {
                    setQ("");
                    setFaculty("all");
                    setInstitutionType("all");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Stack>
          </Paper>

          {error && <Alert severity="error">{error}</Alert>}

          {loading ? (
            <Grid container spacing={2}>
              {Array.from({ length: 6 }).map((_, idx) => (
                <Grid key={idx} size={{ xs: 12, sm: 6, lg: 4 }}>
                  <Card>
                    <CardContent>
                      <Skeleton variant="text" width="70%" height={28} />
                      <Skeleton variant="text" width="45%" height={20} />
                      <Skeleton variant="rounded" width="100%" height={38} sx={{ mt: 2 }} />
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : !error && items.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 5, textAlign: "center", borderRadius: 4 }}>
              <BookOpen size={32} style={{ opacity: 0.45, margin: "0 auto 8px" }} />
              <Typography variant="h6" color="primary.main">
                No courses match these filters
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                Clear a filter or try searching a related course name or alternative title.
              </Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  setQ("");
                  setFaculty("all");
                  setInstitutionType("all");
                  setPage(1);
                }}
              >
                Reset search
              </Button>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {items.map((course, idx) => {
                const saved = isCourseSaved(course.id);
                return (
                  <Grid key={course.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                    <RevealOnScroll delayMs={(idx % 6) * 40}>
                      <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                        <CardContent sx={{ flex: 1, pb: 1 }}>
                          <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                            <Typography
                              component={Link}
                              href={`/courses/${course.slug}`}
                              onClick={() =>
                                recordRecentSearch({
                                  label: course.name,
                                  href: `/courses/${course.slug}`,
                                })
                              }
                              variant="subtitle1"
                              sx={{
                                fontWeight: 800,
                                color: "primary.main",
                                textDecoration: "none",
                                lineHeight: 1.3,
                                "&:hover": { color: "secondary.main" },
                              }}
                            >
                              {course.name}
                            </Typography>
                            <IconButton
                              size="small"
                              onClick={() =>
                                toggleSavedCourse({
                                  id: course.id,
                                  name: course.name,
                                  slug: course.slug,
                                })
                              }
                              aria-label={saved ? `Remove ${course.name}` : `Save ${course.name}`}
                            >
                              {saved ? (
                                <BookmarkCheck size={19} color={BRAND_BURGUNDY} />
                              ) : (
                                <Bookmark size={19} />
                              )}
                            </IconButton>
                          </Stack>

                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.5 }}>
                            <Chip size="small" label={course.faculty_name} variant="outlined" />
                            <Chip
                              size="small"
                              color="primary"
                              label={`${course.institution_count} ${
                                course.institution_count === 1 ? "institution" : "institutions"
                              }`}
                            />
                            {course.duration_years && (
                              <Chip size="small" label={course.duration_years} variant="outlined" />
                            )}
                            {course.competitiveness_level && (
                              <Chip
                                size="small"
                                label={`${course.competitiveness_level} demand`}
                                color={
                                  course.competitiveness_level === "Very High" ||
                                  course.competitiveness_level === "High"
                                    ? "secondary"
                                    : "default"
                                }
                                variant="outlined"
                              />
                            )}
                          </Stack>

                          {course.aliases.length > 0 && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.25 }}>
                              Also listed as: {course.aliases.slice(0, 3).join(", ")}
                            </Typography>
                          )}
                        </CardContent>
                        <CardActions sx={{ px: 2, pb: 2, pt: 0.5 }}>
                          <Button
                            fullWidth
                            component={Link}
                            href={`/courses/${course.slug}`}
                            onClick={() =>
                              recordRecentSearch({
                                label: course.name,
                                href: `/courses/${course.slug}`,
                              })
                            }
                            variant="outlined"
                            size="small"
                            endIcon={<ArrowRight size={15} />}
                          >
                            View institutions &amp; requirements
                          </Button>
                        </CardActions>
                      </Card>
                    </RevealOnScroll>
                  </Grid>
                );
              })}
            </Grid>
          )}

          {!loading && totalPages > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", pt: 1 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_e, val) => {
                  setPage(val);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                color="primary"
                shape="rounded"
              />
            </Box>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
