import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/auth";
import { loadProgrammesForMatching } from "@/lib/queries";
import { matchStudentProfileToPathways } from "@/lib/matching";

const matchRequestSchema = z.object({
  examType: z.string().min(1).max(30),
  examYear: z.number().int().min(1980).max(2035).optional(),
  secondExamType: z.string().max(30).optional(),
  institutionType: z.string().max(60).optional(),
  faculty: z.string().max(120).optional(),
  includePartialMatches: z.boolean().optional(),
  limit: z.number().int().min(1).max(120).optional(),
  subjects: z
    .array(
      z.object({
        subject: z.string().min(1).max(100),
        grade: z.string().max(10),
        sitting: z.union([z.literal(1), z.literal(2)]).optional(),
      })
    )
    .min(1, "Enter at least one O'Level subject.")
    .max(20),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  if (!checkRateLimit(`match:${ip}`, 40, 60_000)) {
    return NextResponse.json(
      { error: "Too many pathway requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = matchRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid subject profile." },
        { status: 400 }
      );
    }

    const { programmes, subjects } = await loadProgrammesForMatching({
      institutionType: parsed.data.institutionType,
      faculty: parsed.data.faculty,
    });

    const result = matchStudentProfileToPathways(
      {
        examType: parsed.data.examType,
        examYear: parsed.data.examYear,
        secondExamType: parsed.data.secondExamType,
        subjects: parsed.data.subjects,
      },
      programmes,
      subjects,
      {
        limit: parsed.data.limit ?? 60,
        includePartialMatches: parsed.data.includePartialMatches ?? true,
      }
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/match error:", err);
    return NextResponse.json(
      { error: "Could not evaluate your subject profile. Please try again." },
      { status: 500 }
    );
  }
}
