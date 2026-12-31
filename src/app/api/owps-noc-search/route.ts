import { NextResponse } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth-server";
import { searchOwpsNocMatches } from "@/lib/owps-noc-lookup";

export const runtime = "nodejs";

/**
 * Lightweight NOC search for OWPS TEER / category picker.
 * GET /api/owps-noc-search?q=payroll
 */
export async function GET(request: Request) {
  try {
    await requireAuth();
  } catch (authErr) {
    const res = authErrorResponse(authErr);
    if (res) return res;
    throw authErr;
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await searchOwpsNocMatches(q, 8);
    return NextResponse.json({ results });
  } catch (err) {
    console.error("[owps-noc-search]", err);
    return NextResponse.json(
      { results: [], error: "Search failed. Please try again." },
      { status: 500 }
    );
  }
}
