"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  Building2,
  BookOpen,
  FileCheck2,
  Upload,
  Search,
  CheckCircle2,
  AlertTriangle,
  Archive,
  Edit3,
  Plus,
  LogOut,
  RefreshCw,
  Tag,
  X,
  FileText,
} from "lucide-react";
import { VerificationBadge } from "./VerificationBadge";

interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: "admin" | "student";
}

interface OverviewData {
  counts: {
    totalInstitutions: number;
    totalCourses: number;
    totalProgrammes: number;
    totalOlevelClauses: number;
    totalUtmeClauses: number;
    totalSources: number;
    totalSubjects: number;
    pendingReview: number;
    verified: number;
    extracted: number;
    needsCorrection: number;
    outdated: number;
    withInstitutionOverrides: number;
  };
  recentAuditLogs: Array<{
    id: number;
    entity_type: string;
    entity_id: number | null;
    action: string;
    changed_by: string;
    summary: string;
    created_at: string;
  }>;
  sources: Array<{
    document_filename: string;
    document_type: string;
    academic_session: string;
    section_count: number;
    processed_at: string;
  }>;
  storage?: {
    mode: "turso" | "wasm";
    isPersistent: boolean;
  };
}

interface ProgrammeRow {
  id: number;
  published_title: string;
  qualification: string;
  academic_session: string;
  olevel_summary_text: string;
  olevel_min_credits: number | null;
  olevel_max_sittings: number | null;
  utme_subjects_text: string;
  direct_entry_text: string;
  special_considerations_text: string;
  cutoff_mark: number | null;
  cutoff_type: string | null;
  additional_notes: string;
  has_institution_override: number;
  verification_status: string;
  institution_id: number;
  institution_name: string;
  institution_code: string;
  state: string;
  course_id: number;
  course_name: string;
  source_filename: string;
  source_page: number | null;
  source_raw_text: string;
}

interface InstitutionRow {
  id: number;
  code: string;
  name: string;
  slug: string;
  institution_type: string;
  ownership: string;
  state: string;
  location: string;
  website: string;
  verification_status: string;
  programme_count: number;
}

interface CourseRow {
  id: number;
  name: string;
  slug: string;
  faculty_name: string;
  qualification: string;
  description: string;
  aliases: string[];
  institution_count: number;
}

interface SubjectRow {
  id: number;
  name: string;
  category: string;
  aliases: string[];
}

type AdminTab = "overview" | "programmes" | "institutions" | "courses" | "subjects" | "import";

const SAMPLE_BULK_IMPORT = JSON.stringify(
  {
    records: [
      {
        institution_code: "FUTMINNA",
        institution_name: "Federal University of Technology, Minna",
        institution_type: "University",
        ownership: "Federal",
        state: "Niger",
        course_name: "Computer Science",
        faculty_name: "Sciences",
        qualification: "B.Tech.",
        academic_session: "2025/2026",
        olevel_summary_text:
          "Five (5) SSC credit passes in English Language, Mathematics, Physics, Chemistry and one other science subject.",
        olevel_min_credits: 5,
        olevel_compulsory_subjects: ["English Language", "Mathematics", "Physics", "Chemistry"],
        utme_subjects_text: "Mathematics, Physics and Chemistry or Biology",
        direct_entry_text: "Two A-Level passes in Mathematics and Physics, or ND Upper Credit.",
        cutoff_mark: 180,
        source_document: "Institutional Verification 2025/2026",
        verification_status: "Verified",
      },
    ],
  },
  null,
  2
);

export function AdminDashboardClient({ initialAdmin }: { initialAdmin: AdminUser | null }) {
  const [admin, setAdmin] = useState<AdminUser | null>(initialAdmin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Programmes state
  const [progQuery, setProgQuery] = useState("");
  const [progStatus, setProgStatus] = useState("all");
  const [progPage, setProgPage] = useState(1);
  const [programmes, setProgrammes] = useState<ProgrammeRow[]>([]);
  const [progTotal, setProgTotal] = useState(0);
  const [editingProg, setEditingProg] = useState<ProgrammeRow | null>(null);

  // Institutions state
  const [instQuery, setInstQuery] = useState("");
  const [instStatus, setInstStatus] = useState("all");
  const [instPage, setInstPage] = useState(1);
  const [institutions, setInstitutions] = useState<InstitutionRow[]>([]);
  const [instTotal, setInstTotal] = useState(0);
  const [editingInst, setEditingInst] = useState<Partial<InstitutionRow> | null>(null);
  const [creatingInst, setCreatingInst] = useState(false);

  // Courses state
  const [courseQuery, setCourseQuery] = useState("");
  const [coursePage, setCoursePage] = useState(1);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [courseTotal, setCourseTotal] = useState(0);
  const [editingCourse, setEditingCourse] = useState<{
    id?: number;
    name: string;
    faculty_name: string;
    qualification: string;
    description: string;
    aliasesText: string;
  } | null>(null);

  // Subjects state
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [newSubjName, setNewSubjName] = useState("");
  const [newSubjCat, setNewSubjCat] = useState("Science");
  const [newSubjAliases, setNewSubjAliases] = useState("");

  // Bulk import state
  const [importJson, setImportJson] = useState(SAMPLE_BULK_IMPORT);
  const [importing, setImporting] = useState(false);

  const flash = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.ok) setOverview(await res.json());
  }, []);

  const loadProgrammes = useCallback(async () => {
    const sp = new URLSearchParams({ q: progQuery, status: progStatus, page: String(progPage) });
    const res = await fetch(`/api/admin/programmes?${sp}`);
    if (res.ok) {
      const data = await res.json();
      setProgrammes(data.items);
      setProgTotal(data.total);
    }
  }, [progQuery, progStatus, progPage]);

  const loadInstitutions = useCallback(async () => {
    const sp = new URLSearchParams({ q: instQuery, status: instStatus, page: String(instPage) });
    const res = await fetch(`/api/admin/institutions?${sp}`);
    if (res.ok) {
      const data = await res.json();
      setInstitutions(data.items);
      setInstTotal(data.total);
    }
  }, [instQuery, instStatus, instPage]);

  const loadCourses = useCallback(async () => {
    const sp = new URLSearchParams({ q: courseQuery, page: String(coursePage) });
    const res = await fetch(`/api/admin/courses?${sp}`);
    if (res.ok) {
      const data = await res.json();
      setCourses(data.items);
      setCourseTotal(data.total);
    }
  }, [courseQuery, coursePage]);

  const loadSubjects = useCallback(async () => {
    const res = await fetch("/api/admin/subjects");
    if (res.ok) {
      const data = await res.json();
      setSubjects(data.items);
    }
  }, []);

  useEffect(() => {
    if (!admin) return;
    loadOverview();
  }, [admin, loadOverview]);

  useEffect(() => {
    if (!admin) return;
    if (activeTab === "programmes") loadProgrammes();
    if (activeTab === "institutions") loadInstitutions();
    if (activeTab === "courses") loadCourses();
    if (activeTab === "subjects") loadSubjects();
  }, [admin, activeTab, loadProgrammes, loadInstitutions, loadCourses, loadSubjects]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Sign-in failed.");
      } else if (data.user?.role !== "admin") {
        setAuthError("This account does not have administrator privileges.");
      } else {
        setAdmin(data.user);
      }
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAdmin(null);
  }

  async function quickStatusChange(id: number, status: string) {
    const res = await fetch("/api/admin/programmes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, verification_status: status }),
    });
    if (res.ok) {
      flash("ok", `Programme #${id} marked as ${status}.`);
      loadProgrammes();
      loadOverview();
    } else {
      flash("err", "Could not update status.");
    }
  }

  async function saveProgrammeEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProg) return;
    const res = await fetch("/api/admin/programmes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingProg.id,
        published_title: editingProg.published_title,
        academic_session: editingProg.academic_session,
        olevel_summary_text: editingProg.olevel_summary_text,
        olevel_min_credits: editingProg.olevel_min_credits,
        olevel_max_sittings: editingProg.olevel_max_sittings,
        utme_subjects_text: editingProg.utme_subjects_text,
        direct_entry_text: editingProg.direct_entry_text,
        special_considerations_text: editingProg.special_considerations_text,
        cutoff_mark: editingProg.cutoff_mark,
        additional_notes: editingProg.additional_notes,
        verification_status: editingProg.verification_status,
        has_institution_override: true,
      }),
    });
    if (res.ok) {
      flash("ok", `Saved changes to ${editingProg.institution_name} — ${editingProg.course_name}.`);
      setEditingProg(null);
      loadProgrammes();
      loadOverview();
    } else {
      const err = await res.json();
      flash("err", err.error || "Could not save programme.");
    }
  }

  async function saveInstitution(e: React.FormEvent) {
    e.preventDefault();
    if (!editingInst) return;
    const method = creatingInst ? "POST" : "PATCH";
    const res = await fetch("/api/admin/institutions", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingInst),
    });
    const data = await res.json();
    if (res.ok) {
      flash("ok", creatingInst ? "Institution created." : "Institution updated.");
      setEditingInst(null);
      setCreatingInst(false);
      loadInstitutions();
      loadOverview();
    } else {
      flash("err", data.error || "Could not save institution.");
    }
  }

  async function saveCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCourse) return;
    const aliases = editingCourse.aliasesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const method = editingCourse.id ? "PATCH" : "POST";
    const res = await fetch("/api/admin/courses", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingCourse.id,
        name: editingCourse.name,
        faculty_name: editingCourse.faculty_name,
        qualification: editingCourse.qualification,
        description: editingCourse.description,
        aliases,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      flash("ok", editingCourse.id ? "Course updated." : "Course created.");
      setEditingCourse(null);
      loadCourses();
      loadOverview();
    } else {
      flash("err", data.error || "Could not save course.");
    }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSubjName,
        category: newSubjCat,
        aliases: newSubjAliases
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      flash("ok", `Added subject ${newSubjName}.`);
      setNewSubjName("");
      setNewSubjAliases("");
      loadSubjects();
      loadOverview();
    } else {
      flash("err", data.error || "Could not add subject.");
    }
  }

  async function runBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const payload = JSON.parse(importJson);
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        flash("ok", `Bulk import complete: ${data.inserted} created, ${data.updated} updated.`);
        loadOverview();
      } else {
        flash("err", data.error || "Bulk import failed.");
      }
    } catch {
      flash("err", "Invalid JSON format. Check your syntax and try again.");
    } finally {
      setImporting(false);
    }
  }

  // Protected Sign-In Screen
  if (!admin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="ap-card p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 ap-badge-navy mb-4">
            <ShieldCheck className="w-4 h-4" />
            Protected Administration
          </div>
          <h1 className="text-2xl font-extrabold text-navy mb-2">Admin Dashboard Sign In</h1>
          <p className="text-sm text-muted mb-6">
            Sign in with an administrator account to verify extracted brochure requirements, update
            institution-specific rules, or import new academic session datasets.
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-burgundy-tint text-burgundy text-sm font-medium border border-burgundy/20">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@admitpath.ng"
                className="ap-input w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="ap-input w-full"
              />
            </div>
            <button type="submit" disabled={authLoading} className="ap-btn-primary w-full">
              {authLoading ? "Signing in..." : "Sign in to Admin Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 ap-badge-navy mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Academic Data Governance
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">
            Tertiary Guide Admin Dashboard
          </h1>
          <p className="text-sm text-muted">
            Signed in as <span className="font-semibold text-charcoal">{admin.email}</span>. All
            edits preserve source provenance and audit logs.
          </p>
        </div>
        <button type="button" onClick={handleLogout} className="ap-btn-outline self-start">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl text-sm font-semibold border ${
            feedback.type === "ok"
              ? "bg-navy-tint text-navy border-navy/20"
              : "bg-burgundy-tint text-burgundy border-burgundy/20"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-border pb-3">
        {(
          [
            { id: "overview", label: "Overview & Sources", icon: FileCheck2 },
            { id: "programmes", label: "Programmes & Verification", icon: CheckCircle2 },
            { id: "institutions", label: "Institutions", icon: Building2 },
            { id: "courses", label: "Courses & Aliases", icon: BookOpen },
            { id: "subjects", label: "Subjects", icon: Tag },
            { id: "import", label: "Bulk Import", icon: Upload },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? "bg-navy text-white"
                  : "bg-white text-charcoal border border-border hover:bg-navy-tint/50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && overview && (
        <div className="space-y-6">
          {overview.storage && !overview.storage.isPersistent && (
            <div className="rounded-xl bg-burgundy-tint/70 border border-burgundy/25 px-4 py-3 text-sm text-burgundy">
              <strong>Read-only serverless snapshot mode:</strong> Changes apply in memory only
              until you configure <code>TURSO_DATABASE_URL</code> and{" "}
              <code>TURSO_AUTH_TOKEN</code> in your hosting environment variables and run{" "}
              <code>npm run db:push-turso</code>.
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Institutions", value: overview.counts.totalInstitutions, accent: "navy" },
              { label: "Standardized Courses", value: overview.counts.totalCourses, accent: "navy" },
              { label: "Institution Programmes", value: overview.counts.totalProgrammes, accent: "navy" },
              { label: "Institution-Specific Overrides", value: overview.counts.withInstitutionOverrides, accent: "burgundy" },
              { label: "O'Level Clauses", value: overview.counts.totalOlevelClauses, accent: "navy" },
              { label: "Verified Records", value: overview.counts.verified, accent: "navy" },
              { label: "Pending Verification", value: overview.counts.pendingReview, accent: "burgundy" },
              { label: "Outdated / Needs Fix", value: overview.counts.outdated + overview.counts.needsCorrection, accent: "burgundy" },
            ].map((stat) => (
              <div key={stat.label} className="ap-card p-4">
                <div className="text-xs font-semibold text-muted uppercase tracking-wide">
                  {stat.label}
                </div>
                <div
                  className={`text-2xl sm:text-3xl font-extrabold mt-1 ${
                    stat.accent === "burgundy" ? "text-burgundy" : "text-navy"
                  }`}
                >
                  {stat.value.toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="ap-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-navy flex items-center gap-2">
                  <FileText className="w-5 h-5 text-burgundy" />
                  Tracked Source Documents ({overview.sources.length})
                </h2>
                <button
                  type="button"
                  onClick={loadOverview}
                  className="text-xs font-semibold text-navy hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted uppercase">
                      <th className="py-2 pr-3">Document</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 text-right">Sections</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {overview.sources.map((s) => (
                      <tr key={`${s.document_filename}-${s.academic_session}`}>
                        <td className="py-2.5 pr-3 font-medium text-navy">{s.document_filename}</td>
                        <td className="py-2.5 pr-3 text-muted">{s.document_type}</td>
                        <td className="py-2.5 text-right font-semibold">{s.section_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ap-card p-5">
              <h2 className="text-lg font-bold text-navy mb-4">Recent Audit Trail</h2>
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {overview.recentAuditLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-ground border border-border text-sm">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-navy capitalize">
                        {log.entity_type} · {log.action.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs text-muted">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-charcoal">{log.summary}</p>
                    <p className="text-xs text-muted mt-1">By {log.changed_by}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROGRAMMES & VERIFICATION */}
      {activeTab === "programmes" && (
        <div className="space-y-4">
          <div className="ap-card p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={progQuery}
                onChange={(e) => {
                  setProgQuery(e.target.value);
                  setProgPage(1);
                }}
                placeholder="Search by course name, institution, or brochure code..."
                className="ap-input w-full pl-9"
              />
            </div>
            <select
              value={progStatus}
              onChange={(e) => {
                setProgStatus(e.target.value);
                setProgPage(1);
              }}
              className="ap-input"
            >
              <option value="all">All verification statuses</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Extracted">Extracted</option>
              <option value="Verified">Verified</option>
              <option value="Needs Correction">Needs Correction</option>
              <option value="Outdated">Outdated</option>
            </select>
          </div>

          <div className="text-sm text-muted">
            Showing <strong className="text-navy">{programmes.length}</strong> of{" "}
            <strong className="text-navy">{progTotal.toLocaleString()}</strong> institution-programme
            records.
          </div>

          <div className="space-y-3">
            {programmes.map((p) => (
              <div key={p.id} className="ap-card p-4 sm:p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-navy text-base">{p.course_name}</span>
                      <span className="text-muted">·</span>
                      <span className="font-semibold text-charcoal">{p.institution_name}</span>
                      <VerificationBadge status={p.verification_status} />
                      {Boolean(p.has_institution_override) && (
                        <span className="ap-badge-burgundy">Institution-specific override</span>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      Code: <strong>{p.institution_code}</strong> · {p.state} · {p.qualification} ·
                      Session: <strong>{p.academic_session}</strong> · Source: {p.source_filename}
                      {p.source_page ? ` (p.${p.source_page})` : ""}
                    </p>
                    <p className="text-sm text-charcoal mt-2">
                      <strong className="text-navy">O&apos;Level:</strong>{" "}
                      {p.olevel_summary_text.slice(0, 220)}
                      {p.olevel_summary_text.length > 220 ? "..." : ""}
                    </p>
                    <p className="text-sm text-charcoal">
                      <strong className="text-navy">UTME:</strong> {p.utme_subjects_text}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingProg({ ...p })}
                      className="ap-btn-outline text-xs px-3 min-h-[38px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    {p.verification_status !== "Verified" && (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p.id, "Verified")}
                        className="ap-btn-primary text-xs px-3 min-h-[38px]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                      </button>
                    )}
                    {p.verification_status !== "Needs Correction" && (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p.id, "Needs Correction")}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-burgundy-tint text-burgundy text-xs font-semibold hover:bg-burgundy/15"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" /> Flag
                      </button>
                    )}
                    {p.verification_status !== "Outdated" && (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p.id, "Outdated")}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-[#ECE9E2] text-charcoal text-xs font-semibold hover:bg-[#DFDBD2]"
                      >
                        <Archive className="w-3.5 h-3.5" /> Outdated
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {progTotal > 25 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={progPage <= 1}
                onClick={() => setProgPage((p) => p - 1)}
                className="ap-btn-outline text-sm"
              >
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {progPage} of {Math.ceil(progTotal / 25)}
              </span>
              <button
                type="button"
                disabled={progPage * 25 >= progTotal}
                onClick={() => setProgPage((p) => p + 1)}
                className="ap-btn-outline text-sm"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INSTITUTIONS */}
      {activeTab === "institutions" && (
        <div className="space-y-4">
          <div className="ap-card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            <input
              type="text"
              value={instQuery}
              onChange={(e) => {
                setInstQuery(e.target.value);
                setInstPage(1);
              }}
              placeholder="Search institution name, code, or state..."
              className="ap-input flex-1"
            />
            <select
              value={instStatus}
              onChange={(e) => {
                setInstStatus(e.target.value);
                setInstPage(1);
              }}
              className="ap-input"
            >
              <option value="all">All statuses</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Extracted">Extracted</option>
              <option value="Verified">Verified</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setCreatingInst(true);
                setEditingInst({
                  code: "",
                  name: "",
                  institution_type: "University",
                  ownership: "Federal",
                  state: "Lagos",
                  location: "",
                  website: "",
                  verification_status: "Verified",
                });
              }}
              className="ap-btn-primary shrink-0"
            >
              <Plus className="w-4 h-4" /> Add Institution
            </button>
          </div>

          <div className="ap-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted uppercase bg-ground/60">
                  <th className="p-3">Institution</th>
                  <th className="p-3">Code</th>
                  <th className="p-3">Type &amp; Ownership</th>
                  <th className="p-3">State</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {institutions.map((inst) => (
                  <tr key={inst.id} className="hover:bg-ground/40">
                    <td className="p-3 font-semibold text-navy">
                      {inst.name}
                      <div className="text-xs text-muted font-normal">
                        {inst.programme_count} programme(s)
                      </div>
                    </td>
                    <td className="p-3 font-mono text-xs">{inst.code}</td>
                    <td className="p-3">
                      {inst.ownership} {inst.institution_type}
                    </td>
                    <td className="p-3">{inst.state}</td>
                    <td className="p-3">
                      <VerificationBadge status={inst.verification_status} />
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingInst(false);
                          setEditingInst({ ...inst });
                        }}
                        className="text-navy font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {instTotal > 25 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={instPage <= 1}
                onClick={() => setInstPage((p) => p - 1)}
                className="ap-btn-outline text-sm"
              >
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {instPage} of {Math.ceil(instTotal / 25)}
              </span>
              <button
                type="button"
                disabled={instPage * 25 >= instTotal}
                onClick={() => setInstPage((p) => p + 1)}
                className="ap-btn-outline text-sm"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: COURSES & ALIASES */}
      {activeTab === "courses" && (
        <div className="space-y-4">
          <div className="ap-card p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={courseQuery}
              onChange={(e) => {
                setCourseQuery(e.target.value);
                setCoursePage(1);
              }}
              placeholder="Search courses or aliases..."
              className="ap-input flex-1"
            />
            <button
              type="button"
              onClick={() =>
                setEditingCourse({
                  name: "",
                  faculty_name: "Sciences",
                  qualification: "B.Sc.",
                  description: "",
                  aliasesText: "",
                })
              }
              className="ap-btn-primary shrink-0"
            >
              <Plus className="w-4 h-4" /> Add Course
            </button>
          </div>

          <div className="ap-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted uppercase bg-ground/60">
                  <th className="p-3">Course</th>
                  <th className="p-3">Faculty</th>
                  <th className="p-3">Aliases</th>
                  <th className="p-3 text-right">Schools</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-ground/40">
                    <td className="p-3 font-semibold text-navy">{c.name}</td>
                    <td className="p-3 text-muted">{c.faculty_name}</td>
                    <td className="p-3 text-xs text-muted">
                      {c.aliases.length > 0 ? c.aliases.join(", ") : "—"}
                    </td>
                    <td className="p-3 text-right font-semibold">{c.institution_count}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCourse({
                            id: c.id,
                            name: c.name,
                            faculty_name: c.faculty_name,
                            qualification: c.qualification,
                            description: c.description,
                            aliasesText: c.aliases.join(", "),
                          })
                        }
                        className="text-navy font-semibold hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {courseTotal > 25 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={coursePage <= 1}
                onClick={() => setCoursePage((p) => p - 1)}
                className="ap-btn-outline text-sm"
              >
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {coursePage} of {Math.ceil(courseTotal / 25)}
              </span>
              <button
                type="button"
                disabled={coursePage * 25 >= courseTotal}
                onClick={() => setCoursePage((p) => p + 1)}
                className="ap-btn-outline text-sm"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SUBJECTS */}
      {activeTab === "subjects" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={addSubject} className="ap-card p-5 space-y-4 self-start">
            <h2 className="text-lg font-bold text-navy">Add Standardized Subject</h2>
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">Canonical Name</label>
              <input
                type="text"
                required
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="e.g. Catering Craft Practice"
                className="ap-input w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">Category</label>
              <select
                value={newSubjCat}
                onChange={(e) => setNewSubjCat(e.target.value)}
                className="ap-input w-full"
              >
                <option value="Core">Core</option>
                <option value="Science">Science</option>
                <option value="Social Science">Social Science</option>
                <option value="Arts">Arts</option>
                <option value="Commercial">Commercial</option>
                <option value="Technical">Technical</option>
                <option value="Languages">Languages</option>
                <option value="Vocational">Vocational</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Aliases (comma-separated)
              </label>
              <input
                type="text"
                value={newSubjAliases}
                onChange={(e) => setNewSubjAliases(e.target.value)}
                placeholder="e.g. Catering, CCP"
                className="ap-input w-full"
              />
            </div>
            <button type="submit" className="ap-btn-primary w-full">
              Add Subject
            </button>
          </form>

          <div className="lg:col-span-2 ap-card p-5">
            <h2 className="text-lg font-bold text-navy mb-4">
              Subject Dictionary ({subjects.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {subjects.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-ground border border-border">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy text-sm">{s.name}</span>
                    <span className="ap-badge-neutral text-xs">{s.category}</span>
                  </div>
                  {s.aliases.length > 0 && (
                    <p className="text-xs text-muted mt-1">Aliases: {s.aliases.join(", ")}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: BULK IMPORT */}
      {activeTab === "import" && (
        <form onSubmit={runBulkImport} className="ap-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-navy">Bulk Structured Dataset Import</h2>
              <p className="text-sm text-muted">
                Import or update institution-specific course requirements from validated JSON. Every
                record is stored with a traceable source and audit entry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setImportJson(SAMPLE_BULK_IMPORT)}
              className="ap-btn-outline text-xs shrink-0"
            >
              Reset Example
            </button>
          </div>

          <textarea
            rows={16}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            className="w-full rounded-xl border border-border-strong p-4 font-mono text-xs bg-ground focus:outline-none focus:border-navy"
          />

          <button type="submit" disabled={importing} className="ap-btn-primary">
            <Upload className="w-4 h-4" />
            {importing ? "Importing records..." : "Validate & Import Records"}
          </button>
        </form>
      )}

      {/* MODAL: EDIT PROGRAMME */}
      {editingProg && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto shadow-2xl border border-border">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-extrabold text-navy">
                  Edit Institution-Specific Requirements
                </h2>
                <p className="text-sm text-muted">
                  {editingProg.institution_name} · {editingProg.course_name} (ID #{editingProg.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProg(null)}
                className="p-2 rounded-lg hover:bg-ground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editingProg.source_raw_text && (
              <div className="mb-4 p-3 rounded-xl bg-ground border border-border text-xs text-muted">
                <div className="font-bold text-navy mb-1">
                  Original Source: {editingProg.source_filename}
                  {editingProg.source_page ? ` (Page ${editingProg.source_page})` : ""}
                </div>
                <pre className="whitespace-pre-wrap font-sans max-h-28 overflow-y-auto">
                  {editingProg.source_raw_text}
                </pre>
              </div>
            )}

            <form onSubmit={saveProgrammeEdits} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">
                    Verification Status
                  </label>
                  <select
                    value={editingProg.verification_status}
                    onChange={(e) =>
                      setEditingProg({ ...editingProg, verification_status: e.target.value })
                    }
                    className="ap-input w-full"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Extracted">Extracted</option>
                    <option value="Pending Review">Pending Review</option>
                    <option value="Needs Correction">Needs Correction</option>
                    <option value="Outdated">Outdated</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Academic Session</label>
                  <input
                    type="text"
                    value={editingProg.academic_session}
                    onChange={(e) =>
                      setEditingProg({ ...editingProg, academic_session: e.target.value })
                    }
                    className="ap-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">
                    Published UTME Cut-off (Info Only, optional)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={400}
                    value={editingProg.cutoff_mark ?? ""}
                    onChange={(e) =>
                      setEditingProg({
                        ...editingProg,
                        cutoff_mark: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Not supplied"
                    className="ap-input w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">Min Credits</label>
                    <input
                      type="number"
                      min={1}
                      max={9}
                      value={editingProg.olevel_min_credits ?? ""}
                      onChange={(e) =>
                        setEditingProg({
                          ...editingProg,
                          olevel_min_credits: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="ap-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-navy mb-1">Max Sittings</label>
                    <input
                      type="number"
                      min={1}
                      max={2}
                      value={editingProg.olevel_max_sittings ?? ""}
                      onChange={(e) =>
                        setEditingProg({
                          ...editingProg,
                          olevel_max_sittings: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      placeholder="1 or 2"
                      className="ap-input w-full"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-navy mb-1">
                  UTME / JAMB Subject Combination
                </label>
                <textarea
                  rows={2}
                  value={editingProg.utme_subjects_text}
                  onChange={(e) =>
                    setEditingProg({ ...editingProg, utme_subjects_text: e.target.value })
                  }
                  className="ap-input w-full py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy mb-1">
                  O&apos;Level Requirements (Institution-Specific)
                </label>
                <textarea
                  rows={3}
                  value={editingProg.olevel_summary_text}
                  onChange={(e) =>
                    setEditingProg({ ...editingProg, olevel_summary_text: e.target.value })
                  }
                  className="ap-input w-full py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy mb-1">Direct Entry</label>
                <textarea
                  rows={2}
                  value={editingProg.direct_entry_text}
                  onChange={(e) =>
                    setEditingProg({ ...editingProg, direct_entry_text: e.target.value })
                  }
                  className="ap-input w-full py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy mb-1">
                  Special Consideration / Institution-Specific Waiver Remarks
                </label>
                <textarea
                  rows={2}
                  value={editingProg.special_considerations_text}
                  onChange={(e) =>
                    setEditingProg({ ...editingProg, special_considerations_text: e.target.value })
                  }
                  className="ap-input w-full py-2"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProg(null)}
                  className="ap-btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="ap-btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT INSTITUTION */}
      {editingInst && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-navy">
                {creatingInst ? "Add Institution" : "Edit Institution"}
              </h2>
              <button type="button" onClick={() => setEditingInst(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveInstitution} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Brochure Code</label>
                  <input
                    required
                    value={editingInst.code || ""}
                    onChange={(e) => setEditingInst({ ...editingInst, code: e.target.value })}
                    className="ap-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Status</label>
                  <select
                    value={editingInst.verification_status || "Verified"}
                    onChange={(e) =>
                      setEditingInst({ ...editingInst, verification_status: e.target.value })
                    }
                    className="ap-input w-full"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Extracted">Extracted</option>
                    <option value="Pending Review">Pending Review</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-navy mb-1">Official Name</label>
                <input
                  required
                  value={editingInst.name || ""}
                  onChange={(e) => setEditingInst({ ...editingInst, name: e.target.value })}
                  className="ap-input w-full"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Type</label>
                  <select
                    value={editingInst.institution_type || "University"}
                    onChange={(e) =>
                      setEditingInst({ ...editingInst, institution_type: e.target.value })
                    }
                    className="ap-input w-full"
                  >
                    <option value="University">University</option>
                    <option value="Polytechnic">Polytechnic</option>
                    <option value="Monotechnic">Monotechnic</option>
                    <option value="College of Education">College of Education</option>
                    <option value="Innovation Enterprise Institution">
                      Innovation Enterprise Institution
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Ownership</label>
                  <select
                    value={editingInst.ownership || "Federal"}
                    onChange={(e) => setEditingInst({ ...editingInst, ownership: e.target.value })}
                    className="ap-input w-full"
                  >
                    <option value="Federal">Federal</option>
                    <option value="State">State</option>
                    <option value="Private">Private</option>
                    <option value="Unverified">Unverified</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">State</label>
                  <input
                    required
                    value={editingInst.state || ""}
                    onChange={(e) => setEditingInst({ ...editingInst, state: e.target.value })}
                    className="ap-input w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-navy mb-1">Website</label>
                <input
                  value={editingInst.website || ""}
                  onChange={(e) => setEditingInst({ ...editingInst, website: e.target.value })}
                  placeholder="https://..."
                  className="ap-input w-full"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingInst(null)}
                  className="ap-btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="ap-btn-primary">
                  Save Institution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT COURSE */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-navy">
                {editingCourse.id ? "Edit Course" : "Add Course"}
              </h2>
              <button type="button" onClick={() => setEditingCourse(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveCourse} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-navy mb-1">Standard Course Name</label>
                <input
                  required
                  value={editingCourse.name}
                  onChange={(e) => setEditingCourse({ ...editingCourse, name: e.target.value })}
                  className="ap-input w-full"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Faculty</label>
                  <input
                    required
                    value={editingCourse.faculty_name}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, faculty_name: e.target.value })
                    }
                    className="ap-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy mb-1">Qualification</label>
                  <input
                    value={editingCourse.qualification}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, qualification: e.target.value })
                    }
                    className="ap-input w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-navy mb-1">
                  Aliases (comma-separated)
                </label>
                <input
                  value={editingCourse.aliasesText}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, aliasesText: e.target.value })
                  }
                  placeholder="e.g. Accountancy, Accounting Science"
                  className="ap-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-navy mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editingCourse.description}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, description: e.target.value })
                  }
                  className="ap-input w-full py-2"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="ap-btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="ap-btn-primary">
                  Save Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
