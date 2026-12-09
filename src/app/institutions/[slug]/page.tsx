import React from "react";
import { notFound } from "next/navigation";
import { getInstitutionBySlug } from "@/lib/queries";
import { InstitutionDetailClient } from "@/components/InstitutionDetailClient";

export const dynamic = "force-dynamic";

export default async function InstitutionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getInstitutionBySlug(slug);
  if (!data) notFound();

  return <InstitutionDetailClient institution={data.institution} programmes={data.programmes} />;
}
