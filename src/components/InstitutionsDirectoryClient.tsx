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
  Stack,
} from "@mui/material";
import { Search, Bookmark, BookmarkCheck, ArrowRight, Building2, MapPin } from "lucide-react";
import type { InstitutionListItem } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";
import { VerificationBadge } from "./VerificationBadge";
import { useTheme } from "./ThemeContext";
import { RevealOnScroll } from "./RevealOnScroll";
import { BRAND_NAVY, BRAND_NAVY_DARK, BRAND_BURGUNDY } from "@/lib/muiTheme";

interface Props {
  initialItems: InstitutionListItem[];
  initialTotal: number;
  states: string[];
  types: string[];
  initialQuery: string;
  initialState: string;
  initialType: string;
  initialOwnership: string;
  initialPage: number;
}

export function InstitutionsDirectoryClient({
  initialItems,
  initialTotal,
  states,
  types,
  initialQuery,
  initialState,
  initialType,
  initialOwnership,
  initialPage,
}: Props) {
  const { isInstitutionSaved, toggleSavedInstitution } = useShortlist();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [q, setQ] = useState(initialQuery);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [institutionType, setInstitutionType] = useState(initialType);
  const [ownership, setOwnership] = useState(initialOwnership);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<InstitutionListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        q,
        state: stateFilter,
        institutionType,
        ownership,
        page: String(page),
        limit: "24",
      });
      const res = await fetch(`/api/institutions?${sp}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [q, stateFilter, institutionType, ownership, page]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="overline"
            sx={{ color: "rgba(255,255,255,0.72)", fontWeight: 700, display: "block" }}
          >
            Nigerian Tertiary Institution Directory
          </Typography>
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            Find Institutions
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.82)", mt: 1, maxWidth: 680, fontSize: { sm: "0.95rem" } }}
          >
            Browse Universities, Polytechnics, Monotechnics, Colleges of Education, and Innovation
            Enterprise Institutions by state, ownership, and category.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <TextField
                  fullWidth
                  size="small"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search institution name or code (e.g. UNILAG, ABU)..."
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
              <Grid size={{ xs: 12, sm: 4, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="inst-state-label">State</InputLabel>
                  <Select
                    labelId="inst-state-label"
                    label="State"
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="all">All states</MenuItem>
                    {states.map((s) => (
                      <MenuItem key={s} value={s}>
                        {s}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="inst-type-label">Type</InputLabel>
                  <Select
                    labelId="inst-type-label"
                    label="Type"
                    value={institutionType}
                    onChange={(e) => {
                      setInstitutionType(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="all">All types</MenuItem>
                    {types.map((t) => (
                      <MenuItem key={t} value={t}>
                        {t}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel id="inst-own-label">Ownership</InputLabel>
                  <Select
                    labelId="inst-own-label"
                    label="Ownership"
                    value={ownership}
                    onChange={(e) => {
                      setOwnership(e.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="all">All ownership</MenuItem>
                    <MenuItem value="Federal">Federal</MenuItem>
                    <MenuItem value="State">State</MenuItem>
                    <MenuItem value="Private">Private</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Stack direction="row" sx={{ mt: 1.5, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Showing <strong>{items.length}</strong> of{" "}
                <strong>{total.toLocaleString()}</strong> institutions
              </Typography>
              {(q || stateFilter !== "all" || institutionType !== "all" || ownership !== "all") && (
                <Button
                  size="small"
                  color="secondary"
                  onClick={() => {
                    setQ("");
                    setStateFilter("all");
                    setInstitutionType("all");
                    setOwnership("all");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Stack>
          </Paper>

          {loading ? (
            <Grid container spacing={2}>
              {Array.from({ length: 6 }).map((_, idx) => (
                <Grid key={idx} size={{ xs: 12, sm: 6, lg: 4 }}>
                  <Card>
                    <CardContent>
                      <Skeleton variant="text" width="75%" height={28} />
                      <Skeleton variant="text" width="50%" height={20} />
                      <Skeleton variant="rounded" width="100%" height={38} sx={{ mt: 2 }} />
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : items.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 5, textAlign: "center", borderRadius: 4 }}>
              <Building2 size={32} style={{ opacity: 0.45, margin: "0 auto 8px" }} />
              <Typography variant="h6" color="primary.main">
                No institutions match these filters
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Clear a filter or try a different search term.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {items.map((inst, idx) => {
                const saved = isInstitutionSaved(inst.id);
                return (
                  <Grid key={inst.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                    <RevealOnScroll delayMs={(idx % 6) * 40}>
                      <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                        <CardContent sx={{ flex: 1, pb: 1 }}>
                          <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                            <Typography
                              component={Link}
                              href={`/institutions/${inst.slug}`}
                              variant="subtitle1"
                              sx={{
                                fontWeight: 800,
                                color: "primary.main",
                                textDecoration: "none",
                                lineHeight: 1.3,
                                "&:hover": { color: "secondary.main" },
                              }}
                            >
                              {inst.name}
                            </Typography>
                            <IconButton
                              size="small"
                              onClick={() =>
                                toggleSavedInstitution({
                                  id: inst.id,
                                  name: inst.name,
                                  slug: inst.slug,
                                  state: inst.state,
                                  institution_type: inst.institution_type,
                                })
                              }
                              aria-label={saved ? "Remove from shortlist" : "Save institution"}
                            >
                              {saved ? (
                                <BookmarkCheck size={19} color={BRAND_BURGUNDY} />
                              ) : (
                                <Bookmark size={19} />
                              )}
                            </IconButton>
                          </Stack>

                          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.75, color: "text.secondary" }}>
                            <MapPin size={14} />
                            <Typography variant="caption">
                              {inst.state} · <Box component="span" sx={{ fontFamily: "monospace" }}>{inst.code}</Box>
                            </Typography>
                          </Stack>

                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                            <Chip size="small" color="primary" variant="outlined" label={inst.ownership} />
                            <Chip size="small" variant="outlined" label={inst.institution_type} />
                            <Chip size="small" color="primary" label={`${inst.programme_count} courses`} />
                            {inst.verification_status === "Verified" && (
                              <VerificationBadge status={inst.verification_status} />
                            )}
                          </Stack>
                        </CardContent>
                        <CardActions sx={{ px: 2, pb: 2, pt: 0.5 }}>
                          <Button
                            fullWidth
                            component={Link}
                            href={`/institutions/${inst.slug}`}
                            variant="outlined"
                            size="small"
                            endIcon={<ArrowRight size={15} />}
                          >
                            View offered courses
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
