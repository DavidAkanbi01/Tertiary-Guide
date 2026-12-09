"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, GitCompareArrows } from "lucide-react";
import { useShortlist } from "./ShortlistContext";

interface Props {
  programmeId: number;
  course: { id: number; name: string; slug: string };
  institution: { id: number; name: string; slug: string; state: string; institution_type: string };
}

export function ProgrammeActions({ programmeId, course, institution }: Props) {
  const {
    isInstitutionSaved,
    toggleSavedInstitution,
    compareIds,
    toggleCompareId,
  } = useShortlist();

  const saved = isInstitutionSaved(institution.id);
  const inCompare = compareIds.includes(programmeId);

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => toggleSavedInstitution(institution)}
        className="ap-cta-light ap-pill-interactive inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-white text-navy text-xs sm:text-sm font-bold hover:bg-navy-tint"
      >
        {saved ? (
          <>
            <BookmarkCheck className="w-4 h-4 text-burgundy" /> School saved
          </>
        ) : (
          <>
            <Bookmark className="w-4 h-4" /> Save school
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => toggleCompareId(programmeId)}
        className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
          inCompare
            ? "bg-burgundy text-white hover:bg-burgundy-hover"
            : "bg-white/15 text-white border border-white/25 hover:bg-white/25"
        }`}
      >
        <GitCompareArrows className="w-4 h-4" />
        {inCompare ? "Selected for compare" : "Add to compare"}
      </button>

      {compareIds.length >= 2 && (
        <Link
          href={`/compare?ids=${compareIds.join(",")}`}
          className="inline-flex items-center min-h-[42px] px-3.5 rounded-xl bg-burgundy text-white text-xs font-bold hover:bg-burgundy-hover"
        >
          Compare ({compareIds.length}) →
        </Link>
      )}
    </div>
  );
}
