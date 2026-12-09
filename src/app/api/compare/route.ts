import { NextRequest, NextResponse } from "next/server";
import { getProgrammesByIds } from "@/lib/queries";

export async function GET(req: NextRequest) {
  try {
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
