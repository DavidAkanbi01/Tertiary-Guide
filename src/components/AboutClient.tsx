"use client";

import React from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Card,
  CardContent,
  Alert,
  Typography,
  Stack,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Button,
  Link as MuiLink,
} from "@mui/material";
import { AlertCircle, CheckCircle2, Mail, Award, Compass, ArrowRight } from "lucide-react";
import { RevealOnScroll } from "./RevealOnScroll";
import { useTheme } from "./ThemeContext";
import { BRAND_NAVY, BRAND_NAVY_DARK } from "@/lib/muiTheme";

const SUPPORT_EMAIL = "theakanbiconsult@gmail.com";

export function AboutClient() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="md">
          <Typography
            variant="overline"
            sx={{ color: "rgba(255,255,255,0.72)", fontWeight: 700, display: "block" }}
          >
            Guidance, Standards &amp; Support
          </Typography>
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            About &amp; Methodology
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "rgba(255,255,255,0.82)", mt: 1, maxWidth: 660, fontSize: { sm: "0.95rem" } }}
          >
            How Tertiary Guide organizes Nigerian tertiary admission requirements, highlights
            competitive course rankings, and helps students explore academic pathways clearly.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: { xs: 3, sm: 4 } }}>
        <Stack spacing={2.5}>
          <RevealOnScroll>
            <Alert severity="warning" icon={<AlertCircle size={20} />}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
                Important Informational Disclaimer
              </Typography>
              <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                Tertiary Guide is a{" "}
                <strong>course discovery and subject combination guidance platform</strong>. It is{" "}
                <strong>not</strong> an admission eligibility checker, an admission probability
                calculator, a JAMB admission predictor, or a guarantee of admission. Cut-off marks,
                competitiveness labels, and course rankings are reference guides only. Always
                confirm current-session requirements directly with your chosen institution and JAMB.
              </Typography>
            </Alert>
          </RevealOnScroll>

          <RevealOnScroll delayMs={40}>
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800, mb: 1 }}>
                  Why Tertiary Guide exists
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                  Choosing a tertiary course in Nigeria means comparing requirements across hundreds
                  of Universities, Polytechnics, Monotechnics, Colleges of Education, and Innovation
                  Enterprise Institutions. Many students discover too late that a specific
                  university requires Further Mathematics, or treats Agricultural Science differently
                  from Biology. Tertiary Guide brings these institution-specific subject
                  combinations together in one searchable place so students, parents, and school
                  counsellors can compare options faster and with greater clarity.
                </Typography>
              </CardContent>
            </Card>
          </RevealOnScroll>

          <RevealOnScroll delayMs={70}>
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                  <Compass size={19} />
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    How course suggestions work
                  </Typography>
                </Stack>
                <List disablePadding>
                  {[
                    {
                      title: "Institution-level evaluation",
                      desc: "Every school's published requirements are compared individually against your entered O'Level subjects and grades — we never assume one universal rule fits every university.",
                    },
                    {
                      title: "Strict subject separation",
                      desc: "Mathematics is never equated with Further Mathematics, English Language is never confused with Literature in English, and Economics is kept separate from Commerce.",
                    },
                    {
                      title: "Clarity over inflated lists",
                      desc: "We avoid guessing or inventing subject combinations just to show more courses. When a requirement needs extra confirmation, we tell you clearly to check directly with the institution.",
                    },
                  ].map((item) => (
                    <ListItem key={item.title} disableGutters sx={{ alignItems: "flex-start" }}>
                      <ListItemIcon sx={{ minWidth: 32, mt: 0.5 }}>
                        <CheckCircle2 size={17} />
                      </ListItemIcon>
                      <ListItemText
                        primary={item.title}
                        secondary={item.desc}
                        primaryTypographyProps={{ fontWeight: 700, fontSize: "0.9rem" }}
                        secondaryTypographyProps={{ fontSize: "0.85rem", lineHeight: 1.6 }}
                      />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          </RevealOnScroll>

          <RevealOnScroll delayMs={90}>
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                  <Award size={19} />
                  <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                    Course rankings &amp; competitiveness
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                  For major courses, Tertiary Guide highlights nationally recognized institutions
                  (such as UI, UNILAG, OAU, ABU Zaria, UNN, FUTA, UNIBEN, UNILORIN, Covenant, and
                  others) alongside competitiveness tiers (<em>Very Competitive</em>,{" "}
                  <em>Highly Competitive</em>, <em>Moderately Competitive</em>, and{" "}
                  <em>Accessible</em>). These rankings reflect historical academic standing,
                  accreditation pedigree, teaching hospitals or lab infrastructure, employer
                  reputation, and admissions demand — strictly as a discovery guide, never a final
                  verdict on quality.
                </Typography>
              </CardContent>
            </Card>
          </RevealOnScroll>

          <RevealOnScroll delayMs={110}>
            <Card id="contact" sx={{ scrollMarginTop: 96 }}>
              <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "center" } }}
                >
                  <Stack spacing={0.75}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Mail size={19} />
                      <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                        Contact &amp; Support
                      </Typography>
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520, lineHeight: 1.6 }}>
                      Spotted an outdated subject requirement, a missing institution, or have
                      feedback to improve Tertiary Guide? Reach out directly and we will review and
                      update it.
                    </Typography>
                    <MuiLink
                      href={`mailto:${SUPPORT_EMAIL}`}
                      underline="hover"
                      sx={{ fontWeight: 700, fontSize: "0.95rem" }}
                    >
                      {SUPPORT_EMAIL}
                    </MuiLink>
                  </Stack>
                  <Button
                    component={Link}
                    href="/courses"
                    variant="contained"
                    endIcon={<ArrowRight size={16} />}
                    sx={{ flexShrink: 0 }}
                  >
                    Explore Courses
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </RevealOnScroll>
        </Stack>
      </Container>
    </Box>
  );
}
