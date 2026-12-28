import { NextRequest, NextResponse } from "next/server";
import { getProgrammesByIds, getCompareOptions } from "@/lib/queries";

export async function GET(req: NextRequest) {
  try {
    const courseSlug = req.nextUrl.searchParams.get("courseSlug") || undefined;
    const q = req.nextUrl.searchParams.get("q") || undefined;
    const mode = req.nextUrl.searchParams.get("mode") || "";

    if (mode === "options" || (!req.nextUrl.searchParams.has("ids") && (courseSlug || q !== undefined))) {
      const limitParam = Number(req.nextUrl.searchParams.get("limit") || 40);
      const excludeParam = req.nextUrl.searchParams.get("excludeIds") || "";
      const excludeIds = excludeParam
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      const options = await getCompareOptions({
        courseSlug,
        q,
        excludeIds,
        limit: Number.isFinite(limitParam) ? limitParam : 40,
      });
      return NextResponse.json({ options });
    }

    const idsParam = req.nextUrl.searchParams.get("ids") || "";
    const ids = idsParam
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);

    if (ids.length === 0) {
      return NextResponse.json({ programmes: [] });
    }

    const programmes = await getProgrammesByIds(ids);
    return NextResponse.json({ programmes });
  } catch (err) {
    console.error("GET /api/compare error:", err);
    return NextResponse.json({ error: "Could not load comparison." }, { status: 500 });
  }
}
