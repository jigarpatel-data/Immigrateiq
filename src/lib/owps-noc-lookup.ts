/**
 * Map noc_data rows → OWPS scoring buckets (TEER + broad occupational category).
 *
 * Search strategy (as requested):
 * 1. Keyword match on `job_title` (candidate pool)
 * 2. Rank that pool with `embedding_title` cosine similarity
 * 3. If keyword pool is thin, fall back to global title-embedding search
 */

import OpenAI from "openai";
import { getSupabaseServerClient } from "@/lib/supabase/server-client";
import { searchNocByTitleEmbedding } from "@/lib/noc";
import type { OwpsNocCategory, OwpsNocTeer } from "@/lib/ontario-workforce-priority";
import type { HighWageTier } from "@/lib/crs";
import { getHighWageTierForNoc } from "@/lib/ircc-high-wage-nocs";
import { NOC_CATEGORY_OPTIONS, NOC_TEER_OPTIONS } from "@/lib/owps-interview-schema";
import type { NocDbRow } from "@/components/noc/types";

const TABLE = "noc_data";
const KEYWORD_POOL_LIMIT = 40;
const DEFAULT_RESULT_LIMIT = 8;

export type OwpsNocLookupMatch = {
  nocCode: string;
  jobTitle: string;
  teer: number;
  /** First digit of NOC (0–9). */
  broadDigit: number;
  nocTeer: OwpsNocTeer;
  nocCategory: OwpsNocCategory;
  nocTeerLabel: string;
  nocCategoryLabel: string;
  highWageTier: HighWageTier;
  similarity?: number;
};

type NocRowWithEmbedding = NocDbRow & {
  embedding_title?: number[] | string | null;
  similarity?: number;
};

function parseTeer(raw: unknown): number {
  if (raw == null || raw === "") return 5;
  const n = typeof raw === "number" ? raw : parseInt(String(raw).trim(), 10);
  if ([0, 1, 2, 3, 4, 5].includes(n)) return n;
  return 5;
}

function firstDigitFromNocCode(nocCode: string): number | null {
  const digits = String(nocCode).replace(/\D/g, "");
  if (!digits) return null;
  const d = parseInt(digits[0], 10);
  return Number.isFinite(d) && d >= 0 && d <= 9 ? d : null;
}

function parseBroadDigit(row: {
  noc_code?: string;
  broad_category?: string;
}): number {
  const fromCategory = String(row.broad_category ?? "").match(/\d/);
  if (fromCategory) {
    const d = parseInt(fromCategory[0], 10);
    if (d >= 0 && d <= 9) return d;
  }
  return firstDigitFromNocCode(String(row.noc_code ?? "")) ?? 0;
}

export function mapTeerToOwps(teer: number): OwpsNocTeer {
  if (teer === 0 || teer === 1) return "0_1";
  if (teer === 2 || teer === 3) return "2_3";
  if (teer === 4) return "4";
  return "5";
}

export function mapBroadDigitToOwps(digit: number): OwpsNocCategory {
  if (digit === 3) return "3";
  if (digit === 7) return "7";
  if (digit === 2) return "2";
  if (digit === 5 || digit === 6) return "5_6";
  return "0_1_4_8_9";
}

function labelForTeer(value: OwpsNocTeer): string {
  return NOC_TEER_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

function labelForCategory(value: OwpsNocCategory): string {
  return NOC_CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function mapNocRowToOwpsLookup(row: NocRowWithEmbedding): OwpsNocLookupMatch {
  const teer = parseTeer(row.teer);
  const broadDigit = parseBroadDigit(row);
  const nocTeer = mapTeerToOwps(teer);
  const nocCategory = mapBroadDigitToOwps(broadDigit);
  const nocCode = String(row.noc_code ?? "").trim();
  return {
    nocCode,
    jobTitle: String(row.job_title ?? "").trim() || "Unknown occupation",
    teer,
    broadDigit,
    nocTeer,
    nocCategory,
    nocTeerLabel: labelForTeer(nocTeer),
    nocCategoryLabel: labelForCategory(nocCategory),
    highWageTier: getHighWageTierForNoc(nocCode),
    similarity: row.similarity,
  };
}

function escapeIlike(token: string): string {
  return `%${token.replace(/[%_]/g, (c) => `\\${c}`)}%`;
}

/** Parse pgvector / JSON embedding into a number[]. */
function parseEmbedding(raw: unknown): number[] | null {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.every((n) => typeof n === "number")) {
    return raw as number[];
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every((n) => typeof n === "number")) {
        return parsed as number[];
      }
    } catch {
      // pgvector sometimes returns "[0.1,0.2,...]"
      const trimmed = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
      const parts = trimmed.split(",").map((s) => Number(s.trim()));
      if (parts.length > 10 && parts.every((n) => Number.isFinite(n))) return parts;
    }
  }
  return null;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function embedQuery(query: string): Promise<number[] | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  try {
    const openai = new OpenAI({ apiKey: key });
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: query.trim().slice(0, 2000),
    });
    return response.data[0]?.embedding ?? null;
  } catch (err) {
    console.error("[OWPS NOC] embedQuery error:", err);
    return null;
  }
}

async function fetchJobTitleMatches(
  token: string,
  limit: number
): Promise<NocRowWithEmbedding[]> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return [];

  const pattern = escapeIlike(token);
  const withEmbed = await supabase
    .from(TABLE)
    .select("noc_code, job_title, teer, broad_category, major_group, embedding_title")
    .ilike("job_title", pattern)
    .limit(limit);

  if (!withEmbed.error) {
    return (withEmbed.data ?? []) as NocRowWithEmbedding[];
  }

  console.warn(
    "[OWPS NOC] embedding_title select failed, retrying without it:",
    withEmbed.error.message
  );
  const without = await supabase
    .from(TABLE)
    .select("noc_code, job_title, teer, broad_category, major_group")
    .ilike("job_title", pattern)
    .limit(limit);
  if (without.error) {
    console.error("[OWPS NOC] job_title keyword error:", without.error.message);
    return [];
  }
  return (without.data ?? []) as NocRowWithEmbedding[];
}

/**
 * Step 1: keyword candidates from job_title only.
 * Prefer whole-phrase matches, then per-token matches.
 */
async function searchJobTitleKeyword(query: string): Promise<NocRowWithEmbedding[]> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return [];

  const q = query.trim();
  if (q.length < 2) return [];

  // Exact NOC code
  const codeMatch = q.match(/\b(\d{4,5})\b/);
  if (codeMatch) {
    const { data } = await supabase
      .from(TABLE)
      .select("noc_code, job_title, teer, broad_category, major_group, embedding_title")
      .eq("noc_code", codeMatch[1])
      .limit(5);
    if (data?.length) return data as NocRowWithEmbedding[];
  }

  const tokens = q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (!tokens.length) return [];

  const seen = new Set<string>();
  const merged: NocRowWithEmbedding[] = [];

  const add = (rows: NocRowWithEmbedding[]) => {
    for (const row of rows) {
      const code = String(row.noc_code ?? "").trim();
      if (!code || seen.has(code)) continue;
      seen.add(code);
      merged.push(row);
    }
  };

  // Phrase match on job_title (e.g. "registered nurse")
  const phrase = tokens.join(" ");
  add(await fetchJobTitleMatches(phrase, KEYWORD_POOL_LIMIT));

  // Each token on job_title (e.g. "nurse" → Registered nurses, Nurse aides, …)
  if (merged.length < 10) {
    for (const token of tokens) {
      add(await fetchJobTitleMatches(token, KEYWORD_POOL_LIMIT));
      if (merged.length >= KEYWORD_POOL_LIMIT) break;
    }
  }

  console.log(
    "[OWPS NOC] job_title keyword hits:",
    merged.length,
    merged.slice(0, 8).map((r) => `${r.noc_code}:${r.job_title}`)
  );
  return merged.slice(0, KEYWORD_POOL_LIMIT);
}

/** Step 2: rank keyword candidates with embedding_title. */
function rankByTitleEmbedding(
  rows: NocRowWithEmbedding[],
  queryEmbedding: number[]
): NocRowWithEmbedding[] {
  return rows
    .map((row) => {
      const emb = parseEmbedding(row.embedding_title);
      const similarity = emb ? cosineSimilarity(queryEmbedding, emb) : 0;
      return { ...row, similarity };
    })
    .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
}

/**
 * OWPS picker search: job_title keyword → embedding_title rank.
 */
export async function searchOwpsNocMatches(
  query: string,
  limit = DEFAULT_RESULT_LIMIT
): Promise<OwpsNocLookupMatch[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const keywordRows = await searchJobTitleKeyword(trimmed);
  let ranked: NocRowWithEmbedding[] = keywordRows;

  if (keywordRows.length > 0) {
    const queryEmbedding = await embedQuery(trimmed);
    if (queryEmbedding) {
      ranked = rankByTitleEmbedding(keywordRows, queryEmbedding);
      console.log(
        "[OWPS NOC] ranked by embedding_title:",
        ranked.slice(0, limit).map((r) => `${r.noc_code}(${(r.similarity ?? 0).toFixed(3)})`)
      );
    } else {
      // No OpenAI key / embed failed — keep keyword order, boost titles that start with / equal query
      const q = trimmed.toLowerCase();
      ranked = [...keywordRows].sort((a, b) => {
        const ta = String(a.job_title ?? "").toLowerCase();
        const tb = String(b.job_title ?? "").toLowerCase();
        const score = (t: string) =>
          (t === q ? 3 : 0) + (t.startsWith(q) ? 2 : 0) + (t.includes(q) ? 1 : 0);
        return score(tb) - score(ta);
      });
    }
  }

  // Thin keyword pool → fill with global title-embedding search
  if (ranked.length < Math.min(3, limit)) {
    const { results } = await searchNocByTitleEmbedding(trimmed);
    const seen = new Set(ranked.map((r) => String(r.noc_code)));
    for (const r of results) {
      const code = String(r.noc_code);
      if (seen.has(code)) continue;
      seen.add(code);
      ranked.push(r as NocRowWithEmbedding);
      if (ranked.length >= limit) break;
    }
  }

  const out: OwpsNocLookupMatch[] = [];
  const seenCodes = new Set<string>();
  for (const row of ranked) {
    const mapped = mapNocRowToOwpsLookup(row);
    if (!mapped.nocCode || seenCodes.has(mapped.nocCode)) continue;
    seenCodes.add(mapped.nocCode);
    out.push(mapped);
    if (out.length >= limit) break;
  }
  return out;
}
