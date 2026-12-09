import { NextRequest, NextResponse } from "next/server";
import { searchInstitutions } from "@/lib/queries";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q") || "";
    const state = sp.get("state") || "all";
    const institutionType = sp.get("institutionType") || "all";
    const ownership = sp.get("ownership") || "all";
    const page = Number(sp.get("page") || "1");
    const limit = Number(sp.get("limit") || "24");

    const data = await searchInstitutions({ q, state, institutionType, ownership, page, limit });
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/institutions error:", err);
    return NextResponse.json({ error: "Could not load institutions." }, { status: 500 });
  }
}
