import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, Scale } from "lucide-react";
import { getPlatformSummaryStats, getPopularCourses } from "@/lib/queries";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { RevealOnScroll } from "@/components/RevealOnScroll";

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
    <div>
      {/* HERO SECTION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-burgundy-tint text-burgundy text-xs font-bold tracking-wider uppercase">
              Course and Pathway Discovery for Nigeria
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.12] tracking-tight text-navy">
              Discover <span className="text-burgundy">what you can study.</span> Understand{" "}
              <span className="text-burgundy">what you need.</span> Explore{" "}
              <span className="text-burgundy">where you can study.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted max-w-xl leading-relaxed">
              Search {stats.totalCourses.toLocaleString()} courses across{" "}
              {stats.totalInstitutions.toLocaleString()} Nigerian tertiary institutions for the
              JAMB/UTME and O&apos;Level subjects each school documents — or enter your WAEC/NECO
              results to explore possible academic pathways.
            </p>

            <HomeSearchBar
              popularCourses={popularCourses.map((c) => ({ name: c.name, slug: c.slug }))}
            />
          </div>

          {/* Right-side Pathway Preview Visual Card matching Landing page.png */}
          <div className="lg:col-span-5">
            <div className="bg-navy rounded-[20px] p-5 sm:p-6 text-white shadow-lg">
              <div className="bg-white text-charcoal rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-navy">Your possible pathways</span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-ground text-muted font-medium">
                    Illustrative view
                  </span>
                </div>

                <div className="divide-y divide-border">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-navy">Computer Science</div>
                      <div className="text-xs text-muted">Matches: English, Maths, Physics</div>
                    </div>
                    <span className="ap-badge-navy text-xs shrink-0">Subjects match</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-navy">Mechanical Engineering</div>
                      <div className="text-xs text-muted">May be missing: Chemistry</div>
                    </div>
                    <span className="ap-badge-burgundy text-xs shrink-0">Subject to add</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-navy">Medicine and Surgery</div>
                      <div className="text-xs text-muted">May be missing: Biology</div>
                    </div>
                    <span className="ap-badge-burgundy text-xs shrink-0">Subject to add</span>
                  </div>
                </div>
              </div>

              <div className="-mt-3 mx-3 bg-burgundy text-white rounded-2xl p-4 shadow-md border border-white/10">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                  Institution-Specific Data
                </div>
                <div className="text-sm font-bold mt-0.5">
                  {stats.totalProgrammes.toLocaleString()} documented programme records
                </div>
                <div className="text-xs text-white/80 mt-0.5">
                  {stats.withOverrides.toLocaleString()} include institution-specific waiver &amp;
                  subject variations
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TWO PRIMARY PATHWAY CARDS (Path A & Path B) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-10">
          <RevealOnScroll delayMs={40}>
            <Link
              href="/courses"
              className="group ap-hover-lift rounded-[18px] bg-navy text-white p-6 sm:p-7 flex flex-col justify-between min-h-[210px] hover:bg-navy-hover shadow-sm"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-4">
                  Path A
                </span>
                <h2 className="text-2xl font-extrabold mb-2">I Know What I Want to Study</h2>
                <p className="text-sm text-white/80 leading-relaxed max-w-md">
                  Search a course and see every Nigerian institution offering it, the JAMB subject
                  combination, WAEC/NECO O&apos;Level subjects, and each institution&apos;s own
                  documented requirements.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold group-hover:translate-x-1.5 transition-transform">
                Search a course <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </RevealOnScroll>

          <RevealOnScroll delayMs={120}>
            <Link
              href="/discover"
              className="group ap-hover-lift rounded-[18px] bg-burgundy text-white p-6 sm:p-7 flex flex-col justify-between min-h-[210px] hover:bg-burgundy-hover shadow-sm"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-4">
                  Path B
                </span>
                <h2 className="text-2xl font-extrabold mb-2">Help Me Discover What I Can Study</h2>
                <p className="text-sm text-white/85 leading-relaxed max-w-md">
                  Enter your WAEC, NECO, or NABTEB results and explore possible academic pathways, the
                  subjects that match, what may be missing, and how institutions differ.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold group-hover:translate-x-1.5 transition-transform">
                Discover my pathways <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </RevealOnScroll>
        </div>

        {/* TRUST STRIP */}
        <RevealOnScroll delayMs={160}>
          <div className="mt-6 ap-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-medium text-charcoal">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-burgundy" />
              Sourced from official Nigerian admission brochures
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-burgundy" />
              Source document and verification status on every requirement
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-burgundy" />
              Possible pathways, never admission predictions or guarantees
            </span>
          </div>
        </RevealOnScroll>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <RevealOnScroll>
          <div className="text-xs font-bold uppercase tracking-wider text-muted mb-1">
            How it works
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy mb-6">
            Three steps from curiosity to a shortlist
          </h2>
        </RevealOnScroll>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              num: "01",
              title: "Choose your starting point",
              desc: "Begin with a course you already have in mind, or start from the O'Level subjects and grades you already have.",
            },
            {
              num: "02",
              title: "Understand what you need",
              desc: "Review JAMB subject combinations, WAEC/NECO subjects and grades, and institution-specific considerations with full source provenance.",
            },
            {
              num: "03",
              title: "Explore and compare",
              desc: "Put institutions side by side to see exact requirement differences and save a shortlist to revisit anytime.",
            },
          ].map((step, idx) => (
            <RevealOnScroll key={step.num} delayMs={idx * 90}>
              <div className="ap-card p-6 h-full">
                <div className="text-3xl font-extrabold text-burgundy mb-3">{step.num}</div>
                <h3 className="text-base font-bold text-navy mb-1.5">{step.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{step.desc}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* DISCOVER PATHWAYS EXPLANATION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <RevealOnScroll>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">
                Discover Pathways
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy leading-tight">
                See what your results can lead to
              </h2>
              <p className="text-sm sm:text-base text-muted leading-relaxed">
                We compare your entered subjects and grades against each institution&apos;s documented
                O&apos;Level requirements. Every suggestion explains itself clearly — nothing is
                hidden behind an opaque score or probability estimate.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {[
                  { title: "Why it was suggested", desc: "The exact subjects in your profile that matched" },
                  { title: "What matches", desc: "Your documented subjects and recorded grades" },
                  { title: "What may be missing", desc: "Subjects or grade thresholds to pay attention to" },
                  { title: "JAMB combination", desc: "Documented UTME subjects for each school" },
                  { title: "Institutions", desc: "Every school offering the course in our database" },
                  { title: "Differences", desc: "Where institutions specify distinct requirements" },
                ].map((item) => (
                  <div key={item.title} className="border-l-2 border-burgundy pl-3">
                    <div className="text-sm font-bold text-navy">{item.title}</div>
                    <div className="text-xs text-muted">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="ap-card p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Pathway explanation preview
                    </div>
                    <h3 className="text-xl font-extrabold text-navy mt-0.5">Computer Science</h3>
                  </div>
                  <span className="ap-badge-navy">Subjects match</span>
                </div>

                <div className="divide-y divide-border text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-muted">Why suggested</span>
                    <span className="font-semibold text-navy text-right">
                      English, Mathematics, Physics, Chemistry
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-muted">JAMB combination</span>
                    <span className="font-semibold text-navy text-right">
                      Use of English, Maths, Physics + 1
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-muted">Institution variation</span>
                    <span className="ap-badge-burgundy text-xs">
                      UNILAG also lists Further Maths
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-muted">Documented guidance</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-navy">
                      <CheckCircle2 className="w-4 h-4 text-burgundy" /> Source &amp; page cited
                    </span>
                  </div>
                </div>

                <div className="pt-1 flex flex-wrap gap-3">
                  <Link href="/discover" className="ap-btn-burgundy text-sm">
                    Try with your O&apos;Level results <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link href="/courses/computer-science" className="ap-btn-outline text-sm">
                    Explore Computer Science
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* POPULAR COURSES */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <RevealOnScroll>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-muted mb-1">
                Popular courses
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy">
                Start with a course people search for
              </h2>
            </div>
            <Link
              href="/courses"
              className="text-sm font-bold text-burgundy hover:underline inline-flex items-center gap-1 shrink-0"
            >
              View all courses <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {popularCourses.map((c) => (
              <Link
                key={c.slug}
                href={`/courses/${c.slug}`}
                className="ap-pill-interactive inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full bg-white border border-border text-sm font-semibold text-navy hover:border-navy hover:bg-navy-tint/40"
              >
                <span>{c.name}</span>
                <span className="text-xs text-muted font-medium">({c.institution_count})</span>
              </Link>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* BROWSE BY INSTITUTION TYPE */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <RevealOnScroll>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-muted mb-1">
                Institutions
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy">
                Browse by institution type
              </h2>
            </div>
            <Link
              href="/institutions"
              className="text-sm font-bold text-burgundy hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Full directory <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </RevealOnScroll>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {institutionCards.map((card, idx) => (
            <RevealOnScroll key={card.title} delayMs={idx * 60}>
              <Link
                href={card.href}
                className="ap-card p-5 h-full hover:border-navy group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="font-bold text-navy group-hover:text-burgundy transition-colors inline-flex items-center gap-1.5">
                      {card.title}
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </h3>
                    <span className="ap-badge-navy text-xs">{card.count}</span>
                  </div>
                  <p className="text-sm text-muted">{card.desc}</p>
                </div>
              </Link>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* BOTTOM CTA BANNER */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-8">
        <RevealOnScroll>
          <div className="bg-navy text-white rounded-[20px] p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                Start with the course, or start with your results.
              </h2>
              <p className="text-sm text-white/75 mt-2 max-w-lg flex items-center gap-4 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-burgundy-tint" />
                  {stats.totalSources.toLocaleString()} source sections indexed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-burgundy-tint" />
                  Compare schools side by side
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/courses"
                className="ap-cta-light ap-pill-interactive inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-white text-navy font-bold text-sm hover:bg-navy-tint"
              >
                Find a course
              </Link>
              <Link
                href="/discover"
                className="ap-pill-interactive inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-burgundy text-white font-bold text-sm hover:bg-burgundy-hover border border-white/20"
              >
                Discover my pathways
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}
