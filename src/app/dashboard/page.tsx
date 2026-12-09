import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { StudentDashboardClient } from "@/components/StudentDashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  return <StudentDashboardClient initialUser={user} />;
}
