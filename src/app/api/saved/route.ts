import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const savedSchema = z.object({
  itemType: z.enum(["course", "institution", "programme"]),
  itemId: z.number().int().positive(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ items: [] });

  const db = getDb();
  const items = db
    .prepare("SELECT item_type, item_id, created_at FROM saved_items WHERE user_id = ? ORDER BY created_at DESC")
    .all(user.id);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to sync saved items across devices." }, { status: 401 });
  }
  const parsed = savedSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid saved item payload." }, { status: 400 });
  }
  const db = getDb();
  db.prepare(
    "INSERT OR IGNORE INTO saved_items (user_id, item_type, item_id, created_at) VALUES (?, ?, ?, ?)"
  ).run(user.id, parsed.data.itemType, parsed.data.itemId, new Date().toISOString());

  return NextResponse.json({ saved: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = savedSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const db = getDb();
  db.prepare(
    "DELETE FROM saved_items WHERE user_id = ? AND item_type = ? AND item_id = ?"
  ).run(user.id, parsed.data.itemType, parsed.data.itemId);

  return NextResponse.json({ removed: true });
}
