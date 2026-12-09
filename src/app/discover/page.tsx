import React from "react";
import { getAllSubjects } from "@/lib/queries";
import { DiscoverPathwaysClient } from "@/components/DiscoverPathwaysClient";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const subjects = await getAllSubjects();
  return <DiscoverPathwaysClient subjectOptions={subjects} />;
}
