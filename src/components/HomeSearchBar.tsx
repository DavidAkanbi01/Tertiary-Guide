"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { useShortlist } from "./ShortlistContext";

interface Suggestion {
  id: number;
  name: string;
  slug: string;
  faculty_name: string;
  institution_count: number;
}

export function HomeSearchBar({ popularCourses }: { popularCourses: Array<{ name: string; slug: string }> }) {
  const router = useRouter();
  const { recordRecentSearch } = useShortlist();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/courses?q=${encodeURIComponent(q)}&limit=6`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.items || []);
          setOpen(true);
        }
      } catch {
        // Ignore transient search errors
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    const href = trimmed ? `/courses?q=${encodeURIComponent(trimmed)}` : "/courses";
    if (trimmed) {
      recordRecentSearch({ label: `Course search: ${trimmed}`, href });
    }
    setOpen(false);
    router.push(href);
  }

  return (
    <div ref={containerRef} className="relative">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-1.5 rounded-2xl border border-border-strong shadow-xs"
      >
        <div className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-muted ml-3 shrink-0" />
          <input
            type="text"
            value={query}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a course, e.g. Computer Science, Law, Nursing..."
            aria-label="Search for a course"
            className="w-full min-h-[44px] px-3 bg-transparent text-charcoal text-sm sm:text-base focus:outline-none"
          />
        </div>
        <button type="submit" className="ap-btn-primary sm:px-6 rounded-xl">
          Search
        </button>
      </form>

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-border shadow-xl z-30 overflow-hidden">
          {suggestions.map((s) => (
            <Link
              key={s.id}
              href={`/courses/${s.slug}`}
              onClick={() => {
                setOpen(false);
                recordRecentSearch({ label: s.name, href: `/courses/${s.slug}` });
              }}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-ground transition-colors border-b last:border-b-0 border-border"
            >
              <div>
                <div className="font-semibold text-navy text-sm">{s.name}</div>
                <div className="text-xs text-muted">{s.faculty_name}</div>
              </div>
              <span className="ap-badge-navy text-xs shrink-0">
                {s.institution_count} schools <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted font-medium">Popular:</span>
        {popularCourses.slice(0, 4).map((c) => (
          <Link
            key={c.slug}
            href={`/courses/${c.slug}`}
            className="ap-pill-interactive px-3 py-1.5 rounded-full bg-white border border-border text-charcoal font-medium hover:border-navy hover:text-navy"
          >
            {c.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
