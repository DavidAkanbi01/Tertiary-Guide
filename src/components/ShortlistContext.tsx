"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Snackbar, Alert } from "@mui/material";

export interface SavedCourseRef {
  id: number;
  name: string;
  slug: string;
}

export interface SavedInstitutionRef {
  id: number;
  name: string;
  slug: string;
  state: string;
  institution_type: string;
}

export interface SavedResultProfile {
  examType: string;
  examYear: number;
  secondExamType?: string;
  subjects: Array<{ subject: string; grade: string; sitting?: 1 | 2 }>;
  updatedAt: string;
}

export interface RecentSearchRef {
  label: string;
  href: string;
}

interface ShortlistContextValue {
  savedCourses: SavedCourseRef[];
  savedInstitutions: SavedInstitutionRef[];
  compareIds: number[];
  recentSearch: RecentSearchRef | null;
  savedProfile: SavedResultProfile | null;
  toast: string | null;
  toggleSavedCourse: (course: SavedCourseRef) => void;
  toggleSavedInstitution: (inst: SavedInstitutionRef) => void;
  isCourseSaved: (id: number) => boolean;
  isInstitutionSaved: (id: number) => boolean;
  toggleCompareId: (programmeId: number) => void;
  clearCompare: () => void;
  setCompareIds: (ids: number[]) => void;
  recordRecentSearch: (ref: RecentSearchRef) => void;
  saveLocalProfile: (profile: SavedResultProfile) => void;
  showToast: (msg: string) => void;
}

const ShortlistContext = createContext<ShortlistContextValue | null>(null);

const STORAGE_KEY = "admitpath_shortlist_v1";

export function ShortlistProvider({ children }: { children: React.ReactNode }) {
  const [savedCourses, setSavedCourses] = useState<SavedCourseRef[]>([]);
  const [savedInstitutions, setSavedInstitutions] = useState<SavedInstitutionRef[]>([]);
  const [compareIds, setCompareIdsState] = useState<number[]>([]);
  const [recentSearch, setRecentSearch] = useState<RecentSearchRef | null>(null);
  const [savedProfile, setSavedProfile] = useState<SavedResultProfile | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.savedCourses)) setSavedCourses(parsed.savedCourses);
        if (Array.isArray(parsed.savedInstitutions)) setSavedInstitutions(parsed.savedInstitutions);
        if (Array.isArray(parsed.compareIds)) setCompareIdsState(parsed.compareIds);
        if (parsed.recentSearch) setRecentSearch(parsed.recentSearch);
        if (parsed.savedProfile) setSavedProfile(parsed.savedProfile);
      }
    } catch {
      // Ignore corrupt storage
    }
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) setIsSignedIn(true);
      })
      .catch(() => {});
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          savedCourses,
          savedInstitutions,
          compareIds,
          recentSearch,
          savedProfile,
        })
      );
    } catch {
      // Ignore quota issues
    }
  }, [hydrated, savedCourses, savedInstitutions, compareIds, recentSearch, savedProfile]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const toggleSavedCourse = useCallback(
    (course: SavedCourseRef) => {
      setSavedCourses((prev) => {
        const exists = prev.some((c) => c.id === course.id);
        if (exists) {
          showToast(`Removed ${course.name} from shortlist`);
          if (isSignedIn) {
            fetch("/api/saved", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ itemType: "course", itemId: course.id }),
            }).catch(() => {});
          }
          return prev.filter((c) => c.id !== course.id);
        }
        showToast("Saved to your shortlist");
        if (isSignedIn) {
          fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemType: "course", itemId: course.id }),
          }).catch(() => {});
        }
        return [course, ...prev];
      });
    },
    [showToast, isSignedIn]
  );

  const toggleSavedInstitution = useCallback(
    (inst: SavedInstitutionRef) => {
      setSavedInstitutions((prev) => {
        const exists = prev.some((i) => i.id === inst.id);
        if (exists) {
          showToast(`Removed ${inst.name} from shortlist`);
          if (isSignedIn) {
            fetch("/api/saved", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ itemType: "institution", itemId: inst.id }),
            }).catch(() => {});
          }
          return prev.filter((i) => i.id !== inst.id);
        }
        showToast("Saved to your shortlist");
        if (isSignedIn) {
          fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemType: "institution", itemId: inst.id }),
          }).catch(() => {});
        }
        return [inst, ...prev];
      });
    },
    [showToast, isSignedIn]
  );

  const isCourseSaved = useCallback(
    (id: number) => savedCourses.some((c) => c.id === id),
    [savedCourses]
  );

  const isInstitutionSaved = useCallback(
    (id: number) => savedInstitutions.some((i) => i.id === id),
    [savedInstitutions]
  );

  const toggleCompareId = useCallback(
    (programmeId: number) => {
      setCompareIdsState((prev) => {
        if (prev.includes(programmeId)) {
          return prev.filter((id) => id !== programmeId);
        }
        if (prev.length >= 4) {
          showToast("You can compare up to 4 institutions side by side");
          return prev;
        }
        return [...prev, programmeId];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareIdsState([]), []);
  const setCompareIds = useCallback((ids: number[]) => setCompareIdsState(ids.slice(0, 4)), []);
  const recordRecentSearch = useCallback((ref: RecentSearchRef) => setRecentSearch(ref), []);
  const saveLocalProfile = useCallback(
    (profile: SavedResultProfile) => {
      setSavedProfile(profile);
      if (isSignedIn) {
        fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
        }).catch(() => {});
      }
    },
    [isSignedIn]
  );

  return (
    <ShortlistContext.Provider
      value={{
        savedCourses,
        savedInstitutions,
        compareIds,
        recentSearch,
        savedProfile,
        toast,
        toggleSavedCourse,
        toggleSavedInstitution,
        isCourseSaved,
        isInstitutionSaved,
        toggleCompareId,
        clearCompare,
        setCompareIds,
        recordRecentSearch,
        saveLocalProfile,
        showToast,
      }}
    >
      {children}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={2800}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setToast(null)}
          severity="info"
          variant="filled"
          sx={{ borderRadius: 999, fontWeight: 600 }}
        >
          {toast}
        </Alert>
      </Snackbar>
    </ShortlistContext.Provider>
  );
}

export function useShortlist() {
  const ctx = useContext(ShortlistContext);
  if (!ctx) throw new Error("useShortlist must be used inside ShortlistProvider");
  return ctx;
}
