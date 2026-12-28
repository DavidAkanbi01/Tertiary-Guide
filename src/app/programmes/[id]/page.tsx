import React from "react";
import { notFound } from "next/navigation";
import { getProgrammeById, getCourseBySlug } from "@/lib/queries";
import { ProgrammeDetailClient } from "@/components/ProgrammeDetailClient";

export const dynamic = "force-dynamic";

export default async function ProgrammeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const prog = await getProgrammeById(numericId);
  if (!prog) notFound();

  const courseData = await getCourseBySlug(prog.course_slug);
  const courseInfo = courseData?.course
    ? {
        duration_years: courseData.course.duration_years,
        career_opportunities: courseData.course.career_opportunities,
      }
    : null;

  return <ProgrammeDetailClient prog={prog} courseInfo={courseInfo} />;
}
