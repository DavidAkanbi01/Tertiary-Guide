"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AppBar,
  Toolbar,
  Container,
  Box,
  Stack,
  Button,
  IconButton,
  Tooltip,
  Badge,
  Tabs,
  Tab,
  Paper,
  Grid,
  Typography,
  Divider,
  Link as MuiLink,
  useMediaQuery,
} from "@mui/material";
import { useTheme as useMuiTheme } from "@mui/material/styles";
import {
  Home,
  BookOpen,
  Building2,
  Compass,
  GitCompareArrows,
  Bookmark,
  X,
  ArrowRight,
  Mail,
  Sun,
  Moon,
} from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";
import {
  BRAND_NAVY,
  BRAND_NAVY_DARK,
  BRAND_BURGUNDY,
  BRAND_BURGUNDY_HOVER,
} from "@/lib/muiTheme";

const SUPPORT_EMAIL = "theakanbiconsult@gmail.com";

const DESKTOP_LINKS = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Explore Courses" },
  { href: "/institutions", label: "Find Institutions" },
  { href: "/discover", label: "Discover Pathways" },
  { href: "/compare", label: "Compare Schools" },
];

const MOBILE_LINKS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/institutions", label: "Schools", icon: Building2 },
  { href: "/discover", label: "Pathways", icon: Compass },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/dashboard", label: "Saved", icon: Bookmark },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const muiTheme = useMuiTheme();
  const isDesktop = useMediaQuery(muiTheme.breakpoints.up("md"));
  const { compareIds, clearCompare, savedCourses, savedInstitutions } = useShortlist();
  const { theme, toggleTheme } = useTheme();
  const savedTotal = savedCourses.length + savedInstitutions.length;
  const isDark = theme === "dark";

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const activeMobileTab = MOBILE_LINKS.findIndex((item) => isActive(item.href));

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
        color: "text.primary",
      }}
    >
      {/* Top Material UI AppBar */}
      <AppBar position="sticky" color="inherit" elevation={0}>
        <Container maxWidth="lg">
          <Toolbar
            disableGutters
            sx={{
              minHeight: { xs: 56, sm: 64 },
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <MuiLink
              component={Link}
              href="/"
              underline="none"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1.25,
                fontWeight: 800,
                fontSize: { xs: "1rem", sm: "1.125rem" },
                letterSpacing: "-0.02em",
                color: "primary.main",
                flexShrink: 0,
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  bgcolor: BRAND_BURGUNDY,
                  display: "inline-block",
                }}
              />
              Tertiary Guide
            </MuiLink>

            {isDesktop && (
              <Stack
                component="nav"
                aria-label="Main navigation"
                direction="row"
                spacing={0.5}
                sx={{ alignItems: "center" }}
              >
                {DESKTOP_LINKS.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Button
                      key={item.href}
                      component={Link}
                      href={item.href}
                      color={active ? "primary" : "inherit"}
                      variant="text"
                      size="small"
                      sx={{
                        whiteSpace: "nowrap",
                        px: 1.5,
                        py: 0.75,
                        fontWeight: active ? 700 : 500,
                        bgcolor: active
                          ? isDark
                            ? "rgba(144,202,249,0.14)"
                            : "rgba(16,42,67,0.08)"
                          : "transparent",
                        color: active ? "primary.main" : "text.primary",
                        "&:hover": {
                          bgcolor: isDark
                            ? "rgba(144,202,249,0.18)"
                            : "rgba(16,42,67,0.06)",
                        },
                      }}
                    >
                      {item.label}
                    </Button>
                  );
                })}
              </Stack>
            )}

            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Tooltip title={isDark ? "Switch to light mode" : "Switch to dark mode"}>
                <IconButton
                  onClick={toggleTheme}
                  aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: "background.paper",
                    color: "primary.main",
                    width: { xs: 36, sm: 40 },
                    height: { xs: 36, sm: 40 },
                  }}
                >
                  {isDark ? <Sun size={17} /> : <Moon size={17} />}
                </IconButton>
              </Tooltip>

              <Button
                component={Link}
                href="/dashboard"
                variant="contained"
                size="small"
                sx={{
                  borderRadius: 999,
                  px: { xs: 1.75, sm: 2.25 },
                  minHeight: { xs: 36, sm: 40 },
                  bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
                  color: "#fff",
                  whiteSpace: "nowrap",
                  "&:hover": {
                    bgcolor: isDark ? "#1F4168" : "#193B5C",
                  },
                }}
              >
                <Badge
                  badgeContent={savedTotal}
                  color="secondary"
                  invisible={savedTotal === 0}
                  sx={{
                    "& .MuiBadge-badge": {
                      right: -10,
                      top: -4,
                      bgcolor: BRAND_BURGUNDY,
                      color: "#fff",
                    },
                  }}
                >
                  My Dashboard
                </Badge>
              </Button>
            </Stack>
          </Toolbar>
        </Container>

        {/* Scrollable Mobile Navigation Tabs inside Sticky Header (avoids bottom badge overlap) */}
        <Box
          component="nav"
          aria-label="Mobile navigation"
          sx={{
            display: { xs: "block", md: "none" },
            borderTop: "1px solid",
            borderColor: "divider",
          }}
        >
          <Tabs
            value={activeMobileTab >= 0 ? activeMobileTab : false}
            onChange={(_e, idx: number) => {
              const target = MOBILE_LINKS[idx];
              if (target) router.push(target.href);
            }}
            variant="scrollable"
            scrollButtons={false}
            TabIndicatorProps={{
              style: { backgroundColor: BRAND_BURGUNDY, height: 3 },
            }}
            sx={{
              minHeight: 42,
              "& .MuiTab-root": {
                minHeight: 42,
                minWidth: "auto",
                px: 1.75,
                py: 0.75,
                fontSize: "0.75rem",
                fontWeight: 600,
                textTransform: "none",
              },
            }}
          >
            {MOBILE_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Tab
                  key={item.href}
                  icon={<Icon size={15} />}
                  iconPosition="start"
                  label={
                    item.href === "/dashboard" && savedTotal > 0
                      ? `${item.label} (${savedTotal})`
                      : item.label
                  }
                />
              );
            })}
          </Tabs>
        </Box>
      </AppBar>

      {/* Main Page Content */}
      <Box component="main" sx={{ flex: 1, pb: { xs: 7, md: 6 } }}>
        {children}
      </Box>

      {/* Floating Compare Bar */}
      {compareIds.length > 0 && !pathname.startsWith("/compare") && (
        <Box
          sx={{
            position: "fixed",
            bottom: 16,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1200,
            width: "calc(100% - 2rem)",
            maxWidth: 520,
          }}
        >
          <Paper
            elevation={8}
            sx={{
              bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
              color: "#fff",
              borderRadius: 3.5,
              px: 2,
              py: 1.25,
              border: "1px solid rgba(255,255,255,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.9)" }}>
              <Box component="strong" sx={{ color: "#fff" }}>
                {compareIds.length}
              </Box>{" "}
              {compareIds.length === 1 ? "school selected" : "schools selected"} to compare
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Button
                component={Link}
                href={`/compare?ids=${compareIds.join(",")}`}
                variant="contained"
                size="small"
                endIcon={<ArrowRight size={14} />}
                sx={{
                  bgcolor: BRAND_BURGUNDY,
                  color: "#fff",
                  whiteSpace: "nowrap",
                  "&:hover": { bgcolor: BRAND_BURGUNDY_HOVER },
                }}
              >
                Compare now
              </Button>
              <IconButton
                size="small"
                onClick={clearCompare}
                aria-label="Clear comparison selection"
                sx={{ color: "rgba(255,255,255,0.8)" }}
              >
                <X size={16} />
              </IconButton>
            </Stack>
          </Paper>
        </Box>
      )}

      {/* Footer */}
      <Box
        component="footer"
        sx={{
          bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY,
          color: "#fff",
          mt: "auto",
          py: { xs: 5, sm: 6 },
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={4} sx={{ pb: 4 }}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mb: 1.5 }}>
                <Box
                  component="span"
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    bgcolor: BRAND_BURGUNDY,
                    display: "inline-block",
                  }}
                />
                <Typography variant="h6" sx={{ fontWeight: 800, color: "#fff" }}>
                  Tertiary Guide
                </Typography>
              </Stack>
              <Typography
                variant="body2"
                sx={{ color: "rgba(255,255,255,0.75)", maxWidth: 420, lineHeight: 1.65 }}
              >
                Discover what you can study. Understand the subjects you need. Explore where you can
                study across Nigerian Universities, Polytechnics, Monotechnics, Colleges of Education,
                and Innovation Enterprise Institutions.
              </Typography>
            </Grid>

            <Grid size={{ xs: 6, md: 3 }}>
              <Typography
                variant="overline"
                sx={{ color: "rgba(255,255,255,0.6)", fontWeight: 700, display: "block", mb: 1 }}
              >
                Explore
              </Typography>
              <Stack spacing={1}>
                {DESKTOP_LINKS.filter((l) => l.href !== "/").map((l) => (
                  <MuiLink
                    key={l.href}
                    component={Link}
                    href={l.href}
                    underline="hover"
                    variant="body2"
                    sx={{ color: "rgba(255,255,255,0.85)" }}
                  >
                    {l.label}
                  </MuiLink>
                ))}
              </Stack>
            </Grid>

            <Grid size={{ xs: 6, md: 3 }}>
              <Typography
                variant="overline"
                sx={{ color: "rgba(255,255,255,0.6)", fontWeight: 700, display: "block", mb: 1 }}
              >
                Trust &amp; Support
              </Typography>
              <Stack spacing={1}>
                <MuiLink
                  component={Link}
                  href="/about"
                  underline="hover"
                  variant="body2"
                  sx={{ color: "rgba(255,255,255,0.85)" }}
                >
                  About &amp; Methodology
                </MuiLink>
                <MuiLink
                  component={Link}
                  href="/dashboard"
                  underline="hover"
                  variant="body2"
                  sx={{ color: "rgba(255,255,255,0.85)" }}
                >
                  My Shortlist &amp; Results
                </MuiLink>
                <MuiLink
                  component={Link}
                  href="/about#contact"
                  underline="hover"
                  variant="body2"
                  sx={{ color: "rgba(255,255,255,0.85)" }}
                >
                  Contact &amp; Support
                </MuiLink>
                <MuiLink
                  href={`mailto:${SUPPORT_EMAIL}`}
                  underline="hover"
                  variant="body2"
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.75,
                    color: "rgba(255,255,255,0.9)",
                    wordBreak: "break-all",
                  }}
                >
                  <Mail size={14} />
                  {SUPPORT_EMAIL}
                </MuiLink>
              </Stack>
            </Grid>
          </Grid>

          <Divider sx={{ borderColor: "rgba(255,255,255,0.14)", mb: 2.5 }} />

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "center" } }}
          >
            <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.68)" }}>
              Academic pathway guidance only — not an admission decision, eligibility check, or
              admission guarantee. Requirements vary by institution and academic session.
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "rgba(255,255,255,0.85)", fontWeight: 600, flexShrink: 0 }}
            >
              &copy; {new Date().getFullYear()} THE AKANBI CONSULT. All rights reserved.
            </Typography>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
