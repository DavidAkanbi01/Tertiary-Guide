import { NextResponse } from "next/server";
import { getAllSubjects } from "@/lib/queries";

export async function GET() {
  try {
    const subjects = await getAllSubjects();
    return NextResponse.json({ subjects });
  } catch (err) {
    console.error("GET /api/subjects error:", err);
    return NextResponse.json({ error: "Could not load subjects." }, { status: 500 });
  }
}
