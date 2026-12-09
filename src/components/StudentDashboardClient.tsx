"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Building2,
  Compass,
  LogOut,
  Trash2,
  ArrowRight,
  UserCheck,
  ShieldCheck,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import { useShortlist } from "./ShortlistContext";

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
    <div>
      <div className="bg-navy text-white py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h1 className="text-3xl sm:text-4xl font-extrabold">My Dashboard</h1>
          <p className="text-sm sm:text-base text-white/80 mt-1">
            Optional. Search, pathway discovery, and local shortlists work without an account.
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Account Card matching Student dashboard.png */}
        <div className="lg:col-span-5 ap-card p-5 sm:p-6 space-y-4">
          {user ? (
            <>
              <div className="inline-flex items-center gap-2 ap-badge-navy">
                <UserCheck className="w-4 h-4" /> Signed in
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-navy">{user.name}</h2>
                <p className="text-sm text-muted">{user.email}</p>
              </div>
              {user.role === "admin" && (
                <Link href="/admin" className="ap-btn-burgundy w-full text-sm">
                  <ShieldCheck className="w-4 h-4" /> Open Admin Dashboard
                </Link>
              )}
              <button type="button" onClick={handleLogout} className="ap-btn-outline w-full text-sm">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-navy">
                  Keep your results and shortlist
                </h2>
                <p className="text-xs text-muted mt-1">
                  Create an optional free account to sync your saved courses and result profile.
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-burgundy-tint text-burgundy text-xs font-semibold">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuth} className="space-y-3">
                {mode === "register" && (
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">Full name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Chidinma Okafor"
                      className="ap-input w-full"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="ap-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="ap-input w-full"
                  />
                </div>

                <button type="submit" disabled={authLoading} className="ap-btn-primary w-full">
                  {authLoading
                    ? "Please wait..."
                    : mode === "register"
                    ? "Create account"
                    : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setMode(mode === "register" ? "signin" : "register");
                  }}
                  className="ap-btn-outline w-full text-sm"
                >
                  {mode === "register" ? "Already have an account? Sign in" : "Create a new account"}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Saved Items, Recent Search & Result Profile */}
        <div className="lg:col-span-7 space-y-4">
          {recentSearch && (
            <div className="ap-card p-5 space-y-3">
              <h2 className="text-base font-extrabold text-navy">Continue your search</h2>
              <p className="text-sm text-muted">{recentSearch.label}</p>
              <Link href={recentSearch.href} className="ap-btn-outline w-full text-sm">
                Resume <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Saved Courses */}
          <div className="ap-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-navy inline-flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-burgundy" /> Saved courses ({savedCourses.length})
              </h2>
              <Link href="/courses" className="text-xs font-bold text-navy hover:underline">
                Browse courses
              </Link>
            </div>
            {savedCourses.length === 0 ? (
              <p className="text-sm text-muted">
                No courses saved yet. Bookmark any course while exploring to keep it here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {savedCourses.map((c) => (
                  <div
                    key={c.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-tint text-navy text-xs font-bold"
                  >
                    <Link href={`/courses/${c.slug}`} className="hover:underline">
                      {c.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleSavedCourse(c)}
                      aria-label={`Remove ${c.name}`}
                      className="p-0.5 hover:text-burgundy"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Institutions */}
          <div className="ap-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-navy inline-flex items-center gap-2">
                <Building2 className="w-4 h-4 text-burgundy" /> Saved institutions (
                {savedInstitutions.length})
              </h2>
              <Link href="/institutions" className="text-xs font-bold text-navy hover:underline">
                Browse directory
              </Link>
            </div>
            {savedInstitutions.length === 0 ? (
              <p className="text-sm text-muted">
                No institutions saved yet. Save schools from any institution or requirement page.
              </p>
            ) : (
              <div className="space-y-2">
                {savedInstitutions.map((inst) => (
                  <div
                    key={inst.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-ground border border-border"
                  >
                    <div>
                      <Link
                        href={`/institutions/${inst.slug}`}
                        className="font-bold text-sm text-navy hover:text-burgundy"
                      >
                        {inst.name}
                      </Link>
                      <div className="text-xs text-muted">
                        {inst.institution_type} · {inst.state}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSavedInstitution(inst)}
                      aria-label={`Remove ${inst.name}`}
                      className="p-2 text-muted hover:text-burgundy"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {compareIds.length >= 2 && (
              <Link href={`/compare?ids=${compareIds.join(",")}`} className="ap-btn-outline w-full text-sm">
                Compare selected schools ({compareIds.length})
              </Link>
            )}
          </div>

          {/* Saved Result Profile */}
          <div className="ap-card p-5 space-y-3">
            <h2 className="text-base font-extrabold text-navy inline-flex items-center gap-2">
              <Compass className="w-4 h-4 text-burgundy" /> My result profile
            </h2>
            {savedProfile ? (
              <div className="space-y-2">
                <p className="text-xs text-muted">
                  {savedProfile.examType} {savedProfile.examYear} · {savedProfile.subjects.length}{" "}
                  subjects
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {savedProfile.subjects.map((s, idx) => (
                    <span key={`${s.subject}-${idx}`} className="ap-badge-navy text-xs">
                      {s.subject} {s.grade}
                    </span>
                  ))}
                </div>
                <Link href="/discover" className="ap-btn-primary text-sm w-full mt-2">
                  Open Discover Pathways with my results
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  You have not entered an O&apos;Level result profile yet.
                </p>
                <Link href="/discover" className="ap-btn-burgundy text-sm">
                  Enter my O&apos;Level results <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
