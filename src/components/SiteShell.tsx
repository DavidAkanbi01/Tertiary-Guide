"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BookOpen,
  Compass,
  GitCompareArrows,
  Bookmark,
  X,
  ArrowRight,
  ShieldCheck,
  Sun,
  Moon,
} from "lucide-react";
import { useShortlist } from "./ShortlistContext";
import { useTheme } from "./ThemeContext";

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
  { href: "/discover", label: "Pathways", icon: Compass },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/dashboard", label: "Saved", icon: Bookmark },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { compareIds, clearCompare, savedCourses, savedInstitutions } = useShortlist();
  const { theme, toggleTheme } = useTheme();
  const savedTotal = savedCourses.length + savedInstitutions.length;

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex flex-col bg-ground text-charcoal">
      {/* Desktop & Mobile Top Navigation */}
      <header className="sticky top-0 z-40 bg-ground/95 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-extrabold text-lg tracking-tight text-navy"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-burgundy inline-block" aria-hidden="true" />
            <span>Tertiary Guide</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1 lg:gap-2">
            {DESKTOP_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(item.href)
                    ? "bg-navy-tint text-navy font-semibold"
                    : "text-charcoal hover:text-navy hover:bg-white/70"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-border bg-white text-navy hover:bg-navy-tint hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/dashboard"
              className="whitespace-nowrap inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-navy text-white text-sm font-semibold hover:bg-navy-hover hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <span>My Dashboard</span>
              {savedTotal > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-burgundy text-white text-xs font-bold">
                  {savedTotal}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-12">{children}</main>

      {/* Floating Compare Bar when user selects >= 1 school to compare */}
      {compareIds.length > 0 && !pathname.startsWith("/compare") && !pathname.startsWith("/admin") && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-lg">
          <div className="bg-navy text-white rounded-2xl px-4 py-3 shadow-xl border border-white/10 flex items-center justify-between gap-3">
            <div className="text-sm">
              <span className="font-bold">{compareIds.length}</span>{" "}
              <span className="text-white/85">
                {compareIds.length === 1 ? "institution selected" : "institutions selected"} for comparison
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/compare?ids=${compareIds.join(",")}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-burgundy hover:bg-burgundy-hover text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Compare now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={clearCompare}
                aria-label="Clear comparison selection"
                className="p-2 rounded-lg hover:bg-white/10 text-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-navy text-white mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-white/15">
            <div className="md:col-span-2">
              <div className="inline-flex items-center gap-2 font-extrabold text-lg tracking-tight mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-burgundy inline-block" />
                <span>Tertiary Guide</span>
              </div>
              <p className="text-sm text-white/75 max-w-md leading-relaxed">
                Discover what you can study. Understand the subjects you need. Explore where you can
                study across Nigerian Universities, Polytechnics, Monotechnics, Colleges of Education,
                and Innovation Enterprise Institutions.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-3">
                Explore
              </h3>
              <ul className="space-y-2 text-sm text-white/80">
                <li>
                  <Link href="/courses" className="hover:text-white">
                    Explore Courses
                  </Link>
                </li>
                <li>
                  <Link href="/institutions" className="hover:text-white">
                    Find Institutions
                  </Link>
                </li>
                <li>
                  <Link href="/discover" className="hover:text-white">
                    Discover Pathways
                  </Link>
                </li>
                <li>
                  <Link href="/compare" className="hover:text-white">
                    Compare Schools
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-3">
                Trust &amp; Governance
              </h3>
              <ul className="space-y-2 text-sm text-white/80">
                <li>
                  <Link href="/about" className="hover:text-white">
                    About &amp; Methodology
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-white">
                    My Shortlist &amp; Results
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="inline-flex items-center gap-1.5 hover:text-white">
                    <ShieldCheck className="w-4 h-4 text-burgundy-tint" />
                    Admin Dashboard
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/65">
            <p>
              Academic pathway guidance only — not an admission decision, eligibility check, or
              admission guarantee. Requirements vary by institution and academic session.
            </p>
            <p className="shrink-0 text-white/80 font-medium">
              &copy; {new Date().getFullYear()} THE AKANBI CONSULT. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-border"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_LINKS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-1 text-xs font-medium min-h-[44px] ${
                  active ? "text-navy font-bold" : "text-muted"
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-2 h-0.5 bg-burgundy rounded-b" />
                )}
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
