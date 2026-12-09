import { createClient, type Client, type InValue } from "@libsql/client/web";
import initSqlJs, { type Database as SqlJsDatabase, type BindParams } from "sql.js";
import fs from "fs";
import path from "path";

export type SqlParam = string | number | null | Uint8Array;

export interface ExecuteResult {
  lastInsertRowid: number;
  rowsAffected: number;
}

export interface DbAdapter {
  readonly mode: "turso" | "wasm";
  readonly isPersistent: boolean;
  queryAll<T = Record<string, unknown>>(sql: string, args?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, args?: SqlParam[]): Promise<T | undefined>;
  execute(sql: string, args?: SqlParam[]): Promise<ExecuteResult>;
  batch(statements: Array<{ sql: string; args?: SqlParam[] }>): Promise<void>;
}

let adapterPromise: Promise<DbAdapter> | null = null;

export function getDbPath(): string {
  const configured = process.env.DATABASE_PATH;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data", "admitpath.db");
}

function createTursoAdapter(): DbAdapter {
  const url = process.env.TURSO_DATABASE_URL!;
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
  const client: Client = createClient({ url, authToken });

  const toArgs = (args?: SqlParam[]): InValue[] =>
    (args ?? []).map((v) => (v === undefined ? null : v));

  const adapter: DbAdapter = {
    mode: "turso",
    isPersistent: true,

    async queryAll<T = Record<string, unknown>>(sql: string, args?: SqlParam[]): Promise<T[]> {
      const rs = await client.execute({ sql, args: toArgs(args) });
      return rs.rows.map((row) => {
        const obj: Record<string, unknown> = {};
        for (let i = 0; i < rs.columns.length; i++) {
          const col = rs.columns[i];
          const val = row[i];
          obj[col] = typeof val === "bigint" ? Number(val) : val;
        }
        return obj as T;
      });
    },

    async queryOne<T = Record<string, unknown>>(
      sql: string,
      args?: SqlParam[]
    ): Promise<T | undefined> {
      const rows = await adapter.queryAll<T>(sql, args);
      return rows[0];
    },

    async execute(sql: string, args?: SqlParam[]): Promise<ExecuteResult> {
      const rs = await client.execute({ sql, args: toArgs(args) });
      return {
        lastInsertRowid: rs.lastInsertRowid ? Number(rs.lastInsertRowid) : 0,
        rowsAffected: rs.rowsAffected ?? 0,
      };
    },

    async batch(statements: Array<{ sql: string; args?: SqlParam[] }>): Promise<void> {
      if (statements.length === 0) return;
      await client.batch(
        statements.map((s) => ({ sql: s.sql, args: toArgs(s.args) })),
        "write"
      );
    },
  };
  return adapter;
}

function findWasmBinary(): Uint8Array | undefined {
  const candidates = [
    path.resolve(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm"),
    path.resolve(process.cwd(), "data", "sql-wasm.wasm"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return new Uint8Array(fs.readFileSync(p));
    }
  }
  return undefined;
}

async function createWasmAdapter(): Promise<DbAdapter> {
  const wasmBinary = findWasmBinary();
  const SQL = await initSqlJs(
    wasmBinary
      ? { wasmBinary: wasmBinary.buffer as ArrayBuffer }
      : {
          locateFile: (file: string) =>
            path.resolve(process.cwd(), "node_modules", "sql.js", "dist", file),
        }
  );

  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `Database file not found at ${dbPath}. Set TURSO_DATABASE_URL (recommended for production) or run npm run db:seed locally.`
    );
  }

  const fileBuffer = fs.readFileSync(dbPath);
  const db: SqlJsDatabase = new SQL.Database(new Uint8Array(fileBuffer));
  db.run("PRAGMA foreign_keys = ON;");

  const isServerless = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
  let canPersistToDisk = !isServerless;

  const persistIfWritable = () => {
    if (!canPersistToDisk) return;
    try {
      const exported = db.export();
      fs.writeFileSync(dbPath, Buffer.from(exported));
    } catch {
      // Read-only filesystem (e.g. serverless /var/task): keep mutations in memory gracefully
      canPersistToDisk = false;
    }
  };

  const toBind = (args?: SqlParam[]): BindParams | undefined =>
    args && args.length > 0 ? (args as BindParams) : undefined;

  const adapter: DbAdapter = {
    mode: "wasm",
    get isPersistent() {
      return canPersistToDisk;
    },

    async queryAll<T = Record<string, unknown>>(sql: string, args?: SqlParam[]): Promise<T[]> {
      const stmt = db.prepare(sql);
      try {
        const bind = toBind(args);
        if (bind) stmt.bind(bind);
        const rows: T[] = [];
        while (stmt.step()) {
          rows.push(stmt.getAsObject() as T);
        }
        return rows;
      } finally {
        stmt.free();
      }
    },

    async queryOne<T = Record<string, unknown>>(
      sql: string,
      args?: SqlParam[]
    ): Promise<T | undefined> {
      const rows = await adapter.queryAll<T>(sql, args);
      return rows[0];
    },

    async execute(sql: string, args?: SqlParam[]): Promise<ExecuteResult> {
      const bind = toBind(args);
      db.run(sql, bind);
      const idRes = db.exec("SELECT last_insert_rowid() as id, changes() as ch");
      const row = idRes[0]?.values?.[0];
      const lastInsertRowid = row ? Number(row[0]) : 0;
      const rowsAffected = row ? Number(row[1]) : 0;
      persistIfWritable();
      return { lastInsertRowid, rowsAffected };
    },

    async batch(statements: Array<{ sql: string; args?: SqlParam[] }>): Promise<void> {
      if (statements.length === 0) return;
      db.run("BEGIN TRANSACTION");
      try {
        for (const s of statements) {
          db.run(s.sql, toBind(s.args));
        }
        db.run("COMMIT");
        persistIfWritable();
      } catch (err) {
        try {
          db.run("ROLLBACK");
        } catch {
          // Ignore rollback error
        }
        throw err;
      }
    },
  };
  return adapter;
}

export async function getDb(): Promise<DbAdapter> {
  if (!adapterPromise) {
    adapterPromise = (async () => {
      if (process.env.TURSO_DATABASE_URL) {
        return createTursoAdapter();
      }
      return createWasmAdapter();
    })();
  }
  return adapterPromise;
}

/**
 * Sanitize user input for safe FTS5 MATCH prefix queries (used in Turso mode).
 */
export function buildFtsQuery(input: string): string {
  const tokens = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 6);

  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" AND ");
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}
