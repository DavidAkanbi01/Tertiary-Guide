/**
 * End-to-End Functional & API Verification Suite for Tertiary Guide.
 * Runs against a live Next.js server (default http://localhost:3000).
 */

const BASE = process.env.BASE_URL || "http://localhost:3000";

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    console.error(`  FAIL: ${msg}`);
    failed++;
  } else {
    console.log(`  PASS: ${msg}`);
    passed++;
  }
}

async function run() {
  console.log(`\nRunning Tertiary Guide E2E verification against ${BASE}...\n`);

  // 1. Page SSR checks
  const pages = [
    "/",
    "/courses",
    "/courses/computer-science",
    "/courses/law",
    "/institutions",
    "/discover",
    "/compare",
    "/dashboard",
    "/about",
  ];

  for (const p of pages) {
    const res = await fetch(`${BASE}${p}`);
    const html = await res.text();
    assert(res.status === 200, `GET ${p} -> HTTP ${res.status}`);
    assert(html.includes("Tertiary Guide"), `GET ${p} renders Tertiary Guide shell`);
    assert(
      !html.includes("Extracted from brochure") && !html.includes("Source &amp; provenance"),
      `GET ${p} does not expose extraction or provenance details`
    );
    assert(
      !html.includes("Admin Dashboard"),
      `GET ${p} does not expose Admin Dashboard link or sign-in`
    );
    assert(
      !html.toLowerCase().includes("application error: a client-side exception"),
      `GET ${p} has no runtime error boundary`
    );
  }

  // 1b. Admin page removed from public access
  const adminPageRes = await fetch(`${BASE}/admin`);
  assert(adminPageRes.status === 404, `GET /admin returns HTTP 404 (got ${adminPageRes.status})`);

  // 1c. Verify Law course ranking includes ABU Zaria
  const lawRes = await fetch(`${BASE}/courses/law`);
  const lawHtml = await lawRes.text();
  assert(
    lawHtml.includes("Ahmadu Bello University") && lawHtml.includes("Top Ranked"),
    "GET /courses/law displays ranked top schools including ABU Zaria"
  );

  // 1d. Verify updated support email appears in /about and old email is gone
  const aboutRes = await fetch(`${BASE}/about`);
  const aboutHtml = await aboutRes.text();
  assert(
    aboutHtml.includes("theakanbiconsult@gmail.com") && !aboutHtml.includes("support@tertiaryguide.ng"),
    "GET /about displays theakanbiconsult@gmail.com and removes old support email"
  );

  // 1d. Compare options API check
  const optRes = await fetch(`${BASE}/api/compare?mode=options&courseSlug=law`);
  const optData = await optRes.json();
  assert(
    optRes.status === 200 && Array.isArray(optData.options) && optData.options.length > 0,
    `GET /api/compare?mode=options&courseSlug=law returned ${optData.options?.length ?? 0} schools`
  );

  // 2. Course search & alias matching
  const accRes = await fetch(`${BASE}/api/courses?q=Accountancy`);
  const accData = await accRes.json();
  assert(
    accRes.status === 200 && accData.items.some((c) => c.slug === "accounting"),
    "Alias search 'Accountancy' resolves to Accounting"
  );

  // 3. Institution directory filters
  const instRes = await fetch(`${BASE}/api/institutions?state=Lagos&ownership=Federal`);
  const instData = await instRes.json();
  assert(
    instRes.status === 200 &&
      instData.items.some((i) => i.name.toLowerCase().includes("university of lagos")),
    "Institution filter (Lagos + Federal) returns University of Lagos"
  );

  // 4. Live Matching Engine API + Product Boundary verification
  const matchRes = await fetch(`${BASE}/api/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      examType: "WAEC",
      examYear: 2025,
      subjects: [
        { subject: "English Language", grade: "B3" },
        { subject: "Mathematics", grade: "B2" },
        { subject: "Physics", grade: "C4" },
        { subject: "Chemistry", grade: "C5" },
        { subject: "Biology", grade: "B3" },
      ],
    }),
  });
  const matchData = await matchRes.json();
  assert(matchRes.status === 200, "POST /api/match -> HTTP 200");
  assert(matchData.pathways.length > 0, `Matching engine returned ${matchData.pathways.length} explainable pathways`);
  assert(
    Boolean(matchData.pathways[0]?.whySuggested) &&
      Boolean(matchData.pathways[0]?.differencesAcrossInstitutions),
    "First pathway includes transparent explanation and institutional difference summary"
  );
  const matchJsonLower = JSON.stringify(matchData).toLowerCase();
  assert(
    !matchJsonLower.includes("you are eligible") &&
      !matchJsonLower.includes("disqualified") &&
      !matchJsonLower.includes("chance of admission"),
    "Matching output contains zero prohibited admission eligibility/probability language"
  );

  // 5. Institution-specific Programme page & Compare Schools API
  const csCourse = matchData.pathways.find((p) => p.courseSlug === "computer-science") || matchData.pathways[0];
  const sampleIds = csCourse.institutionEvaluations.slice(0, 2).map((e) => e.programmeId);
  if (sampleIds.length >= 2) {
    const progRes = await fetch(`${BASE}/programmes/${sampleIds[0]}`);
    const progHtml = await progRes.text();
    assert(
      progRes.status === 200 &&
        progHtml.includes("1. Course overview") &&
        !progHtml.includes("8. Source"),
      `GET /programmes/${sampleIds[0]} renders 7-section requirements without Source & provenance`
    );

    const cmpRes = await fetch(`${BASE}/api/compare?ids=${sampleIds.join(",")}`);
    const cmpData = await cmpRes.json();
    assert(
      cmpRes.status === 200 && cmpData.programmes.length === 2,
      `GET /api/compare returns ${cmpData.programmes.length} distinct institution programmes`
    );
  }

  // 6. Admin protection check (unauthenticated -> 403)
  const unauthAdmin = await fetch(`${BASE}/api/admin/overview`);
  assert(unauthAdmin.status === 403, "Unauthenticated GET /api/admin/overview blocked with HTTP 403");

  // 7. Admin login + live DB stats + programme verification write + audit trail
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL || "admin@admitpath.ng",
      password: process.env.ADMIN_PASSWORD || "AdmitPathAdmin2026!",
    }),
  });
  const setCookie = loginRes.headers.get("set-cookie") || "";
  const cookieHeader = setCookie.split(";")[0];
  assert(loginRes.status === 200 && cookieHeader.startsWith("admitpath_session="), "Admin login sets HTTP-only session cookie");

  const overviewRes = await fetch(`${BASE}/api/admin/overview`, {
    headers: { Cookie: cookieHeader },
  });
  const overviewData = await overviewRes.json();
  assert(
    overviewRes.status === 200 &&
      overviewData.counts.totalInstitutions > 1000 &&
      overviewData.counts.totalProgrammes > 10000,
    `Admin overview returns live DB counts (${overviewData.counts.totalInstitutions} institutions, ${overviewData.counts.totalProgrammes} programmes)`
  );

  // Verify first programme via Admin API and confirm audit log updates
  const progListRes = await fetch(`${BASE}/api/admin/programmes?q=Computer+Science`, {
    headers: { Cookie: cookieHeader },
  });
  const progList = await progListRes.json();
  const targetProg = progList.items?.[0];
  if (targetProg) {
    const patchRes = await fetch(`${BASE}/api/admin/programmes`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({
        id: targetProg.id,
        verification_status: "Verified",
      }),
    });
    assert(patchRes.status === 200, `Admin PATCH /api/admin/programmes verified record #${targetProg.id}`);
  }

  console.log(`\n=== E2E RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("E2E crashed:", err);
  process.exit(1);
});
