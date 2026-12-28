"use client";

import React from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  Chip,
  Button,
  Alert,
  Stack,
  Link as MuiLink,
} from "@mui/material";
import { ArrowLeft, ExternalLink, Info, Sparkles, Trophy, Clock, Briefcase } from "lucide-react";
import type { ProgrammeDetail } from "@/lib/queries";
import { ProgrammeActions } from "./ProgrammeActions";
import { RevealOnScroll } from "./RevealOnScroll";
import { useTheme } from "./ThemeContext";
import { BRAND_NAVY, BRAND_NAVY_DARK } from "@/lib/muiTheme";

interface Props {
  prog: ProgrammeDetail;
  courseInfo: {
    duration_years?: string;
    career_opportunities?: string;
  } | null;
}

export function ProgrammeDetailClient({ prog, courseInfo }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const compulsoryUtme = prog.utme_clauses.filter((c) => c.requirement_type === "compulsory");
  const choiceUtmeGroups = Array.from(
    new Set(
      prog.utme_clauses
        .filter((c) => c.requirement_type === "choice_group" && c.group_label)
        .map((c) => c.group_label!)
    )
  );
  const hasUtmePills = compulsoryUtme.length > 0 || choiceUtmeGroups.length > 0;

  const compulsoryOlevel = prog.olevel_clauses.filter((c) => c.requirement_type === "compulsory");
  const choiceOlevelGroups = Array.from(
    new Set(
      prog.olevel_clauses
        .filter((c) => c.requirement_type === "choice_group" && c.group_label)
        .map((c) => c.group_label!)
    )
  );
  const hasOlevelPills = compulsoryOlevel.length > 0 || choiceOlevelGroups.length > 0;

  const utmeExtraNote =
    hasUtmePills && prog.has_institution_override && prog.utme_subjects_text.includes("Institution note:")
      ? prog.utme_subjects_text.split("Institution note:")[1]?.trim() || ""
      : "";

  const isDeMissing =
    !prog.direct_entry_text ||
    prog.direct_entry_text === "Not in supplied documents" ||
    prog.direct_entry_text === "Check directly with the institution.";

  return (
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="md">
          <Button
            component={Link}
            href={`/courses/${prog.course_slug}`}
            size="small"
            startIcon={<ArrowLeft size={15} />}
            sx={{ color: "rgba(255,255,255,0.8)", mb: 1, pl: 0, "&:hover": { color: "#fff" } }}
          >
            Back to {prog.course_name}
          </Button>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "flex-end" } }}
          >
            <Box>
              <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontWeight: 600 }}>
                Admission &amp; Subject Requirements
              </Typography>
              <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
                {prog.course_name}
              </Typography>
              <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.86)", mt: 0.5 }}>
                {prog.institution_name}
              </Typography>
            </Box>
            <ProgrammeActions
              programmeId={prog.id}
              course={{ id: prog.course_id, name: prog.course_name, slug: prog.course_slug }}
              institution={{
                id: prog.institution_id,
                name: prog.institution_name,
                slug: prog.institution_slug,
                state: prog.state,
                institution_type: prog.institution_type,
              }}
            />
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: 3 }}>
        <Stack spacing={2}>
          <Alert severity="info">
            Requirements shown are for <strong>{prog.institution_name}</strong> only. Other
            institutions offering {prog.course_name} may set different subject combinations or
            cut-offs.
          </Alert>

          {/* 1. Course Overview */}
          <RevealOnScroll>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={1.5}>
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    1. Course overview
                  </Typography>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}
                  >
                    <Box>
                      <MuiLink
                        component={Link}
                        href={`/institutions/${prog.institution_slug}`}
                        underline="hover"
                        sx={{ fontWeight: 700, color: "text.primary" }}
                      >
                        {prog.institution_name}
                      </MuiLink>
                      {prog.published_title.toLowerCase() !== prog.course_name.toLowerCase() && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          Programme title: {prog.published_title}
                        </Typography>
                      )}
                    </Box>
                    {prog.website && (
                      <Button
                        component="a"
                        href={prog.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="small"
                        endIcon={<ExternalLink size={14} />}
                      >
                        Official website
                      </Button>
                    )}
                  </Stack>

                  {prog.course_rank !== null && (
                    <Alert severity="success" icon={<Trophy size={18} />}>
                      <strong>
                        Top Ranked #{prog.course_rank} for {prog.course_name}
                      </strong>
                      {prog.ranking_note && ` — ${prog.ranking_note}`}
                    </Alert>
                  )}

                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                    <Chip size="small" color="primary" variant="outlined" label={prog.ownership} />
                    <Chip size="small" color="primary" variant="outlined" label={prog.institution_type} />
                    <Chip size="small" color="primary" variant="outlined" label={prog.state} />
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={prog.qualification || prog.programme_type}
                    />
                    {prog.competitiveness_tier && (
                      <Chip size="small" color="secondary" label={prog.competitiveness_tier} />
                    )}
                    {courseInfo?.duration_years && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<Clock size={14} />}
                        label={courseInfo.duration_years}
                      />
                    )}
                  </Stack>

                  {courseInfo?.career_opportunities && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start", pt: 0.5 }}>
                      <Briefcase size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                      <Typography variant="body2" color="text.secondary">
                        <strong>Career paths:</strong> {courseInfo.career_opportunities}
                      </Typography>
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 2. JAMB / UTME Subject Combination (deduplicated) */}
          <RevealOnScroll delayMs={50}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={1.5}>
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    2. JAMB / UTME subject combination
                  </Typography>
                  {hasUtmePills ? (
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {compulsoryUtme.map((c) => (
                        <Chip
                          key={c.id}
                          color="primary"
                          label={c.subject_name === "English Language" ? "Use of English" : c.subject_name}
                        />
                      ))}
                      {choiceUtmeGroups.map((lbl) => (
                        <Chip key={lbl} color="secondary" variant="outlined" label={lbl} />
                      ))}
                    </Stack>
                  ) : (
                    <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                      {prog.utme_subjects_text}
                    </Typography>
                  )}
                  {utmeExtraNote && (
                    <Typography variant="body2" color="text.secondary">
                      <strong>Institution note:</strong> {utmeExtraNote}
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 3. O'Level Requirements */}
          <RevealOnScroll delayMs={70}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack spacing={1.5}>
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    3. O&apos;Level requirements
                  </Typography>
                  {hasOlevelPills ? (
                    <>
                      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                        {compulsoryOlevel.map((c) => (
                          <Chip
                            key={c.id}
                            color="primary"
                            label={`${c.subject_name} (min ${c.min_grade})`}
                          />
                        ))}
                        {choiceOlevelGroups.map((lbl) => (
                          <Chip key={lbl} color="secondary" variant="outlined" label={lbl} />
                        ))}
                      </Stack>
                      {prog.olevel_summary_text &&
                        !prog.olevel_summary_text.toLowerCase().includes("confirm exact subject") && (
                          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                            {prog.olevel_summary_text}
                          </Typography>
                        )}
                    </>
                  ) : (
                    <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                      {prog.olevel_summary_text}
                    </Typography>
                  )}

                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", pt: 0.5 }}>
                    {prog.olevel_min_credits && (
                      <Chip
                        size="small"
                        color="primary"
                        variant="outlined"
                        label={`Minimum ${prog.olevel_min_credits} credit passes (C6 or better)`}
                      />
                    )}
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Accepted exams: ${prog.accepted_exams.join(", ")}`}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={
                        prog.olevel_max_sittings
                          ? `Maximum ${prog.olevel_max_sittings} sitting${prog.olevel_max_sittings > 1 ? "s" : ""}`
                          : "Number of sittings: check with the institution"
                      }
                    />
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 4. UTME Cut-Off Mark */}
          <RevealOnScroll delayMs={80}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800, mb: 1 }}>
                  4. UTME cut-off mark (information only)
                </Typography>
                {prog.cutoff_mark ? (
                  <>
                    <Typography variant="h3" color="primary.main" sx={{ mb: 0.5 }}>
                      {prog.cutoff_mark}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Reference figure ({prog.cutoff_type || "UTME"}). Cut-off marks change every
                      session and competitive courses often require higher departmental screening
                      scores.
                    </Typography>
                  </>
                ) : (
                  <Chip label="Check directly with the institution" variant="outlined" />
                )}
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 5. Direct Entry */}
          <RevealOnScroll delayMs={80}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800, mb: 1 }}>
                  5. Direct Entry
                </Typography>
                {!isDeMissing ? (
                  <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                    {prog.direct_entry_text}
                  </Typography>
                ) : (
                  <Chip label="Check directly with the institution" variant="outlined" />
                )}
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 6. Institution-specific considerations */}
          <RevealOnScroll delayMs={80}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800, mb: 1.5 }}>
                  6. Institution-specific considerations &amp; screening
                </Typography>
                {prog.special_considerations_text ? (
                  <Alert severity="warning" icon={<Sparkles size={18} />}>
                    <Typography variant="caption" sx={{ fontWeight: 800, textTransform: "uppercase", display: "block", mb: 0.5 }}>
                      Special Notes for {prog.institution_code}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: "pre-line", lineHeight: 1.6 }}>
                      {prog.special_considerations_text}
                    </Typography>
                  </Alert>
                ) : (
                  <Chip
                    color="secondary"
                    variant="outlined"
                    label="Post-UTME screening & extra conditions: check directly with the institution"
                  />
                )}
                {prog.additional_notes && (
                  <Typography variant="body2" sx={{ mt: 1.5 }}>
                    {prog.additional_notes}
                  </Typography>
                )}
              </CardContent>
            </Card>
          </RevealOnScroll>

          {/* 7. Important notes */}
          <RevealOnScroll delayMs={80}>
            <Card>
              <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                  <Info size={18} />
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    7. Important notes
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                  This page lists subject requirements for{" "}
                  <strong>{prog.institution_name}</strong> only. Requirements differ between
                  institutions and may be updated for new academic sessions. Tertiary Guide is a
                  course discovery and subject combination guide — not an admission decision or
                  eligibility assessment.
                </Typography>
              </CardContent>
            </Card>
          </RevealOnScroll>
        </Stack>
      </Container>
    </Box>
  );
}
