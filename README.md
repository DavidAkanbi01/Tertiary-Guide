# Tertiary Guide — Nigerian Course & Subject Combination Discovery Platform

> *"Discover what you can study. Understand the subjects you need. Explore where you can study."*

Tertiary Guide is a data-driven Nigerian academic pathway and subject combination discovery platform covering Nigerian Universities, Polytechnics, Monotechnics, Colleges of Education, and Innovation Enterprise Institutions.

**Product Boundary:** Tertiary Guide is strictly a course discovery, subject combination guidance, and institutional requirement comparison tool. It is **not** an admission eligibility checker, admission probability calculator, or admission guarantee system.

---

## Architecture Overview

1. **Offline Data Extraction Pipeline (`scripts/extract/`)**
   - Treated as an independent offline process (`python scripts/extract/extract_brochures.py`).
   - Parses all 15 official JAMB PDF brochures (1,506 pages) using vector-rule grid detection and font-weight analysis (`PyMuPDF`), extracting institutional directories, courses, UTME subject combinations, O'Level requirements, Direct Entry conditions, and **institution-specific Special Consideration / Waiver remarks**.
   - Audits non-PDF files (`Ultimate School Brochure.docx` and `Ultimate School Brochure.xlsx`) honestly and writes `data/extracted/extraction_report.json` and `data/extracted/extraction_report.md`.
2. **Relational Database (`data/admitpath.db`, `db/migrations/001_init.sql`)**
   - SQLite (WAL mode + foreign keys + FTS5 full-text indexes for instant search and alias matching).
   - Preserves **institution-specific requirements** at the `institution_programmes` level, with normalized `olevel_requirements` and `utme_requirements` clauses, `sources` provenance, `subjects` and `courses` aliases, `audit_logs`, and optional user accounts/shortlists.
3. **Course Matching Engine (`src/lib/matching.ts`)**
   - Decoupled from UI components and verified with automated Vitest unit tests (`src/lib/__tests__/matching.test.ts`).
   - Evaluates each institution-programme independently, normalizes subject aliases while keeping distinct subjects strictly separate (`Mathematics` ≠ `Further Mathematics`, `English Language` ≠ `Literature in English`), and returns plain-English explanations for every pathway.
4. **Full-Stack Web Application (`src/app/`)**
   - Built with **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS v4**, and **`@libsql/client/web` (Turso HTTP/WebSocket)** with a pure-WebAssembly **`sql.js`** fallback — zero native C++ addons or `GLIBC` dependencies, compatible with Netlify serverless functions out of the box.
   - Styled directly from the **AdmitPath UI Blueprint** (`Plus Jakarta Sans`, Navy `#102A43`, Burgundy `#6D1F3A`, Warm Ground `#F7F5F2`).
   - Includes a protected **Admin Dashboard (`/admin`)** for verifying records, editing institution-specific requirements, managing institutions/courses/subjects, marking outdated records, and bulk-importing structured JSON datasets with full audit logging.

---

## Local Setup & Running Instructions

### Prerequisites
- **Node.js** `>= 20` (tested on `v22.11.0`) and **npm**
- **Python** `>= 3.11` with `pymupdf` (`pip install pymupdf`) — only needed if re-running the offline extraction pipeline.

### 1. Environment Variables
Copy `.env.example` to `.env.local` and adjust values as needed:

```bash
cp .env.example .env.local
```

| Variable | Description | Default |
| :--- | :--- | :--- |
| `TURSO_DATABASE_URL` | Turso libSQL URL (`libsql://...`) for persistent serverless production writes | Optional (falls back to bundled `data/admitpath.db` via `sql.js`) |
| `TURSO_AUTH_TOKEN` | Turso authentication token | Optional |
| `DATABASE_PATH` | Local SQLite database file path (when `TURSO_DATABASE_URL` is unset) | `./data/admitpath.db` |
| `ADMIN_EMAIL` | Initial admin email seeded by `seed_db.py` | `admin@admitpath.ng` |
| `ADMIN_PASSWORD` | Initial admin password seeded by `seed_db.py` | `AdmitPathAdmin2026!` |
| `SESSION_SECRET` | HMAC secret for signing session tokens | Dev fallback (set a strong secret in production) |

### Deploying to Netlify + Turso (Persistent Writes)
1. Connect the repository to Netlify (build settings are pre-configured in `netlify.toml`).
2. Even before configuring Turso, the site runs immediately on Netlify using the bundled `data/admitpath.db` snapshot via pure-WebAssembly `sql.js` (zero native binaries).
3. To enable durable Admin Dashboard writes & user accounts in production:
   - Create a Turso database (`turso db create admitpath`) and generate a token (`turso db tokens create admitpath`).
   - Run `TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." npm run db:push-turso` to migrate & seed all records into Turso.
   - Add `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `SESSION_SECRET` in Netlify Environment Variables (Functions & Builds scope) and trigger a redeploy.

### 2. Install Dependencies
```bash
npm install
```

### 3. Extract & Seed the Database (Offline Process)
The repository includes the pre-extracted scripts and SQL migration. To re-run extraction and rebuild the SQLite database from `School Brochures/`:

```bash
npm run extract   # Parses all 17 files in School Brochures/ -> data/extracted/
npm run db:seed   # Runs db/migrations/001_init.sql and seeds data/admitpath.db
```

### 4. Run Tests
```bash
npm test
```

### 5. Start the Application
```bash
npm run dev       # Development server on http://localhost:3000
npm run build && npm start  # Production build & server
```

---

## Key Application Routes

- `/` — Homepage (Course search, Path A & Path B entry cards, Popular courses, Browse by institution type)
- `/courses` — Explore Courses (partial + alias search, faculty & institution type filters)
- `/courses/[slug]` — Institutions offering a course, with ownership/state/type filters and Compare checkboxes
- `/programmes/[id]` — 8-section institution-specific requirements page with full brochure source provenance
- `/institutions` & `/institutions/[slug]` — Institution directory and per-school programme catalogue
- `/discover` — Journey B: O'Level result entry with real-time validation & explainable Course Matching Engine
- `/compare` — Side-by-side institutional requirement comparison highlighting every `Differs` row
- `/dashboard` — Guest-first saved shortlist, recent search, result profile, and optional account sync
- `/about` — Methodology, live extraction report, and non-eligibility disclaimer
- `/admin` — Protected Admin Dashboard (Verification queue, CRUD for institutions/courses/programmes/subjects, audit trail, bulk JSON import)
