import { NextResponse } from "next/server";
import { extractJobTitleWithAI, extractKeywords } from "@/lib/noc";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") ?? "personal support worker";

  const extractedByAI = await extractJobTitleWithAI(query);
  const extractedByKeywords = extractKeywords(query);

  return NextResponse.json({
    input: query,
    extracted_by_ai: extractedByAI,
    extracted_by_keywords: extractedByKeywords,
    will_use: extractedByAI || extractedByKeywords || query,
  });
}
