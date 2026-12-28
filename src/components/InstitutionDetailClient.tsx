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
  Stack,
  Divider,
} from "@mui/material";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  MapPin,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";
import { RevealOnScroll } from "./RevealOnScroll";
import { BRAND_NAVY, BRAND_NAVY_DARK, BRAND_BURGUNDY } from "@/lib/muiTheme";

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
    course_rank: number | null;
    competitiveness_tier: string;
    ranking_note: string;
    verification_status: string;
    course_name: string;
    course_slug: string;
    source_filename: string;
  }>;
}

export function InstitutionDetailClient({ institution, programmes }: Props) {
  const { isInstitutionSaved, toggleSavedInstitution } = useShortlist();
  const { theme } = useTheme();
  const isDark = theme === "dark";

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
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Button
            component={Link}
            href="/institutions"
            size="small"
            startIcon={<ArrowLeft size={15} />}
            sx={{ color: "rgba(255,255,255,0.8)", mb: 1, pl: 0, "&:hover": { color: "#fff" } }}
          >
            Back to Institutions Directory
          </Button>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", md: "flex-end" } }}
          >
            <Stack spacing={0.75}>
              <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.8)" }}>
                {institution.ownership} · {institution.institution_type} ·{" "}
                <Box component="span" sx={{ fontFamily: "monospace" }}>
                  Code: {institution.code}
                </Box>
              </Typography>
              <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2.1rem" } }}>
                {institution.name}
              </Typography>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "rgba(255,255,255,0.82)" }}>
                <MapPin size={15} />
                <Typography variant="body2">{institution.location || institution.state}</Typography>
              </Stack>
            </Stack>

            <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: "wrap" }}>
              {institution.website && (
                <Button
                  component="a"
                  href={institution.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="outlined"
                  endIcon={<ExternalLink size={15} />}
                  sx={{
                    color: "#fff",
                    borderColor: "rgba(255,255,255,0.4)",
                    bgcolor: "rgba(255,255,255,0.08)",
                    "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.18)" },
                  }}
                >
                  Official website
                </Button>
              )}
              <Button
                variant="contained"
                onClick={() =>
                  toggleSavedInstitution({
                    id: institution.id,
                    name: institution.name,
                    slug: institution.slug,
                    state: institution.state,
                    institution_type: institution.institution_type,
                  })
                }
                startIcon={saved ? <BookmarkCheck size={16} color={BRAND_BURGUNDY} /> : <Bookmark size={16} />}
                sx={{
                  bgcolor: "#fff",
                  color: BRAND_NAVY,
                  "&:hover": { bgcolor: "#E8EEF5" },
                }}
              >
                {saved ? "Saved" : "Save institution"}
              </Button>
            </Stack>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 7 }}>
                <TextField
                  fullWidth
                  size="small"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={`Search ${programmes.length} courses offered at ${institution.name}...`}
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
              <Grid size={{ xs: 12, md: 5 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="inst-fac-label">Faculty</InputLabel>
                  <Select
                    labelId="inst-fac-label"
                    label="Faculty"
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                  >
                    <MenuItem value="all">All faculties ({faculties.length})</MenuItem>
                    {faculties.map((f) => (
                      <MenuItem key={f} value={f}>
                        {f}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Paper>

          <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
            Offered programmes ({filtered.length})
          </Typography>

          {filtered.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 4 }}>
              <Typography variant="body2" color="text.secondary">
                No courses found for this filter.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {filtered.map((p, idx) => (
                <Grid key={p.id} size={{ xs: 12, md: 6 }}>
                  <RevealOnScroll delayMs={(idx % 4) * 40}>
                    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                      <CardContent sx={{ flex: 1, pb: 1 }}>
                        <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                          <Box>
                            <Typography
                              component={Link}
                              href={`/programmes/${p.id}`}
                              variant="subtitle1"
                              sx={{
                                fontWeight: 800,
                                color: "primary.main",
                                textDecoration: "none",
                                "&:hover": { color: "secondary.main" },
                              }}
                            >
                              {p.course_name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              {p.faculty_name} · {p.qualification}
                            </Typography>
                          </Box>
                          {p.course_rank !== null && (
                            <Chip
                              size="small"
                              color="secondary"
                              icon={<Trophy size={12} />}
                              label={`#${p.course_rank}`}
                            />
                          )}
                        </Stack>

                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1 }}>
                          {p.competitiveness_tier && (
                            <Chip size="small" variant="outlined" label={p.competitiveness_tier} />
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

                        <Typography variant="caption" sx={{ display: "block", mt: 1.25 }}>
                          <strong>UTME:</strong> Use of English + {p.utme_subjects_text}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            mt: 0.5,
                          }}
                        >
                          <strong>O&apos;Level:</strong> {p.olevel_summary_text}
                        </Typography>
                      </CardContent>
                      <Divider />
                      <CardActions sx={{ justifyContent: "flex-end", px: 2, py: 1 }}>
                        <Button component={Link} href={`/programmes/${p.id}`} size="small">
                          View requirements →
                        </Button>
                      </CardActions>
                    </Card>
                  </RevealOnScroll>
                </Grid>
              ))}
            </Grid>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
