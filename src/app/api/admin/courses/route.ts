import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, slugify, type SqlParam } from "@/lib/db";
import { safeJsonParse } from "@/lib/queries";

const courseSchema = z.object({
  name: z.string().trim().min(2).max(160),
  faculty_name: z.string().trim().min(2).max(120),
  qualification: z.string().trim().max(80).optional().default("B.Sc."),
  description: z.string().trim().max(1000).optional().default(""),
  aliases: z.array(z.string().trim().min(1)).optional().default([]),
});

const updateCourseSchema = courseSchema.partial().extend({
  id: z.number().int().positive(),
});

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const db = await getDb();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, Number(sp.get("page") || "1"));
  const limit = 25;
  const offset = (page - 1) * limit;

  const where = q ? "WHERE LOWER(c.name) LIKE ? OR LOWER(c.aliases_json) LIKE ?" : "";
  const bind: SqlParam[] = q ? [`%${q}%`, `%${q}%`] : [];

  const [totalRow, rows] = await Promise.all([
    db.queryOne<{ c: number }>(`SELECT COUNT(*) as c FROM courses c ${where}`, bind),
    db.queryAll<Record<string, unknown> & { aliases_json: string }>(
      `SELECT c.id, c.name, c.slug, COALESCE(f.name, 'General') as faculty_name,
              c.qualification, c.description, c.aliases_json, c.updated_at,
              (SELECT COUNT(*) FROM institution_programmes ip WHERE ip.course_id = c.id) as institution_count
       FROM courses c
       LEFT JOIN faculties f ON f.id = c.faculty_id
       ${where}
       ORDER BY institution_count DESC, c.name ASC
       LIMIT ? OFFSET ?`,
      [...bind, limit, offset]
    ),
  ]);

  return NextResponse.json({
    items: rows.map((r) => ({ ...r, aliases: safeJsonParse<string[]>(r.aliases_json, []) })),
    total: Number(totalRow?.c ?? 0),
    page,
    limit,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = courseSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid course payload." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const d = parsed.data;
  const now = new Date().toISOString();

  let fac = await db.queryOne<{ id: number }>("SELECT id FROM faculties WHERE name = ?", [
    d.faculty_name,
  ]);
  if (!fac) {
    const finfo = await db.execute("INSERT INTO faculties (name, slug) VALUES (?, ?)", [
      d.faculty_name,
      slugify(d.faculty_name),
    ]);
    fac = { id: finfo.lastInsertRowid };
  }

  const baseSlug = slugify(d.name);
  let slug = baseSlug;
  let n = 2;
  while (await db.queryOne("SELECT id FROM courses WHERE slug = ?", [slug])) {
    slug = `${baseSlug}-${n++}`;
  }

  const info = await db.execute(
    `INSERT INTO courses (name, slug, faculty_id, qualification, description, aliases_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.name, slug, Number(fac.id), d.qualification, d.description, JSON.stringify(d.aliases), now, now]
  );

  const id = info.lastInsertRowid;
  if (db.mode === "turso") {
    try {
      await db.execute(
        "INSERT INTO courses_fts (rowid, name, aliases, faculty_name) VALUES (?, ?, ?, ?)",
        [id, d.name, d.aliases.join(" "), d.faculty_name]
      );
    } catch {
      // Ignore if FTS5 table is not present
    }
  }

  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, new_json, created_at)
     VALUES ('course', ?, 'create', ?, ?, ?, ?)`,
    [id, admin.email, `Created course ${d.name}`, JSON.stringify(d), now]
  );

  return NextResponse.json({ id, slug }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = updateCourseSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const { id, ...fields } = parsed.data;
  const prev = await db.queryOne<
    Record<string, unknown> & { faculty_id: number | null; faculty_name: string }
  >(
    `SELECT c.*, COALESCE(f.name, 'General') as faculty_name
     FROM courses c LEFT JOIN faculties f ON f.id = c.faculty_id
     WHERE c.id = ?`,
    [id]
  );

  if (!prev) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  let facultyId = prev.faculty_id != null ? Number(prev.faculty_id) : null;
  let facultyName = prev.faculty_name;
  if (fields.faculty_name && fields.faculty_name !== prev.faculty_name) {
    facultyName = fields.faculty_name;
    let fac = await db.queryOne<{ id: number }>("SELECT id FROM faculties WHERE name = ?", [
      facultyName,
    ]);
    if (!fac) {
      const finfo = await db.execute("INSERT INTO faculties (name, slug) VALUES (?, ?)", [
        facultyName,
        slugify(facultyName),
      ]);
      fac = { id: finfo.lastInsertRowid };
    }
    facultyId = Number(fac.id);
  }

  const name = fields.name ?? String(prev.name);
  const qualification = fields.qualification ?? String(prev.qualification);
  const description = fields.description ?? String(prev.description);
  const aliases = fields.aliases ?? safeJsonParse<string[]>(String(prev.aliases_json), []);
  const now = new Date().toISOString();

  await db.execute(
    `UPDATE courses
     SET name = ?, faculty_id = ?, qualification = ?, description = ?, aliases_json = ?, updated_at = ?
     WHERE id = ?`,
    [name, facultyId, qualification, description, JSON.stringify(aliases), now, id]
  );

  if (db.mode === "turso") {
    try {
      await db.execute("DELETE FROM courses_fts WHERE rowid = ?", [id]);
      await db.execute(
        "INSERT INTO courses_fts (rowid, name, aliases, faculty_name) VALUES (?, ?, ?, ?)",
        [id, name, aliases.join(" "), facultyName]
      );
    } catch {
      // Ignore if FTS5 table is not present
    }
  }

  await db.execute(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, previous_json, new_json, created_at)
     VALUES ('course', ?, 'update', ?, ?, ?, ?, ?)`,
    [
      id,
      admin.email,
      `Updated course ${name}`,
      JSON.stringify(prev),
      JSON.stringify({ name, facultyName, qualification, description, aliases }),
      now,
    ]
  );

  return NextResponse.json({ ok: true });
}
