"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Bookmark, BookmarkCheck, ArrowRight, Filter, BookOpen } from "lucide-react";
import type { CourseListItem } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";
import { RevealOnScroll } from "./RevealOnScroll";

interface Props {
  initialItems: CourseListItem[];
  initialTotal: number;
  faculties: string[];
  initialQuery: string;
  initialFaculty: string;
  initialInstitutionType: string;
  initialPage: number;
}

export function CoursesExplorerClient({
  initialItems,
  initialTotal,
  faculties,
  initialQuery,
  initialFaculty,
  initialInstitutionType,
  initialPage,
}: Props) {
  const { isCourseSaved, toggleSavedCourse, recordRecentSearch } = useShortlist();
  const [q, setQ] = useState(initialQuery);
  const [faculty, setFaculty] = useState(initialFaculty);
  const [institutionType, setInstitutionType] = useState(initialInstitutionType);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<CourseListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCourses = useCallback(async (sq: string, sf: string, st: string, sp: number) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: sq,
        faculty: sf,
        institutionType: st,
        page: String(sp),
        limit: "24",
      });
      const res = await fetch(`/api/courses?${params}`);
      if (!res.ok) throw new Error("Failed to load courses");
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch {
      setError("We could not load courses. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCourses(q, faculty, institutionType, page);
    }, 180);
    return () => clearTimeout(timer);
  }, [q, faculty, institutionType, page, fetchCourses]);

  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <div>
      {/* Navy Page Header */}
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            I know what I want to study
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Explore Courses</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            Search by course name or common alternative names (for example, Accountancy for
            Accounting). Select a course to view every Nigerian institution offering it and compare
            institution-specific requirements.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Search & Filter Controls */}
        <div className="ap-card p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search courses or aliases, e.g. Computer Science, Medicine, Accountancy..."
                className="ap-input w-full pl-10"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by faculty or discipline"
                value={faculty}
                onChange={(e) => {
                  setFaculty(e.target.value);
                  setPage(1);
                }}
                className="ap-input w-full"
              >
                <option value="all">All faculties &amp; categories</option>
                {faculties.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by institution type"
                value={institutionType}
                onChange={(e) => {
                  setInstitutionType(e.target.value);
                  setPage(1);
                }}
                className="ap-input w-full"
              >
                <option value="all">All institution types</option>
                <option value="University">Universities</option>
                <option value="Polytechnic">Polytechnics</option>
                <option value="Monotechnic">Monotechnics</option>
                <option value="College of Education">Colleges of Education</option>
                <option value="Innovation Enterprise Institution">
                  Innovation Enterprise Institutions
                </option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-1">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              Showing <strong className="text-navy">{items.length}</strong> of{" "}
              <strong className="text-navy">{total.toLocaleString()}</strong> courses
            </span>
            {(q || faculty !== "all" || institutionType !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setFaculty("all");
                  setInstitutionType("all");
                  setPage(1);
                }}
                className="font-semibold text-burgundy hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="ap-card p-6 border-burgundy/40 bg-burgundy-tint/40 text-burgundy text-sm font-medium">
            {error}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="ap-card p-5 animate-pulse space-y-3">
                <div className="h-5 w-2/3 bg-border rounded" />
                <div className="h-4 w-1/2 bg-border rounded" />
                <div className="h-8 w-full bg-border rounded" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && items.length === 0 && (
          <div className="ap-card p-8 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-muted mx-auto" />
            <h2 className="text-lg font-bold text-navy">No courses match these filters</h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              Clear a filter or try searching a related course name or alternative title.
            </p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setFaculty("all");
                setInstitutionType("all");
                setPage(1);
              }}
              className="ap-btn-outline text-sm"
            >
              Reset search
            </button>
          </div>
        )}

        {/* Results Grid */}
        {!loading && !error && items.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((course, idx) => {
              const saved = isCourseSaved(course.id);
              return (
                <RevealOnScroll key={course.id} delayMs={(idx % 6) * 45}>
                  <div className="ap-card p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/courses/${course.slug}`}
                        onClick={() =>
                          recordRecentSearch({
                            label: course.name,
                            href: `/courses/${course.slug}`,
                          })
                        }
                        className="text-lg font-extrabold text-navy hover:text-burgundy transition-colors leading-snug"
                      >
                        {course.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          toggleSavedCourse({
                            id: course.id,
                            name: course.name,
                            slug: course.slug,
                          })
                        }
                        aria-label={saved ? `Remove ${course.name} from shortlist` : `Save ${course.name}`}
                        className="p-2 rounded-lg hover:bg-ground text-navy shrink-0"
                      >
                        {saved ? (
                          <BookmarkCheck className="w-5 h-5 text-burgundy" />
                        ) : (
                          <Bookmark className="w-5 h-5 text-muted" />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span className="ap-badge-neutral text-xs">{course.faculty_name}</span>
                      <span className="ap-badge-navy text-xs">
                        {course.institution_count}{" "}
                        {course.institution_count === 1 ? "institution" : "institutions"}
                      </span>
                      {course.duration_years && (
                        <span className="ap-badge-neutral text-xs">{course.duration_years}</span>
                      )}
                      {course.competitiveness_level && (
                        <span
                          className={`text-xs ${
                            course.competitiveness_level === "Very High" ||
                            course.competitiveness_level === "High"
                              ? "ap-badge-burgundy"
                              : "ap-badge-neutral"
                          }`}
                        >
                          {course.competitiveness_level} demand
                        </span>
                      )}
                    </div>

                    {course.aliases.length > 0 && (
                      <p className="text-xs text-muted">
                        Also listed as: {course.aliases.slice(0, 3).join(", ")}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/courses/${course.slug}`}
                    onClick={() =>
                      recordRecentSearch({
                        label: course.name,
                        href: `/courses/${course.slug}`,
                      })
                    }
                    className="ap-btn-outline w-full text-sm"
                  >
                    View institutions &amp; requirements <ArrowRight className="w-4 h-4" />
                  </Link>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="ap-btn-outline text-sm"
            >
              Previous
            </button>
            <span className="text-sm text-muted font-medium">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="ap-btn-outline text-sm"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
