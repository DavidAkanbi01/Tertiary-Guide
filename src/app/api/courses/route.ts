import { NextRequest, NextResponse } from "next/server";
import { searchCourses } from "@/lib/queries";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q") || "";
    const faculty = sp.get("faculty") || "all";
    const institutionType = sp.get("institutionType") || "all";
    const page = Number(sp.get("page") || "1");
    const limit = Number(sp.get("limit") || "24");

    const data = await searchCourses({ q, faculty, institutionType, page, limit });
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/courses error:", err);
    return NextResponse.json({ error: "Could not load courses." }, { status: 500 });
  }
}
