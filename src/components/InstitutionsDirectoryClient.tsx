"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Bookmark, BookmarkCheck, ArrowRight, Building2, MapPin } from "lucide-react";
import type { InstitutionListItem } from "@/lib/queries";
import { useShortlist } from "./ShortlistContext";
import { VerificationBadge } from "./VerificationBadge";
import { RevealOnScroll } from "./RevealOnScroll";

interface Props {
  initialItems: InstitutionListItem[];
  initialTotal: number;
  states: string[];
  types: string[];
  initialQuery: string;
  initialState: string;
  initialType: string;
  initialOwnership: string;
  initialPage: number;
}

export function InstitutionsDirectoryClient({
  initialItems,
  initialTotal,
  states,
  types,
  initialQuery,
  initialState,
  initialType,
  initialOwnership,
  initialPage,
}: Props) {
  const { isInstitutionSaved, toggleSavedInstitution } = useShortlist();
  const [q, setQ] = useState(initialQuery);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [institutionType, setInstitutionType] = useState(initialType);
  const [ownership, setOwnership] = useState(initialOwnership);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<InstitutionListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        q,
        state: stateFilter,
        institutionType,
        ownership,
        page: String(page),
        limit: "24",
      });
      const res = await fetch(`/api/institutions?${sp}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [q, stateFilter, institutionType, ownership, page]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / 24));

  return (
    <div>
      <div className="bg-navy text-white py-8 sm:py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Nigerian Tertiary Institution Directory
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">Find Institutions</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            Browse Universities, Polytechnics, Monotechnics, Colleges of Education, and Innovation
            Enterprise Institutions by state, ownership, and category.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="ap-card p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search institution name or JAMB code (e.g. UNILAG, ABU, FEDPO-ILA)..."
                className="ap-input w-full pl-10"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter by state"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setPage(1);
                }}
                className="ap-input w-full"
              >
                <option value="all">All states</option>
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                aria-label="Filter by institution type"
                value={institutionType}
                onChange={(e) => {
                  setInstitutionType(e.target.value);
                  setPage(1);
                }}
                className="ap-input w-full"
              >
                <option value="all">All types</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                aria-label="Filter by ownership"
                value={ownership}
                onChange={(e) => {
                  setOwnership(e.target.value);
                  setPage(1);
                }}
                className="ap-input w-full"
              >
                <option value="all">All ownership</option>
                <option value="Federal">Federal</option>
                <option value="State">State</option>
                <option value="Private">Private</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              Showing <strong className="text-navy">{items.length}</strong> of{" "}
              <strong className="text-navy">{total.toLocaleString()}</strong> institutions
            </span>
            {(q || stateFilter !== "all" || institutionType !== "all" || ownership !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setStateFilter("all");
                  setInstitutionType("all");
                  setOwnership("all");
                  setPage(1);
                }}
                className="font-semibold text-burgundy hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="ap-card p-5 animate-pulse space-y-3">
                <div className="h-5 w-3/4 bg-border rounded" />
                <div className="h-4 w-1/2 bg-border rounded" />
                <div className="h-10 w-full bg-border rounded" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="ap-card p-8 text-center space-y-3">
            <Building2 className="w-8 h-8 text-muted mx-auto" />
            <h2 className="text-lg font-bold text-navy">No institutions match these filters</h2>
            <p className="text-sm text-muted">Clear a filter or try a different search term.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((inst, idx) => {
              const saved = isInstitutionSaved(inst.id);
              return (
                <RevealOnScroll key={inst.id} delayMs={(idx % 6) * 45}>
                  <div className="ap-card p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/institutions/${inst.slug}`}
                        className="text-base font-extrabold text-navy hover:text-burgundy leading-snug"
                      >
                        {inst.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          toggleSavedInstitution({
                            id: inst.id,
                            name: inst.name,
                            slug: inst.slug,
                            state: inst.state,
                            institution_type: inst.institution_type,
                          })
                        }
                        aria-label={saved ? "Remove from shortlist" : "Save institution"}
                        className="p-2 rounded-lg hover:bg-ground shrink-0"
                      >
                        {saved ? (
                          <BookmarkCheck className="w-5 h-5 text-burgundy" />
                        ) : (
                          <Bookmark className="w-5 h-5 text-muted" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-muted">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{inst.state}</span>
                      <span>·</span>
                      <span className="font-mono">{inst.code}</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="ap-badge-navy text-xs">{inst.ownership}</span>
                      <span className="ap-badge-neutral text-xs">{inst.institution_type}</span>
                      <span className="ap-badge-navy text-xs">
                        {inst.programme_count} courses
                      </span>
                    </div>
                    {inst.verification_status === "Pending Review" && (
                      <div className="pt-1">
                        <VerificationBadge status={inst.verification_status} />
                      </div>
                    )}
                  </div>

                  <Link href={`/institutions/${inst.slug}`} className="ap-btn-outline w-full text-sm">
                    View offered courses <ArrowRight className="w-4 h-4" />
                  </Link>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="ap-btn-outline text-sm"
            >
              Previous
            </button>
            <span className="text-sm text-muted">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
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
