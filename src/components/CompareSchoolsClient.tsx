"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Paper,
  Card,
  CardContent,
  TextField,
  InputAdornment,
  Typography,
  Chip,
  Button,
  IconButton,
  Stack,
  Grid,
  List,
  ListItemButton,
  ListItemText,
  TableContainer,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Divider,
} from "@mui/material";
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
import { useTheme } from "./ThemeContext";
import { BRAND_NAVY, BRAND_NAVY_DARK } from "@/lib/muiTheme";

interface Props {
  initialProgrammes: ProgrammeDetail[];
  popularCourses: Array<{ name: string; slug: string; institution_count: number }>;
}

const MAX_COMPARE = 4;

export function CompareSchoolsClient({ initialProgrammes, popularCourses }: Props) {
  const { compareIds, setCompareIds, clearCompare, toggleSavedInstitution, showToast } =
    useShortlist();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [programmes, setProgrammes] = useState<ProgrammeDetail[]>(initialProgrammes);
  const [loading, setLoading] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [options, setOptions] = useState<CompareOptionItem[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const activeCourseSlug = programmes[0]?.course_slug || "";
  const activeCourseName = programmes[0]?.course_name || "";

  function syncUrlIds(ids: number[]) {
    if (typeof window === "undefined") return;
    const url = ids.length > 0 ? `/compare?ids=${ids.join(",")}` : "/compare";
    window.history.replaceState(null, "", url);
  }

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

  useEffect(() => {
    const shouldFetch = pickerOpen || programmes.length === 0 || programmes.length < MAX_COMPARE;
    if (!shouldFetch) return;
    let active = true;
    const timer = setTimeout(() => {
      setOptionsLoading(true);
      const sp = new URLSearchParams({ mode: "options", limit: "24" });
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

  const valuesDiffer = (vals: string[]) =>
    new Set(vals.map((v) => v.trim().toLowerCase())).size > 1;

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
                <Stack key={`rk-${p.id}`} spacing={0.5} sx={{ alignItems: "flex-start" }}>
                  <Chip
                    size="small"
                    color="secondary"
                    icon={<Trophy size={12} />}
                    label={`#${p.course_rank} Top Ranked`}
                  />
                  {p.ranking_note && (
                    <Typography variant="caption" color="text.secondary">
                      {p.ranking_note}
                    </Typography>
                  )}
                </Stack>
              ) : (
                <Typography key={`rk-${p.id}`} variant="caption" color="text.secondary">
                  Not in national top 10
                </Typography>
              )
            ),
          },
          {
            label: "Competitiveness",
            differs: valuesDiffer(programmes.map((p) => p.competitiveness_tier || "unknown")),
            values: programmes.map((p) =>
              p.competitiveness_tier ? (
                <Chip
                  key={`comp-${p.id}`}
                  size="small"
                  color={p.competitiveness_tier === "Very Competitive" ? "secondary" : "primary"}
                  variant="outlined"
                  label={p.competitiveness_tier}
                />
              ) : (
                <Typography key={`comp-${p.id}`} variant="caption" color="text.secondary">
                  Check institution
                </Typography>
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
              <Typography key={`u-${p.id}`} variant="caption" sx={{ lineHeight: 1.5 }}>
                <strong>Use of English</strong> + {p.utme_subjects_text}
              </Typography>
            )),
          },
          {
            label: "O'Level requirements",
            differs: valuesDiffer(programmes.map((p) => p.olevel_summary_text)),
            values: programmes.map((p) => (
              <Typography key={`o-${p.id}`} variant="caption" sx={{ lineHeight: 1.5 }}>
                {p.olevel_summary_text}
              </Typography>
            )),
          },
          {
            label: "Required credits & sittings",
            differs: valuesDiffer(
              programmes.map((p) => `${p.olevel_min_credits ?? "?"}-${p.olevel_max_sittings ?? "?"}`)
            ),
            values: programmes.map((p) => (
              <Stack key={`cs-${p.id}`} spacing={0.25}>
                <Typography variant="caption">
                  {p.olevel_min_credits ? `${p.olevel_min_credits} credits (C6+)` : "Not specified"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {p.olevel_max_sittings
                    ? `Max ${p.olevel_max_sittings} sitting(s)`
                    : "Sittings: check institution"}
                </Typography>
              </Stack>
            )),
          },
          {
            label: "Cut-off (info only)",
            differs: valuesDiffer(programmes.map((p) => String(p.cutoff_mark ?? "none"))),
            values: programmes.map((p) =>
              p.cutoff_mark ? (
                <Typography key={`co-${p.id}`} variant="subtitle2" color="primary.main" sx={{ fontWeight: 800 }}>
                  {p.cutoff_mark}
                </Typography>
              ) : (
                <Typography key={`co-${p.id}`} variant="caption" color="text.secondary">
                  Check with institution
                </Typography>
              )
            ),
          },
          {
            label: "Direct Entry",
            differs: valuesDiffer(programmes.map((p) => p.direct_entry_text)),
            values: programmes.map((p) => (
              <Typography key={`de-${p.id}`} variant="caption" sx={{ lineHeight: 1.5 }}>
                {p.direct_entry_text && p.direct_entry_text !== "Not in supplied documents"
                  ? p.direct_entry_text
                  : "Check with institution"}
              </Typography>
            )),
          },
          {
            label: "Institution-specific notes",
            differs: valuesDiffer(programmes.map((p) => p.special_considerations_text || "none")),
            values: programmes.map((p) =>
              p.special_considerations_text ? (
                <Typography key={`sp-${p.id}`} variant="caption" color="secondary.main" sx={{ lineHeight: 1.5 }}>
                  {p.special_considerations_text.slice(0, 260)}
                  {p.special_considerations_text.length > 260 ? "..." : ""}
                </Typography>
              ) : (
                <Typography key={`sp-${p.id}`} variant="caption" color="text.secondary">
                  None specified
                </Typography>
              )
            ),
          },
        ]
      : [];

  return (
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="overline"
            sx={{ color: "rgba(255,255,255,0.72)", fontWeight: 700, display: "block" }}
          >
            Side-by-side institutional requirements
          </Typography>
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            Compare Schools
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.82)", mt: 1, maxWidth: 680, fontSize: { sm: "0.95rem" } }}
          >
            Compare up to {MAX_COMPARE} institutions side by side for course rank, competitiveness,
            UTME combinations, O&apos;Level subjects, and cut-off reference marks.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Stack spacing={2.5}>
          {programmes.length === 0 && !loading && (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                <Stack spacing={2.5}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                    <GitCompareArrows size={28} style={{ flexShrink: 0, marginTop: 2 }} />
                    <Box>
                      <Typography variant="h5" color="primary.main">
                        Pick a school &amp; course to start comparing
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        Search any school or course below to add it right away, or open one of these
                        popular courses:
                      </Typography>
                    </Box>
                  </Stack>

                  <TextField
                    fullWidth
                    size="small"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search school or course, e.g. UI Medicine, ABU Law, UNILAG Computer Science..."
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

                  {optionsLoading ? (
                    <Typography variant="caption" color="text.secondary">
                      Searching institutions...
                    </Typography>
                  ) : (
                    options.length > 0 && (
                      <Grid container spacing={1.5} sx={{ maxHeight: 280, overflowY: "auto" }}>
                        {options.slice(0, 12).map((opt) => (
                          <Grid key={opt.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                            <Paper
                              variant="outlined"
                              onClick={() => addSchoolById(opt.id)}
                              sx={{
                                p: 1.5,
                                cursor: "pointer",
                                "&:hover": { borderColor: "primary.main", bgcolor: "action.hover" },
                              }}
                            >
                              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 700, display: "block" }} noWrap>
                                    {opt.course_name}
                                  </Typography>
                                  <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }} noWrap>
                                    {opt.institution_name}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    {opt.ownership} · {opt.state}
                                  </Typography>
                                </Box>
                                <Plus size={16} />
                              </Stack>
                            </Paper>
                          </Grid>
                        ))}
                      </Grid>
                    )
                  )}

                  <Divider />
                  <Box>
                    <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, display: "block", mb: 1 }}>
                      Popular courses
                    </Typography>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {popularCourses.map((c) => (
                        <Chip
                          key={c.slug}
                          component={Link}
                          href={`/courses/${c.slug}`}
                          clickable
                          variant="outlined"
                          label={`${c.name} (${c.institution_count})`}
                          icon={<ArrowRight size={13} />}
                        />
                      ))}
                    </Stack>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          )}

          {programmes.length > 0 && (
            <>
              {programmes.length < MAX_COMPARE && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
                  <Stack spacing={1.75}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                      <Box>
                        <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 0.75 }}>
                          <Plus size={16} /> Add another school to compare ({programmes.length}/{MAX_COMPARE} selected)
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Showing other schools offering <strong>{activeCourseName}</strong>.
                        </Typography>
                      </Box>
                      <Button size="small" variant="outlined" onClick={() => setPickerOpen((o) => !o)}>
                        {pickerOpen ? "Hide search" : "Search all schools"}
                      </Button>
                    </Stack>

                    {quickAddRanked.length > 0 && (
                      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                          Quick add top-ranked:
                        </Typography>
                        {quickAddRanked.map((opt) => (
                          <Chip
                            key={opt.id}
                            clickable
                            size="small"
                            color="secondary"
                            variant="outlined"
                            icon={<Trophy size={12} />}
                            label={`#${opt.course_rank} ${opt.institution_code}`}
                            onClick={() => addSchoolById(opt.id)}
                          />
                        ))}
                      </Stack>
                    )}

                    <TextField
                      fullWidth
                      size="small"
                      value={pickerQuery}
                      onFocus={() => setPickerOpen(true)}
                      onChange={(e) => {
                        setPickerQuery(e.target.value);
                        setPickerOpen(true);
                      }}
                      placeholder={`Search another school offering ${activeCourseName} (e.g. UNILAG, ABU, OAU, UI)...`}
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

                    {pickerOpen && (
                      <Paper variant="outlined" sx={{ maxHeight: 240, overflowY: "auto", borderRadius: 2.5 }}>
                        {optionsLoading ? (
                          <Typography variant="caption" color="text.secondary" sx={{ p: 2, display: "block" }}>
                            Loading schools...
                          </Typography>
                        ) : options.length === 0 ? (
                          <Typography variant="caption" color="text.secondary" sx={{ p: 2, display: "block" }}>
                            No matching schools found. Try a different name or state.
                          </Typography>
                        ) : (
                          <List disablePadding dense>
                            {options.map((opt, idx) => (
                              <ListItemButton
                                key={opt.id}
                                divider={idx < options.length - 1}
                                onClick={() => addSchoolById(opt.id)}
                              >
                                <ListItemText
                                  primary={opt.institution_name}
                                  secondary={`${opt.ownership} · ${opt.state}${
                                    opt.course_rank ? ` · #${opt.course_rank} Top Ranked` : ""
                                  }`}
                                  primaryTypographyProps={{ fontWeight: 700, fontSize: "0.85rem" }}
                                />
                                <Chip size="small" color="secondary" variant="outlined" label="Add" icon={<Plus size={12} />} />
                              </ListItemButton>
                            ))}
                          </List>
                        )}
                      </Paper>
                    )}
                  </Stack>
                </Paper>
              )}

              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Chip size="small" color="secondary" label="Differs" />
                  <Typography variant="caption" color="text.secondary">
                    marks rows where the selected schools disagree.
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Bookmark size={14} />}
                    onClick={saveAllToShortlist}
                  >
                    Save shortlist
                  </Button>
                  <Button
                    size="small"
                    color="secondary"
                    onClick={() => {
                      clearCompare();
                      setProgrammes([]);
                      syncUrlIds([]);
                    }}
                  >
                    Clear comparison
                  </Button>
                </Stack>
              </Stack>

              {loading ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
                  <Typography variant="body2" color="text.secondary">
                    Updating comparison...
                  </Typography>
                </Paper>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3.5 }}>
                  <Table sx={{ minWidth: 680 }}>
                    <TableHead>
                      <TableRow sx={{ bgcolor: isDark ? "rgba(255,255,255,0.03)" : "rgba(16,42,67,0.03)" }}>
                        <TableCell sx={{ width: 190, verticalAlign: "top" }}>
                          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                            Requirement field
                          </Typography>
                        </TableCell>
                        {programmes.map((p) => (
                          <TableCell key={p.id} sx={{ minWidth: 210, verticalAlign: "top" }}>
                            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                              <Box>
                                <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 700, display: "block" }}>
                                  {p.course_name}
                                </Typography>
                                <Typography
                                  component={Link}
                                  href={`/programmes/${p.id}`}
                                  variant="subtitle2"
                                  color="primary.main"
                                  sx={{ fontWeight: 800, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
                                >
                                  {p.institution_name}
                                </Typography>
                              </Box>
                              <IconButton
                                size="small"
                                onClick={() => removeSchool(p.id)}
                                aria-label={`Remove ${p.institution_name}`}
                              >
                                <X size={16} />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row) => (
                        <TableRow
                          key={row.label}
                          sx={
                            row.differs
                              ? {
                                  bgcolor: isDark
                                    ? "rgba(244,143,177,0.06)"
                                    : "rgba(109,31,58,0.04)",
                                }
                              : undefined
                          }
                        >
                          <TableCell sx={{ verticalAlign: "top" }}>
                            <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                              {row.label}
                            </Typography>
                            {row.differs && (
                              <Chip size="small" color="secondary" label="Differs" sx={{ mt: 0.75, height: 22 }} />
                            )}
                          </TableCell>
                          {row.values.map((val, idx) => (
                            <TableCell key={idx} sx={{ verticalAlign: "top" }}>
                              {val}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell>
                          <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>
                            Full detail
                          </Typography>
                        </TableCell>
                        {programmes.map((p) => (
                          <TableCell key={`link-${p.id}`}>
                            <Button
                              fullWidth
                              component={Link}
                              href={`/programmes/${p.id}`}
                              variant="contained"
                              size="small"
                            >
                              View full requirements
                            </Button>
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
