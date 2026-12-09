import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, slugify } from "@/lib/db";
import { getAllSubjects } from "@/lib/queries";

const subjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  return NextResponse.json({ items: getAllSubjects() });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = subjectSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid subject." }, { status: 400 });
  }

  const db = getDb();
  const d = parsed.data;
  try {
    const info = db
      .prepare("INSERT INTO subjects (name, slug, category, aliases_json) VALUES (?, ?, ?, ?)")
      .run(d.name, slugify(d.name), d.category, JSON.stringify(d.aliases));

    db.prepare(
      `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, new_json, created_at)
       VALUES ('subject', ?, 'create', ?, ?, ?, ?)`
    ).run(Number(info.lastInsertRowid), admin.email, `Added subject ${d.name}`, JSON.stringify(d), new Date().toISOString());

    return NextResponse.json({ id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A subject with that name already exists." }, { status: 409 });
  }
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const parsed = subjectSchema.extend({ id: z.number().int().positive() }).safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid subject update." }, { status: 400 });
  }

  const db = getDb();
  const d = parsed.data;
  db.prepare("UPDATE subjects SET name = ?, category = ?, aliases_json = ? WHERE id = ?").run(
    d.name,
    d.category,
    JSON.stringify(d.aliases),
    d.id
  );
  db.prepare(
    `INSERT INTO audit_logs (entity_type, entity_id, action, changed_by, summary, new_json, created_at)
     VALUES ('subject', ?, 'update', ?, ?, ?, ?)`
  ).run(d.id, admin.email, `Updated subject ${d.name}`, JSON.stringify(d), new Date().toISOString());

  return NextResponse.json({ ok: true });
}
