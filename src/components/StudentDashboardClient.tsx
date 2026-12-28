"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  TextField,
  Alert,
  Button,
  Chip,
  Stack,
  Typography,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Divider,
} from "@mui/material";
import {
  Bookmark,
  Building2,
  Compass,
  LogOut,
  Trash2,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";
import { BRAND_NAVY, BRAND_NAVY_DARK } from "@/lib/muiTheme";

export function StudentDashboardClient({ initialUser }: { initialUser: AuthUser | null }) {
  const {
    savedCourses,
    savedInstitutions,
    recentSearch,
    savedProfile,
    toggleSavedCourse,
    toggleSavedInstitution,
    compareIds,
    showToast,
  } = useShortlist();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [mode, setMode] = useState<"signin" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "register" ? { name, email, password } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
      } else {
        setUser(data.user);
        showToast(mode === "register" ? "Account created" : "Signed in");
      }
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Signed out");
  }

  return (
    <Box>
      <Box sx={{ bgcolor: isDark ? BRAND_NAVY_DARK : BRAND_NAVY, color: "#fff", py: { xs: 3, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography variant="h3" sx={{ color: "#fff", fontSize: { xs: "1.6rem", sm: "2rem" } }}>
            My Dashboard
          </Typography>
          <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.82)", mt: 0.75 }}>
            Optional. Search, pathway discovery, and local shortlists work without an account.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Grid container spacing={3} sx={{ alignItems: "flex-start" }}>
          {/* Account Card */}
          <Grid size={{ xs: 12, lg: 5 }}>
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                {user ? (
                  <Stack spacing={2}>
                    <Box>
                      <Chip icon={<UserCheck size={14} />} color="primary" label="Signed in" size="small" />
                    </Box>
                    <Box>
                      <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                        {user.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {user.email}
                      </Typography>
                    </Box>
                    <Button variant="outlined" fullWidth startIcon={<LogOut size={16} />} onClick={handleLogout}>
                      Sign out
                    </Button>
                  </Stack>
                ) : (
                  <Stack component="form" onSubmit={handleAuth} spacing={2}>
                    <Box>
                      <Typography variant="h6" color="primary.main" sx={{ fontWeight: 800 }}>
                        Keep your results and shortlist
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Create an optional free account to sync your saved courses and result profile.
                      </Typography>
                    </Box>

                    {authError && <Alert severity="error">{authError}</Alert>}

                    {mode === "register" && (
                      <TextField
                        fullWidth
                        size="small"
                        label="Full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Chidinma Okafor"
                      />
                    )}
                    <TextField
                      fullWidth
                      size="small"
                      type="email"
                      required
                      label="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                    />
                    <TextField
                      fullWidth
                      size="small"
                      type="password"
                      required
                      slotProps={{ htmlInput: { minLength: 8 } }}
                      label="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                    />

                    <Button type="submit" variant="contained" fullWidth disabled={authLoading}>
                      {authLoading
                        ? "Please wait..."
                        : mode === "register"
                        ? "Create account"
                        : "Sign in"}
                    </Button>
                    <Button
                      variant="outlined"
                      fullWidth
                      size="small"
                      onClick={() => {
                        setAuthError(null);
                        setMode(mode === "register" ? "signin" : "register");
                      }}
                    >
                      {mode === "register"
                        ? "Already have an account? Sign in"
                        : "Create a new account"}
                    </Button>
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Saved items & profile */}
          <Grid size={{ xs: 12, lg: 7 }}>
            <Stack spacing={2}>
              {recentSearch && (
                <Card>
                  <CardContent sx={{ p: 2.5 }}>
                    <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800 }}>
                      Continue your search
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
                      {recentSearch.label}
                    </Typography>
                    <Button component={Link} href={recentSearch.href} variant="outlined" fullWidth endIcon={<ArrowRight size={15} />}>
                      Resume
                    </Button>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Bookmark size={16} />
                      <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800 }}>
                        Saved courses ({savedCourses.length})
                      </Typography>
                    </Stack>
                    <Button component={Link} href="/courses" size="small">
                      Browse courses
                    </Button>
                  </Stack>
                  {savedCourses.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No courses saved yet. Bookmark any course while exploring to keep it here.
                    </Typography>
                  ) : (
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {savedCourses.map((c) => (
                        <Chip
                          key={c.id}
                          component={Link}
                          href={`/courses/${c.slug}`}
                          clickable
                          color="primary"
                          variant="outlined"
                          label={c.name}
                          onDelete={(e) => {
                            e.preventDefault();
                            toggleSavedCourse(c);
                          }}
                        />
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Building2 size={16} />
                      <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800 }}>
                        Saved institutions ({savedInstitutions.length})
                      </Typography>
                    </Stack>
                    <Button component={Link} href="/institutions" size="small">
                      Browse directory
                    </Button>
                  </Stack>
                  {savedInstitutions.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No institutions saved yet. Save schools from any institution or requirement
                      page.
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {savedInstitutions.map((inst, idx) => (
                        <React.Fragment key={inst.id}>
                          <ListItem
                            disableGutters
                            secondaryAction={
                              <IconButton
                                edge="end"
                                size="small"
                                onClick={() => toggleSavedInstitution(inst)}
                                aria-label={`Remove ${inst.name}`}
                              >
                                <Trash2 size={16} />
                              </IconButton>
                            }
                          >
                            <ListItemText
                              primary={
                                <Typography
                                  component={Link}
                                  href={`/institutions/${inst.slug}`}
                                  variant="body2"
                                  color="primary.main"
                                  sx={{ fontWeight: 700, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
                                >
                                  {inst.name}
                                </Typography>
                              }
                              secondary={`${inst.institution_type} · ${inst.state}`}
                            />
                          </ListItem>
                          {idx < savedInstitutions.length - 1 && <Divider />}
                        </React.Fragment>
                      ))}
                    </List>
                  )}
                  {compareIds.length >= 2 && (
                    <Button
                      component={Link}
                      href={`/compare?ids=${compareIds.join(",")}`}
                      variant="outlined"
                      fullWidth
                      sx={{ mt: 2 }}
                    >
                      Compare selected schools ({compareIds.length})
                    </Button>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                    <Compass size={16} />
                    <Typography variant="subtitle1" color="primary.main" sx={{ fontWeight: 800 }}>
                      My result profile
                    </Typography>
                  </Stack>
                  {savedProfile ? (
                    <Stack spacing={1.5}>
                      <Typography variant="caption" color="text.secondary">
                        {savedProfile.examType} {savedProfile.examYear} ·{" "}
                        {savedProfile.subjects.length} subjects
                      </Typography>
                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                        {savedProfile.subjects.map((s, idx) => (
                          <Chip
                            key={`${s.subject}-${idx}`}
                            size="small"
                            color="primary"
                            variant="outlined"
                            label={`${s.subject} ${s.grade}`}
                          />
                        ))}
                      </Stack>
                      <Button component={Link} href="/discover" variant="contained" fullWidth>
                        Open Discover Pathways with my results
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
                      <Typography variant="body2" color="text.secondary">
                        You have not entered an O&apos;Level result profile yet.
                      </Typography>
                      <Button
                        component={Link}
                        href="/discover"
                        variant="contained"
                        color="secondary"
                        endIcon={<ArrowRight size={16} />}
                      >
                        Enter my O&apos;Level results
                      </Button>
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
