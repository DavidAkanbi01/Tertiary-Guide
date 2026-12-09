/**
 * Push AdmitPath schema (`db/migrations/001_init.sql`) and all existing records
 * from `data/admitpath.db` into a remote Turso / libSQL database over HTTPS
 * (`@libsql/client/web` — zero native C++ binaries required).
 *
 * Usage:
 *   TURSO_DATABASE_URL="libsql://your-db.turso.io" \
 *   TURSO_AUTH_TOKEN="your-token" \
 *   npm run db:push-turso
 */

import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import { createClient } from "@libsql/client/web";

const ROOT = process.cwd();
const DB_FILE = path.resolve(ROOT, process.env.DATABASE_PATH || "data/admitpath.db");
const MIGRATION_FILE = path.resolve(ROOT, "db/migrations/001_init.sql");

const TABLES_IN_ORDER = [
  "institutions",
  "faculties",
  "subjects",
  "courses",
  "sources",
  "institution_programmes",
  "utme_requirements",
  "olevel_requirements",
  "users",
  "audit_logs",
];

function splitSqlStatements(sqlText) {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--") && !s.toUpperCase().startsWith("PRAGMA "));
}

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    console.error("ERROR: TURSO_DATABASE_URL environment variable is required.");
    console.error("Example: TURSO_DATABASE_URL=libsql://admitpath-org.turso.io TURSO_AUTH_TOKEN=... npm run db:push-turso");
    process.exit(1);
  }
  if (!fs.existsSync(DB_FILE)) {
    console.error(`ERROR: Local source SQLite database not found at ${DB_FILE}`);
    process.exit(1);
  }

  console.log(`Connecting to Turso at ${url}...`);
  const remote = createClient({ url, authToken });

  console.log("1/3 Running schema migration (db/migrations/001_init.sql)...");
  const migrationSql = fs.readFileSync(MIGRATION_FILE, "utf-8");
  const ddlStatements = splitSqlStatements(migrationSql);
  for (const stmt of ddlStatements) {
    await remote.execute(stmt);
  }

  console.log(`2/3 Opening local snapshot ${DB_FILE} via sql.js (WASM)...`);
  const wasmPath = path.resolve(ROOT, "node_modules/sql.js/dist/sql-wasm.wasm");
  const SQL = await initSqlJs({
    wasmBinary: new Uint8Array(fs.readFileSync(wasmPath)).buffer,
  });
  const localDb = new SQL.Database(new Uint8Array(fs.readFileSync(DB_FILE)));

  // Clear existing tables in reverse dependency order for clean idempotent push
  console.log("    Preparing clean target tables...");
  await remote.execute("PRAGMA foreign_keys = OFF;");
  for (const table of [...TABLES_IN_ORDER].reverse()) {
    await remote.execute(`DELETE FROM ${table}`);
  }
  await remote.execute("DELETE FROM courses_fts");
  await remote.execute("DELETE FROM institutions_fts");

  const CHUNK_SIZE = 200;
  for (const table of TABLES_IN_ORDER) {
    const res = localDb.exec(`SELECT * FROM ${table}`);
    if (!res.length || !res[0].values.length) {
      console.log(`    ${table}: 0 rows`);
      continue;
    }
    const cols = res[0].columns;
    const rows = res[0].values;
    const placeholders = cols.map(() => "?").join(", ");
    const insertSql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;

    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const slice = rows.slice(i, i + CHUNK_SIZE);
      await remote.batch(
        slice.map((vals) => ({
          sql: insertSql,
          args: vals.map((v) => (v === undefined ? null : v)),
        })),
        "write"
      );
    }
    console.log(`    ${table}: pushed ${rows.length.toLocaleString()} rows`);
  }

  console.log("3/3 Rebuilding FTS5 search indexes on Turso...");
  await remote.execute(
    "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) SELECT id, name, code, state, institution_type FROM institutions"
  );
  await remote.execute(
    "INSERT INTO courses_fts (rowid, name, aliases, faculty_name) SELECT c.id, c.name, c.aliases_json, COALESCE(f.name, 'General') FROM courses c LEFT JOIN faculties f ON f.id = c.faculty_id"
  );
  await remote.execute("PRAGMA foreign_keys = ON;");

  localDb.close();
  console.log("Done! Turso database is migrated, seeded, and indexed.");
}

main().catch((err) => {
  console.error("Turso push failed:", err);
  process.exit(1);
});
