import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, slugify, type SqlParam } from "@/lib/db";

const createInstSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(3).max(200),
  institution_type: z.string().trim().min(2).max(80),
  ownership: z.enum(["Federal", "State", "Private", "Unverified"]),
  state: z.string().trim().min(2).max(80),
  location: z.string().trim().max(240).optional().default(""),
  website: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(600).optional().default(""),
  verification_status: z
    .enum(["Extracted", "Pending Review", "Verified", "Needs Correction", "Outdated"])
    .optional()
    .default("Verified"),
});

const updateInstSchema = createInstSchema.partial().extend({
  id: z.number().int().positive(),
});

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const db = await getDb();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const status = sp.get("status") || "all";
  const page = Math.max(1, Number(sp.get("page") || "1"));
  const limit = 25;
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const bind: SqlParam[] = [];
  if (q) {
    where.push("(LOWER(name) LIKE ? OR LOWER(code) LIKE ? OR LOWER(state) LIKE ?)");
    bind.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (status !== "all") {
    where.push("verification_status = ?");
    bind.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [totalRow, items] = await Promise.all([
    db.queryOne<{ c: number }>(`SELECT COUNT(*) as c FROM institutions ${whereSql}`, bind),
    db.queryAll(
      `SELECT i.*,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.institution_id = i.id) as programme_count
       FROM institutions i
       ${whereSql}
       ORDER BY i.updated_at DESC, i.name ASC
       LIMIT ? OFFSET ?`,
      [...bind, limit, offset]
    ),
  ]);

  return NextResponse.json({ items, total: Number(totalRow?.c ?? 0), page, limit });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = createInstSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid institution data." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const now = new Date().toISOString();
  const d = parsed.data;
  const baseSlug = slugify(d.name);
  let slug = baseSlug;
  let n = 2;
  while (await db.queryOne("SELECT id FROM institutions WHERE slug = ?", [slug])) {
    slug = `${baseSlug}-${n++}`;
  }

  const info = await db.execute(
    `INSERT INTO institutions
      (code, name, slug, institution_type, ownership, state, location, website, description, verification_status, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    [
      d.code.toUpperCase(),
      d.name,
      slug,
      d.institution_type,
      d.ownership,
      d.state,
      d.location || d.state,
      d.website,
      d.description,
      d.verification_status,
      now,
      now,
    ]
  );

  const id = info.lastInsertRowid;
  if (db.mode === "turso") {
    try {
      await db.execute(
        "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) VALUES (?, ?, ?, ?, ?)",
        [id, d.name, d.code.toUpperCase(), d.state, d.institution_type]
      );
    } catch {
      // Ignore if FTS5 table is not present
    }
  }

  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, new_json, created_at)
     VALUES ('institution', ?, 'create', ?, ?, ?, ?)`,
    [id, admin.email, `Created institution ${d.name} (${d.code.toUpperCase()})`, JSON.stringify(d), now]
  );

  return NextResponse.json({ id, slug }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = updateInstSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const { id, ...fields } = parsed.data;
  const prev = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM institutions WHERE id = ?",
    [id]
  );
  if (!prev) return NextResponse.json({ error: "Institution not found." }, { status: 404 });

  const now = new Date().toISOString();
  const updated = {
    code: (fields.code ?? String(prev.code)).toUpperCase(),
    name: fields.name ?? String(prev.name),
    institution_type: fields.institution_type ?? String(prev.institution_type),
    ownership: fields.ownership ?? String(prev.ownership),
    state: fields.state ?? String(prev.state),
    location: fields.location ?? String(prev.location),
    website: fields.website ?? String(prev.website),
    description: fields.description ?? String(prev.description),
    verification_status: fields.verification_status ?? String(prev.verification_status),
  };

  await db.execute(
    `UPDATE institutions
     SET code = ?, name = ?, institution_type = ?, ownership = ?, state = ?,
         location = ?, website = ?, description = ?, verification_status = ?, updated_at = ?
     WHERE id = ?`,
    [
      updated.code,
      updated.name,
      updated.institution_type,
      updated.ownership,
      updated.state,
      updated.location,
      updated.website,
      updated.description,
      updated.verification_status,
      now,
      id,
    ]
  );

  if (db.mode === "turso") {
    try {
      await db.execute("DELETE FROM institutions_fts WHERE rowid = ?", [id]);
      await db.execute(
        "INSERT INTO institutions_fts (rowid, name, code, state, institution_type) VALUES (?, ?, ?, ?, ?)",
        [id, updated.name, updated.code, updated.state, updated.institution_type]
      );
    } catch {
      // Ignore if FTS5 table is not present
    }
  }

  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, previous_json, new_json, created_at)
     VALUES ('institution', ?, 'update', ?, ?, ?, ?, ?)`,
    [
      id,
      admin.email,
      `Updated institution ${updated.name}`,
      JSON.stringify(prev),
      JSON.stringify(updated),
      now,
    ]
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Valid institution id required." }, { status: 400 });

  const db = await getDb();
  const prev = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM institutions WHERE id = ?",
    [id]
  );
  if (!prev) return NextResponse.json({ error: "Institution not found." }, { status: 404 });

  await db.execute("DELETE FROM institutions WHERE id = ?", [id]);
  if (db.mode === "turso") {
    try {
      await db.execute("DELETE FROM institutions_fts WHERE rowid = ?", [id]);
    } catch {
      // Ignore if FTS5 table is not present
    }
  }
  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, previous_json, created_at)
     VALUES ('institution', ?, 'delete', ?, ?, ?, ?)`,
    [id, admin.email, `Deleted institution ${String(prev.name)}`, JSON.stringify(prev), new Date().toISOString()]
  );

  return NextResponse.json({ deleted: true });
}
