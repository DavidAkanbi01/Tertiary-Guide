import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { safeJsonParse } from "@/lib/queries";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, savedItems: [], profile: null });
  }

  const db = getDb();
  const savedItems = db
    .prepare("SELECT item_type, item_id, created_at FROM saved_items WHERE user_id = ? ORDER BY created_at DESC")
    .all(user.id) as Array<{ item_type: string; item_id: number; created_at: string }>;

  const profRow = db
    .prepare("SELECT exam_type, exam_year, subjects_json, updated_at FROM student_profiles WHERE user_id = ?")
    .get(user.id) as
    | { exam_type: string; exam_year: number | null; subjects_json: string; updated_at: string }
    | undefined;

  return NextResponse.json({
    user,
    savedItems,
    profile: profRow
      ? {
          examType: profRow.exam_type,
          examYear: profRow.exam_year,
          subjects: safeJsonParse(profRow.subjects_json, []),
          updatedAt: profRow.updated_at,
        }
      : null,
  });
}
