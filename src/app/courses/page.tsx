import React from "react";
import { searchCourses } from "@/lib/queries";
import { CoursesExplorerClient } from "@/components/CoursesExplorerClient";

export const dynamic = "force-dynamic";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; faculty?: string; institutionType?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const initialQuery = sp.q || "";
  const initialFaculty = sp.faculty || "all";
  const initialInstitutionType = sp.institutionType || "all";
  const initialPage = Math.max(1, Number(sp.page || "1"));

  const initialData = await searchCourses({
    q: initialQuery,
    faculty: initialFaculty,
    institutionType: initialInstitutionType,
    page: initialPage,
    limit: 24,
  });

  return (
    <CoursesExplorerClient
      initialItems={initialData.items}
      initialTotal={initialData.total}
      faculties={initialData.faculties}
      initialQuery={initialQuery}
      initialFaculty={initialFaculty}
      initialInstitutionType={initialInstitutionType}
      initialPage={initialPage}
    />
  );
}
