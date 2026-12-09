import React from "react";
import { getAllSubjects } from "@/lib/queries";
import { DiscoverPathwaysClient } from "@/components/DiscoverPathwaysClient";

export const dynamic = "force-dynamic";

export default function DiscoverPage() {
  const subjects = getAllSubjects();
  return <DiscoverPathwaysClient subjectOptions={subjects} />;
}
