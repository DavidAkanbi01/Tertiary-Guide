import React from "react";
import { getPlatformSummaryStats, getPopularCourses } from "@/lib/queries";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [stats, popularCourses] = await Promise.all([
    getPlatformSummaryStats(),
    getPopularCourses(10),
  ]);

  const countBy = (type: string, ownership?: string) =>
    stats.byType
      .filter((r) => r.institution_type === type && (!ownership || r.ownership === ownership))
      .reduce((acc, r) => acc + r.count, 0);

  const institutionCards = [
    {
      title: "Federal universities",
      desc: "Owned and funded by the federal government.",
      count: countBy("University", "Federal"),
      href: "/institutions?institutionType=University&ownership=Federal",
    },
    {
      title: "State universities",
      desc: "Owned and operated by state governments.",
      count: countBy("University", "State"),
      href: "/institutions?institutionType=University&ownership=State",
    },
    {
      title: "Private universities",
      desc: "Privately owned and NUC-licensed institutions.",
      count: countBy("University", "Private"),
      href: "/institutions?institutionType=University&ownership=Private",
    },
    {
      title: "Polytechnics & monotechnics",
      desc: "National Diploma (ND) and specialised programmes.",
      count: countBy("Polytechnic") + countBy("Monotechnic"),
      href: "/institutions?institutionType=Polytechnic",
    },
    {
      title: "Colleges of education",
      desc: "Nigeria Certificate in Education (NCE) pathways.",
      count: countBy("College of Education"),
      href: "/institutions?institutionType=College%20of%20Education",
    },
    {
      title: "Innovation enterprise institutions",
      desc: "Practical technical & NID programmes.",
      count: countBy("Innovation Enterprise Institution"),
      href: "/institutions?institutionType=Innovation%20Enterprise%20Institution",
    },
  ];

  return (
    <HomeClient
      stats={{
        totalInstitutions: stats.totalInstitutions,
        totalCourses: stats.totalCourses,
        totalProgrammes: stats.totalProgrammes,
      }}
      popularCourses={popularCourses.map((c) => ({
        name: c.name,
        slug: c.slug,
        institution_count: c.institution_count,
      }))}
      institutionCards={institutionCards}
    />
  );
}
