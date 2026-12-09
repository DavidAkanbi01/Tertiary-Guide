import React from "react";
import { getProgrammesByIds, getPopularCourses } from "@/lib/queries";
import { CompareSchoolsClient } from "@/components/CompareSchoolsClient";

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const sp = await searchParams;
  const ids = (sp.ids || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  const [initialProgrammes, popularCourses] = await Promise.all([
    ids.length > 0 ? getProgrammesByIds(ids) : Promise.resolve([]),
    getPopularCourses(8),
  ]);

  return (
    <CompareSchoolsClient
      initialProgrammes={initialProgrammes}
      popularCourses={popularCourses.map((c) => ({
        name: c.name,
        slug: c.slug,
        institution_count: c.institution_count,
      }))}
    />
  );
}
