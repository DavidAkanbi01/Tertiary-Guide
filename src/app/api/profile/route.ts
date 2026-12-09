import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

const profileSchema = z.object({
  examType: z.string().min(1).max(30),
  examYear: z.number().int().min(1980).max(2035).optional().nullable(),
  subjects: z.array(
    z.object({
      subject: z.string().min(1),
      grade: z.string(),
      sitting: z.union([z.literal(1), z.literal(2)]).optional(),
    })
  ),
});

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to save your result profile to your account." }, { status: 401 });
  }
  const parsed = profileSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile data." }, { status: 400 });
  }
  const db = await getDb();
  const now = new Date().toISOString();
  await db.execute(
    `INSERT INTO student_profiles (user_id, exam_type, exam_year, subjects_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       exam_type = excluded.exam_type,
       exam_year = excluded.exam_year,
       subjects_json = excluded.subjects_json,
       updated_at = excluded.updated_at`,
    [
      user.id,
      parsed.data.examType,
      parsed.data.examYear ?? null,
      JSON.stringify(parsed.data.subjects),
      now,
    ]
  );

  return NextResponse.json({ saved: true, updatedAt: now });
}
