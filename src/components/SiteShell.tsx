"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-extrabold text-base sm:text-lg tracking-tight text-navy shrink-0"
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
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border bg-white text-navy hover:bg-navy-tint hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/dashboard"
              className="whitespace-nowrap inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 rounded-full bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-navy-hover hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <span>My Dashboard</span>
              {savedTotal > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-burgundy text-white text-[11px] font-bold">
                  {savedTotal}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Sleek Scrollable Mobile Sub-Nav (never overlapped by bottom badges) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-border/80 bg-ground/95 overflow-x-auto"
        >
          <div className="flex items-center gap-1 px-3 py-1.5 min-w-max">
            {MOBILE_LINKS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-navy text-white"
                      : "text-charcoal hover:bg-navy-tint/60"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {item.href === "/dashboard" && savedTotal > 0 && (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-burgundy text-white text-[10px] font-bold">
                      {savedTotal}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-14 md:pb-12">{children}</main>

      {/* Floating Compare Bar when user selects >= 1 school to compare */}
      {compareIds.length > 0 && !pathname.startsWith("/compare") && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-lg">
          <div className="bg-navy text-white rounded-2xl px-4 py-3 shadow-xl border border-white/10 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <span className="font-bold">{compareIds.length}</span>{" "}
              <span className="text-white/85">
                {compareIds.length === 1 ? "school selected" : "schools selected"} to compare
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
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
                Trust &amp; Support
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
                  <Link href="/about#contact" className="hover:text-white">
                    Contact &amp; Support
                  </Link>
                </li>
                <li>
                  <a
                    href="mailto:support@tertiaryguide.ng"
                    className="inline-flex items-center gap-1.5 text-white/85 hover:text-white text-xs sm:text-sm"
                  >
                    <Mail className="w-3.5 h-3.5 text-burgundy-tint shrink-0" />
                    support@tertiaryguide.ng
                  </a>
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
    </div>
  );
}
