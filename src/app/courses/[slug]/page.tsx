import React from "react";
import { notFound } from "next/navigation";
import { getCourseBySlug } from "@/lib/queries";
import { CourseDetailClient } from "@/components/CourseDetailClient";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCourseBySlug(slug);
  if (!data) notFound();

  return (
    <CourseDetailClient
      course={data.course}
      programmes={data.programmes}
      availableStates={data.availableStates}
      relatedCourses={data.relatedCourses}
    />
  );
}
