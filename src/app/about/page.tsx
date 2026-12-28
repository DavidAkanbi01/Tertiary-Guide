import React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Mail, Award, Compass, ArrowRight } from "lucide-react";
import { RevealOnScroll } from "@/components/RevealOnScroll";

export const dynamic = "force-dynamic";

export default function AboutPage() {
  return (
    <div>
      <div className="bg-navy text-white py-6 sm:py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Guidance, Standards &amp; Support
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">About &amp; Methodology</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            How Tertiary Guide organizes Nigerian tertiary admission requirements, highlights
            competitive course rankings, and helps students explore academic pathways clearly.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {/* Product Boundary Disclaimer */}
        <RevealOnScroll>
          <section className="rounded-2xl bg-burgundy-tint border border-burgundy/25 p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-extrabold text-burgundy flex items-center gap-2">
              <AlertCircle className="w-5 h-5" /> Important Informational Disclaimer
            </h2>
            <p className="text-sm text-charcoal leading-relaxed">
              Tertiary Guide is a{" "}
              <strong>course discovery and subject combination guidance platform</strong>. It is{" "}
              <strong>not</strong> an admission eligibility checker, an admission probability
              calculator, a JAMB admission predictor, or a guarantee of admission. Cut-off marks,
              competitiveness labels, and course rankings are reference guides only. Always confirm
              current-session requirements directly with your chosen institution and JAMB.
            </p>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={50}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-navy">Why Tertiary Guide exists</h2>
            <p className="text-sm text-charcoal leading-relaxed">
              Choosing a tertiary course in Nigeria means comparing requirements across hundreds of
              Universities, Polytechnics, Monotechnics, Colleges of Education, and Innovation
              Enterprise Institutions. Many students discover too late that a specific university
              requires Further Mathematics, or treats Agricultural Science differently from Biology.
              Tertiary Guide brings these institution-specific subject combinations together in one
              searchable place so students, parents, and school counsellors can compare options
              faster and with greater clarity.
            </p>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={80}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-navy flex items-center gap-2">
              <Compass className="w-5 h-5 text-burgundy" /> How course suggestions work
            </h2>
            <ul className="space-y-2.5 text-sm text-charcoal leading-relaxed">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
                <span>
                  <strong>Institution-level evaluation:</strong> Every school&apos;s published
                  requirements are compared individually against your entered O&apos;Level subjects
                  and grades — we never assume one universal rule fits every university.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
                <span>
                  <strong>Strict subject separation:</strong> Mathematics is never equated with
                  Further Mathematics, English Language is never confused with Literature in
                  English, and Economics is kept separate from Commerce.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
                <span>
                  <strong>Clarity over inflated lists:</strong> We avoid guessing or inventing
                  subject combinations just to show more courses. When a requirement needs extra
                  confirmation, we tell you clearly to check directly with the institution.
                </span>
              </li>
            </ul>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={100}>
          <section className="ap-card p-5 sm:p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-navy flex items-center gap-2">
              <Award className="w-5 h-5 text-burgundy" /> Course rankings &amp; competitiveness
            </h2>
            <p className="text-sm text-charcoal leading-relaxed">
              For major courses, Tertiary Guide highlights nationally recognized institutions (such
              as UI, UNILAG, OAU, ABU Zaria, UNN, FUTA, UNIBEN, UNILORIN, Covenant, and others)
              alongside competitiveness tiers (<em>Very Competitive</em>, <em>Highly Competitive</em>,{" "}
              <em>Moderately Competitive</em>, and <em>Accessible</em>). These rankings reflect
              historical academic standing, accreditation pedigree, teaching hospitals or lab
              infrastructure, employer reputation, and admissions demand — strictly as a discovery
              guide, never a final verdict on quality.
            </p>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={120}>
          <section
            id="contact"
            className="ap-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-navy flex items-center gap-2">
                <Mail className="w-5 h-5 text-burgundy" /> Contact &amp; Support
              </h2>
              <p className="text-sm text-muted max-w-xl leading-relaxed">
                Spotted an outdated subject requirement, a missing institution, or have feedback to
                improve Tertiary Guide? Reach out directly and we will review and update it.
              </p>
              <a
                href="mailto:support@tertiaryguide.ng"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-navy hover:text-burgundy hover:underline"
              >
                support@tertiaryguide.ng
              </a>
            </div>
            <Link href="/courses" className="ap-btn-primary text-sm shrink-0">
              Explore Courses <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        </RevealOnScroll>
      </div>
    </div>
  );
}
