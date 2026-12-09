import React from "react";
import { searchInstitutions } from "@/lib/queries";
import { InstitutionsDirectoryClient } from "@/components/InstitutionsDirectoryClient";

export const dynamic = "force-dynamic";

export default async function InstitutionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    state?: string;
    institutionType?: string;
    ownership?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const initialQuery = sp.q || "";
  const initialState = sp.state || "all";
  const initialType = sp.institutionType || "all";
  const initialOwnership = sp.ownership || "all";
  const initialPage = Math.max(1, Number(sp.page || "1"));

  const data = await searchInstitutions({
    q: initialQuery,
    state: initialState,
    institutionType: initialType,
    ownership: initialOwnership,
    page: initialPage,
    limit: 24,
  });

  return (
    <InstitutionsDirectoryClient
      initialItems={data.items}
      initialTotal={data.total}
      states={data.states}
      types={data.types}
      initialQuery={initialQuery}
      initialState={initialState}
      initialType={initialType}
      initialOwnership={initialOwnership}
      initialPage={initialPage}
    />
  );
}
