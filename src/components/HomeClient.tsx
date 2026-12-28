"use client";

import React from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Grid,
  Stack,
  Typography,
  Chip,
  Card,
  CardContent,
  CardActionArea,
  Paper,
  Button,
  Divider,
} from "@mui/material";
import { ArrowRight, CheckCircle2, FileText, Scale } from "lucide-react";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { RevealOnScroll } from "@/components/RevealOnScroll";
import { useTheme } from "@/components/ThemeContext";
import {
  BRAND_NAVY,
  BRAND_NAVY_DARK,
  BRAND_NAVY_HOVER,
  BRAND_BURGUNDY,
  BRAND_BURGUNDY_DARK,
  BRAND_BURGUNDY_HOVER,
} from "@/lib/muiTheme";

interface HomeClientProps {
  stats: {
    totalInstitutions: number;
    totalCourses: number;
    totalProgrammes: number;
  };
  popularCourses: Array<{ name: string; slug: string; institution_count: number }>;
  institutionCards: Array<{ title: string; desc: string; count: number; href: string }>;
}

export function HomeClient({ stats, popularCourses, institutionCards }: HomeClientProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Box>
      {/* HERO SECTION */}
      <Container maxWidth="lg" sx={{ pt: { xs: 3, sm: 5 }, pb: { xs: 4, sm: 5 } }}>
        <Grid container spacing={{ xs: 4, lg: 5 }} sx={{ alignItems: "flex-start" }}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <Stack spacing={2.5}>
              <Box>
                <Chip
                  label="Course and Pathway Discovery for Nigeria"
                  color="secondary"
                  size="small"
                  sx={{
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    fontSize: "0.68rem",
                    px: 0.5,
                  }}
                />
              </Box>

              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: "1.8rem", sm: "2.5rem", lg: "2.8rem" },
                  lineHeight: 1.16,
                  color: "primary.main",
                }}
              >
                Discover{" "}
                <Box component="span" sx={{ color: "secondary.main" }}>
                  what you can study.
                </Box>{" "}
                Understand{" "}
                <Box component="span" sx={{ color: "secondary.main" }}>
                  what you need.
                </Box>{" "}
                Explore{" "}
                <Box component="span" sx={{ color: "secondary.main" }}>
                  where you can study.
                </Box>
              </Typography>

              <Typography
                variant="body1"
                color="text.secondary"
                sx={{ maxWidth: 580, lineHeight: 1.65, fontSize: { xs: "0.925rem", sm: "1rem" } }}
              >
                Search {stats.totalCourses.toLocaleString()} courses across{" "}
                {stats.totalInstitutions.toLocaleString()} Nigerian tertiary institutions for
                JAMB/UTME and O&apos;Level subject combinations — or enter your WAEC/NECO results to
                explore possible academic pathways.
              </Typography>

              <HomeSearchBar
                popularCourses={popularCourses.map((c) => ({ name: c.name, slug: c.slug }))}
              />
            </Stack>
          </Grid>

          {/* Right-side Pathway Preview Card */}
          <Grid size={{ xs: 12, lg: 5 }}>
            <Paper
              elevation={4}
              sx={{
                bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
                color: "#fff",
                borderRadius: 5,
                p: { xs: 2.5, sm: 3 },
              }}
            >
              <Paper
                variant="outlined"
                sx={{
                  bgcolor: "background.paper",
                  color: "text.primary",
                  borderRadius: 3.5,
                  p: { xs: 2, sm: 2.5 },
                }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: "space-between", alignItems: "center", mb: 1.5 }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "primary.main" }}>
                    Your possible pathways
                  </Typography>
                  <Chip size="small" label="Illustrative view" variant="outlined" />
                </Stack>

                <Stack divider={<Divider flexItem />} spacing={0}>
                  {[
                    {
                      name: "Computer Science",
                      sub: "Matches: English, Maths, Physics",
                      badge: "Subjects match",
                      color: "primary" as const,
                    },
                    {
                      name: "Mechanical Engineering",
                      sub: "May be missing: Chemistry",
                      badge: "Subject to add",
                      color: "secondary" as const,
                    },
                    {
                      name: "Medicine and Surgery",
                      sub: "May be missing: Biology",
                      badge: "Subject to add",
                      color: "secondary" as const,
                    },
                  ].map((item) => (
                    <Stack
                      key={item.name}
                      direction="row"
                      spacing={1.5}
                      sx={{ py: 1.5, justifyContent: "space-between", alignItems: "center" }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "primary.main" }}>
                          {item.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.sub}
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        label={item.badge}
                        color={item.color}
                        variant="outlined"
                        sx={{ flexShrink: 0 }}
                      />
                    </Stack>
                  ))}
                </Stack>
              </Paper>

              <Paper
                elevation={2}
                sx={{
                  mt: -1.5,
                  mx: 1.5,
                  p: 2,
                  borderRadius: 3.5,
                  bgcolor: isDark ? BRAND_BURGUNDY_DARK : BRAND_BURGUNDY,
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: "rgba(255,255,255,0.75)", fontWeight: 700, lineHeight: 1.2 }}
                >
                  School-by-School Clarity
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: "#fff", mt: 0.25 }}>
                  {stats.totalProgrammes.toLocaleString()} institution-specific course guides
                </Typography>
                <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.82)" }}>
                  Compare top-ranked schools, competitiveness levels, and exact subject combinations
                </Typography>
              </Paper>
            </Paper>
          </Grid>
        </Grid>

        {/* Path A & Path B Cards */}
        <Grid container spacing={2.5} sx={{ mt: { xs: 3, sm: 5 } }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <RevealOnScroll delayMs={40}>
              <Card
                sx={{
                  bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
                  color: "#fff",
                  border: "none",
                  borderRadius: 4.5,
                  "&:hover": {
                    bgcolor: isDark ? "#1F4168" : BRAND_NAVY_HOVER,
                    transform: "translateY(-3px)",
                  },
                }}
              >
                <CardActionArea
                  component={Link}
                  href="/courses"
                  sx={{
                    p: { xs: 3, sm: 3.5 },
                    minHeight: 205,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                  }}
                >
                  <Box>
                    <Chip
                      label="Path A"
                      size="small"
                      sx={{
                        bgcolor: "rgba(255,255,255,0.16)",
                        color: "#fff",
                        fontWeight: 700,
                        mb: 2,
                      }}
                    />
                    <Typography variant="h5" sx={{ color: "#fff", mb: 1 }}>
                      I Know What I Want to Study
                    </Typography>
                    <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.82)", maxWidth: 440 }}>
                      Search a course and see every Nigerian institution offering it, the JAMB
                      subject combination, WAEC/NECO O&apos;Level subjects, and each school&apos;s
                      ranking and competitiveness.
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 2.5, alignItems: "center", fontWeight: 700, fontSize: "0.9rem" }}
                  >
                    <span>Search a course</span>
                    <ArrowRight size={16} />
                  </Stack>
                </CardActionArea>
              </Card>
            </RevealOnScroll>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <RevealOnScroll delayMs={100}>
              <Card
                sx={{
                  bgcolor: isDark ? BRAND_BURGUNDY_DARK : BRAND_BURGUNDY,
                  color: "#fff",
                  border: "none",
                  borderRadius: 4.5,
                  "&:hover": {
                    bgcolor: isDark ? "#9B2C54" : BRAND_BURGUNDY_HOVER,
                    transform: "translateY(-3px)",
                  },
                }}
              >
                <CardActionArea
                  component={Link}
                  href="/discover"
                  sx={{
                    p: { xs: 3, sm: 3.5 },
                    minHeight: 205,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                  }}
                >
                  <Box>
                    <Chip
                      label="Path B"
                      size="small"
                      sx={{
                        bgcolor: "rgba(255,255,255,0.18)",
                        color: "#fff",
                        fontWeight: 700,
                        mb: 2,
                      }}
                    />
                    <Typography variant="h5" sx={{ color: "#fff", mb: 1 }}>
                      Help Me Discover What I Can Study
                    </Typography>
                    <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.88)", maxWidth: 440 }}>
                      Enter your WAEC, NECO, or NABTEB results and explore possible academic
                      pathways, the subjects that match, what may be missing, and how institutions
                      differ.
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ mt: 2.5, alignItems: "center", fontWeight: 700, fontSize: "0.9rem" }}
                  >
                    <span>Discover my pathways</span>
                    <ArrowRight size={16} />
                  </Stack>
                </CardActionArea>
              </Card>
            </RevealOnScroll>
          </Grid>
        </Grid>

        {/* TRUST STRIP */}
        <RevealOnScroll delayMs={140}>
          <Paper
            variant="outlined"
            sx={{
              mt: 3,
              px: 2.5,
              py: 1.75,
              borderRadius: 3.5,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            {[
              "Institution-specific UTME & O'Level guides",
              "Top-ranked schools & competitiveness indicators",
              "Possible pathways, never admission guarantees",
            ].map((text) => (
              <Stack key={text} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Box
                  component="span"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    bgcolor: BRAND_BURGUNDY,
                    flexShrink: 0,
                  }}
                />
                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: "0.825rem" }}>
                  {text}
                </Typography>
              </Stack>
            ))}
          </Paper>
        </RevealOnScroll>
      </Container>

      {/* HOW IT WORKS */}
      <Container maxWidth="lg" sx={{ py: { xs: 4, sm: 5 } }}>
        <RevealOnScroll>
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            How it works
          </Typography>
          <Typography variant="h4" color="primary.main" sx={{ mb: 3, fontSize: { xs: "1.5rem", sm: "1.875rem" } }}>
            Three steps from curiosity to a shortlist
          </Typography>
        </RevealOnScroll>
        <Grid container spacing={2.5}>
          {[
            {
              num: "01",
              title: "Choose your starting point",
              desc: "Begin with a course you already have in mind, or start from the O'Level subjects and grades you already have.",
            },
            {
              num: "02",
              title: "Understand what you need",
              desc: "Review JAMB subject combinations, WAEC/NECO subjects and grades, competitiveness levels, and institution-specific considerations.",
            },
            {
              num: "03",
              title: "Explore and compare",
              desc: "Put institutions side by side to see exact requirement differences and save a shortlist to revisit anytime.",
            },
          ].map((step, idx) => (
            <Grid key={step.num} size={{ xs: 12, md: 4 }}>
              <RevealOnScroll delayMs={idx * 70}>
                <Card sx={{ height: "100%" }}>
                  <CardContent sx={{ p: 3 }}>
                    <Typography variant="h4" sx={{ color: "secondary.main", mb: 1.5 }}>
                      {step.num}
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "primary.main", mb: 0.75 }}>
                      {step.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                      {step.desc}
                    </Typography>
                  </CardContent>
                </Card>
              </RevealOnScroll>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* DISCOVER PATHWAYS EXPLANATION */}
      <Container maxWidth="lg" sx={{ py: { xs: 4, sm: 5 } }}>
        <RevealOnScroll>
          <Grid container spacing={4} sx={{ alignItems: "center" }}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Stack spacing={2}>
                <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                  Discover Pathways
                </Typography>
                <Typography variant="h4" color="primary.main" sx={{ fontSize: { xs: "1.5rem", sm: "1.875rem" } }}>
                  See what your results can lead to
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                  We compare your entered subjects and grades against each institution&apos;s
                  published O&apos;Level requirements. Every suggestion explains itself clearly —
                  nothing is hidden behind an opaque score or probability estimate.
                </Typography>
                <Grid container spacing={2} sx={{ pt: 1 }}>
                  {[
                    { title: "Why it was suggested", desc: "Exact subjects in your profile that matched" },
                    { title: "What matches", desc: "Your entered subjects and recorded grades" },
                    { title: "What may be missing", desc: "Subjects or grades worth paying attention to" },
                    { title: "JAMB combination", desc: "UTME subjects for each school" },
                    { title: "Institutions", desc: "Every school offering the course" },
                    { title: "Differences", desc: "Where institutions set distinct requirements" },
                  ].map((item) => (
                    <Grid key={item.title} size={{ xs: 12, sm: 6 }}>
                      <Box sx={{ borderLeft: `3px solid ${BRAND_BURGUNDY}`, pl: 1.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "primary.main" }}>
                          {item.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.desc}
                        </Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, lg: 6 }}>
              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}
                  >
                    <Box>
                      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                        Pathway explanation preview
                      </Typography>
                      <Typography variant="h5" color="primary.main">
                        Computer Science
                      </Typography>
                    </Box>
                    <Chip size="small" color="primary" label="Subjects match" variant="outlined" />
                  </Stack>

                  <Stack divider={<Divider flexItem />} spacing={0} sx={{ mb: 2.5 }}>
                    <Stack direction="row" sx={{ py: 1.25, justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">
                        Why suggested
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, textAlign: "right" }}>
                        English, Mathematics, Physics, Chemistry
                      </Typography>
                    </Stack>
                    <Stack direction="row" sx={{ py: 1.25, justifyContent: "space-between", gap: 2 }}>
                      <Typography variant="body2" color="text.secondary">
                        JAMB combination
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, textAlign: "right" }}>
                        Use of English, Maths, Physics + 1
                      </Typography>
                    </Stack>
                    <Stack direction="row" sx={{ py: 1.25, justifyContent: "space-between", gap: 2, alignItems: "center" }}>
                      <Typography variant="body2" color="text.secondary">
                        Institution variation
                      </Typography>
                      <Chip
                        size="small"
                        color="secondary"
                        variant="outlined"
                        label="UNILAG also lists Further Maths"
                      />
                    </Stack>
                    <Stack direction="row" sx={{ py: 1.25, justifyContent: "space-between", gap: 2, alignItems: "center" }}>
                      <Typography variant="body2" color="text.secondary">
                        Competitiveness
                      </Typography>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", fontWeight: 700 }}>
                        <CheckCircle2 size={16} color={BRAND_BURGUNDY} />
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          Ranked schools highlighted
                        </Typography>
                      </Stack>
                    </Stack>
                  </Stack>

                  <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                    <Button
                      component={Link}
                      href="/discover"
                      variant="contained"
                      color="secondary"
                      endIcon={<ArrowRight size={16} />}
                    >
                      Try with your O&apos;Level results
                    </Button>
                    <Button
                      component={Link}
                      href="/courses/computer-science"
                      variant="outlined"
                      color="primary"
                    >
                      Explore Computer Science
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </RevealOnScroll>
      </Container>

      {/* POPULAR COURSES */}
      <Container maxWidth="lg" sx={{ py: { xs: 3, sm: 4 } }}>
        <RevealOnScroll>
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "flex-end", mb: 2.5, gap: 2 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Popular courses
              </Typography>
              <Typography variant="h4" color="primary.main" sx={{ fontSize: { xs: "1.4rem", sm: "1.875rem" } }}>
                Start with a course people search for
              </Typography>
            </Box>
            <Button
              component={Link}
              href="/courses"
              color="secondary"
              endIcon={<ArrowRight size={16} />}
              sx={{ flexShrink: 0 }}
            >
              View all
            </Button>
          </Stack>

          <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: "wrap" }}>
            {popularCourses.map((c) => (
              <Chip
                key={c.slug}
                component={Link}
                href={`/courses/${c.slug}`}
                clickable
                variant="outlined"
                label={`${c.name} (${c.institution_count})`}
                sx={{
                  bgcolor: "background.paper",
                  py: 2.25,
                  px: 0.75,
                  fontSize: "0.85rem",
                  fontWeight: 600,
                }}
              />
            ))}
          </Stack>
        </RevealOnScroll>
      </Container>

      {/* BROWSE BY INSTITUTION TYPE */}
      <Container maxWidth="lg" sx={{ py: { xs: 4, sm: 5 } }}>
        <RevealOnScroll>
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "flex-end", mb: 2.5, gap: 2 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Institutions
              </Typography>
              <Typography variant="h4" color="primary.main" sx={{ fontSize: { xs: "1.4rem", sm: "1.875rem" } }}>
                Browse by institution type
              </Typography>
            </Box>
            <Button
              component={Link}
              href="/institutions"
              color="secondary"
              endIcon={<ArrowRight size={16} />}
              sx={{ flexShrink: 0 }}
            >
              Full directory
            </Button>
          </Stack>
        </RevealOnScroll>

        <Grid container spacing={2}>
          {institutionCards.map((card, idx) => (
            <Grid key={card.title} size={{ xs: 12, sm: 6, lg: 4 }}>
              <RevealOnScroll delayMs={idx * 50}>
                <Card sx={{ height: "100%" }}>
                  <CardActionArea component={Link} href={card.href} sx={{ height: "100%" }}>
                    <CardContent sx={{ p: 2.5 }}>
                      <Stack
                        direction="row"
                        sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.75, gap: 1 }}
                      >
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "primary.main" }}>
                          {card.title}
                        </Typography>
                        <Chip size="small" label={card.count} color="primary" variant="outlined" />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {card.desc}
                      </Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </RevealOnScroll>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* BOTTOM CTA */}
      <Container maxWidth="lg" sx={{ pt: 2, pb: 4 }}>
        <RevealOnScroll>
          <Paper
            elevation={3}
            sx={{
              bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
              color: "#fff",
              borderRadius: 5,
              p: { xs: 3.5, sm: 5 },
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              alignItems: { xs: "flex-start", md: "center" },
              justifyContent: "space-between",
              gap: 3,
            }}
          >
            <Box>
              <Typography variant="h4" sx={{ color: "#fff", fontSize: { xs: "1.45rem", sm: "1.85rem" } }}>
                Start with the course, or start with your results.
              </Typography>
              <Stack
                direction="row"
                spacing={2.5}
                useFlexGap
                sx={{ mt: 1.5, flexWrap: "wrap", color: "rgba(255,255,255,0.78)" }}
              >
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <FileText size={16} />
                  <Typography variant="body2">
                    {stats.totalInstitutions.toLocaleString()} institutions indexed
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  <Scale size={16} />
                  <Typography variant="body2">Compare schools side by side</Typography>
                </Stack>
              </Stack>
            </Box>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap", flexShrink: 0 }}>
              <Button
                component={Link}
                href="/courses"
                variant="contained"
                size="large"
                sx={{
                  bgcolor: "#fff",
                  color: BRAND_NAVY,
                  borderRadius: 999,
                  "&:hover": { bgcolor: "#E8EEF5" },
                }}
              >
                Find a course
              </Button>
              <Button
                component={Link}
                href="/discover"
                variant="contained"
                size="large"
                sx={{
                  bgcolor: BRAND_BURGUNDY,
                  color: "#fff",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.22)",
                  "&:hover": { bgcolor: BRAND_BURGUNDY_HOVER },
                }}
              >
                Discover my pathways
              </Button>
            </Stack>
          </Paper>
        </RevealOnScroll>
      </Container>
    </Box>
  );
}
