import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  const initialAdmin = user && user.role === "admin" ? user : null;

  return <AdminDashboardClient initialAdmin={initialAdmin} />;
}
