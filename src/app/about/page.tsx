import React from "react";
import fs from "fs";
import path from "path";
import Link from "next/link";
import { FileText, ShieldCheck, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { RevealOnScroll } from "@/components/RevealOnScroll";

export const dynamic = "force-dynamic";

interface ExtractionReport {
  generated_at: string;
  total_documents_discovered: number;
  documents_processed: number;
  documents_unprocessed: Array<{ filename: string; format: string; status: string; reason: string }>;
  total_institutions: number;
  total_courses: number;
  total_institution_programmes: number;
  programmes_with_institution_specific_overrides: number;
  total_utme_requirement_clauses: number;
  total_olevel_requirement_clauses: number;
  records_pending_manual_verification: number;
}

function loadExtractionReport(): ExtractionReport | null {
  try {
    const p = path.resolve(process.cwd(), "data", "extracted", "extraction_report.json");
    return JSON.parse(fs.readFileSync(p, "utf-8")) as ExtractionReport;
  } catch {
    return null;
  }
}

export default function AboutPage() {
  const report = loadExtractionReport();

  return (
    <div>
      <div className="bg-navy text-white py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-1">
            Trust, Sources &amp; Product Boundaries
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">About &amp; Methodology</h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 max-w-2xl">
            How Tertiary Guide extracts official institutional brochures, preserves institution-specific
            differences, and explains academic pathway suggestions honestly.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Mandatory Product Boundary Disclaimer */}
        <RevealOnScroll>
          <section className="rounded-2xl bg-burgundy-tint border border-burgundy/25 p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-extrabold text-burgundy flex items-center gap-2">
              <AlertCircle className="w-5 h-5" /> Important Informational Disclaimer
            </h2>
            <p className="text-sm text-charcoal leading-relaxed">
              Tertiary Guide is a <strong>course discovery and subject combination guidance platform</strong>.
              It is <strong>not</strong> an admission eligibility checker, an admission probability
              calculator, a JAMB admission predictor, or a guarantee of admission. Any cut-off marks
              or screening notes displayed are reference figures only. Always confirm current-session
              requirements directly with your chosen institution and JAMB.
            </p>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={60}>
          <section className="ap-card p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-navy">Why Tertiary Guide exists</h2>
            <p className="text-sm text-charcoal leading-relaxed">
              Choosing a tertiary course in Nigeria requires navigating over 1,500 pages of admission
              brochures across Universities, Polytechnics, Monotechnics, Colleges of Education, and
              Innovation Enterprise Institutions. Many students discover too late that a specific
              university requires Further Mathematics, or does not accept Agricultural Science in place
              of Biology. Tertiary Guide extracts these institutional documents once into a structured
              relational database so students, parents, and school counsellors can explore pathways
              and compare requirements in seconds.
            </p>
          </section>
        </RevealOnScroll>

        <RevealOnScroll delayMs={90}>
          <section className="ap-card p-6 space-y-3">
          <h2 className="text-xl font-extrabold text-navy">How course suggestions work</h2>
          <ul className="space-y-2.5 text-sm text-charcoal leading-relaxed">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
              <span>
                <strong>Institution-level evaluation:</strong> Every institution-programme record is
                compared individually against your entered O&apos;Level subjects and grades — we
                never collapse two universities into a single universal rule.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
              <span>
                <strong>Strict subject separation:</strong> Mathematics is never equated with Further
                Mathematics, English Language is never confused with Literature in English, and
                Economics is kept separate from Commerce.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
              <span>
                <strong>Accuracy over volume:</strong> We do not invent alternative subject
                combinations to inflate the number of suggestions. Missing data (such as cut-off
                marks not printed in the supplied brochures) is clearly labelled as unavailable.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-navy mt-0.5 shrink-0" />
              <span>
                <strong>Full source provenance:</strong> Every requirement displays its source
                document filename, page reference, academic session status, and verification state (
                <code>Extracted</code>, <code>Pending Review</code>, <code>Verified</code>,{" "}
                <code>Needs Correction</code>, or <code>Outdated</code>).
              </span>
            </li>
          </ul>
          </section>
        </RevealOnScroll>

        {report && (
          <RevealOnScroll delayMs={100}>
            <section className="ap-card p-6 space-y-4">
            <h2 className="text-xl font-extrabold text-navy flex items-center gap-2">
              <FileText className="w-5 h-5 text-burgundy" /> Data Extraction Transparency Report
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Documents Processed", val: `${report.documents_processed}/${report.total_documents_discovered}` },
                { label: "Institutions Indexed", val: report.total_institutions.toLocaleString() },
                { label: "Standardized Courses", val: report.total_courses.toLocaleString() },
                { label: "Institution Programmes", val: report.total_institution_programmes.toLocaleString() },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-ground border border-border">
                  <div className="text-xs text-muted">{m.label}</div>
                  <div className="text-xl font-extrabold text-navy mt-0.5">{m.val}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted">
              Includes{" "}
              <strong>{report.programmes_with_institution_specific_overrides.toLocaleString()}</strong>{" "}
              institution-programme records with institution-specific special consideration / waiver
              overrides extracted directly from brochure tables,{" "}
              <strong>{report.total_utme_requirement_clauses.toLocaleString()}</strong> UTME clauses,
              and <strong>{report.total_olevel_requirement_clauses.toLocaleString()}</strong>{" "}
              O&apos;Level clauses.
            </p>

            {report.documents_unprocessed.length > 0 && (
              <div className="rounded-xl bg-ground border border-border p-4 space-y-2">
                <div className="text-xs font-bold uppercase text-burgundy">
                  Unprocessed / Flagged Supplied Documents
                </div>
                {report.documents_unprocessed.map((doc) => (
                  <p key={doc.filename} className="text-xs text-charcoal">
                    <strong>{doc.filename}</strong> ({doc.format} — {doc.status}): {doc.reason}
                  </p>
                ))}
              </div>
            )}
            </section>
          </RevealOnScroll>
        )}

        <RevealOnScroll delayMs={110}>
          <section className="ap-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-navy flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-navy" /> Ongoing academic updates
              </h2>
              <p className="text-sm text-muted mt-1">
                Academic requirements evolve every session. Authorised administrators can verify,
                correct, mark outdated, or bulk-import new session datasets without changing
                application code.
              </p>
            </div>
            <Link href="/admin" className="ap-btn-primary text-sm shrink-0">
              Admin Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        </RevealOnScroll>
      </div>
    </div>
  );
}
