"use server";

import { unstable_cache } from "next/cache";
import type { Draw } from "@/lib/draw-types";
import { getSupabaseConfigError, getSupabaseServerClient } from "@/lib/supabase/server-client";

const PAGE_SIZE = 1000;

/** Filter dropdown metadata changes rarely — cache on the server between navigations. */
const DRAW_FILTER_REVALIDATE_SEC = 600;

/** First page of unfiltered draws — balance freshness vs repeat navigation speed. */
const DRAW_FIRST_PAGE_REVALIDATE_SEC = 60;

/** Table or view name exposed in PostgREST (often `public.your_view`). */
function drawsSource(): string | null {
  const raw = process.env.SUPABASE_DRAWS_TABLE?.trim();
  if (!raw) return "draw_table_enriched_v";
  const cleaned = raw.replace(/^['"]|['"]$/g, "").trim();
  return cleaned.length > 0 ? cleaned : "draw_table_enriched_v";
}

export type SupabaseDrawsFilter = {
  province?: string;
  category?: string;
  nocOccupationSearch?: string;
};

export type SupabaseDrawsResult = {
  draws?: { id: string; fields: Omit<Draw, "id"> }[];
  error?: string;
  offset?: string;
};

type DbDrawRow = {
  draw_id: unknown;
  draw_date: unknown;
  program_name: unknown;
  category: unknown;
  score: unknown;
  total_draw_invitations: unknown;
  occupation: unknown;
  noc_code: unknown;
  teer_category: unknown;
  stream_id: unknown;
  tie_breaking_time: unknown;
  rank_needed: unknown;
  details: unknown;
};

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function toDrawFields(row: DbDrawRow): Omit<Draw, "id"> {
  const score = toText(row.score) || undefined;
  const invites = toText(row.total_draw_invitations) || undefined;

  const rankNeeded = toText(row.rank_needed) || undefined;
  const nocParts = [toText(row.occupation), toText(row.noc_code), toText(row.teer_category)].filter(Boolean);
  const nocOther = nocParts.join(" | ");
  const detailMeta = [
    toText(row.stream_id) ? `Stream: ${toText(row.stream_id)}` : undefined,
    toText(row.tie_breaking_time) ? `Tie Break: ${toText(row.tie_breaking_time)}` : undefined,
    rankNeeded ? `Rank Needed: ${rankNeeded}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
  const mergedDetails = [toText(row.details), detailMeta].filter(Boolean).join("\n\n");

  return {
    "Draw Date": toText(row.draw_date),
    Province: toText(row.program_name),
    Category: toText(row.category),
    Score: score,
    "Total Draw Invitations": invites,
    "NOC/Other": nocOther || "Not specified",
    URL: "https://www.canada.ca/en/immigration-refugees-citizenship.html",
    Details: mergedDetails || undefined,
    Notes: undefined,
  };
}

function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%(),]/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeFilterValue(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function dbColumnForFilter(column: "province" | "category"): "program_name" | "category" {
  return column === "province" ? "program_name" : "category";
}

function isFirstPageUnfilteredDraws(offset: string | undefined, filters?: SupabaseDrawsFilter): boolean {
  const off = offset === undefined || offset === "" ? 0 : parseInt(offset, 10);
  if (Number.isNaN(off) || off !== 0) return false;

  const prov = filters?.province?.trim();
  const cat = filters?.category?.trim();
  const noc = filters?.nocOccupationSearch?.trim();

  const provinceOk = !prov || prov === "All";
  const categoryOk = !cat || cat === "All";
  const nocOk = !noc || noc.length === 0;

  return provinceOk && categoryOk && nocOk;
}

async function fetchSupabaseDrawsUncached(
  offset?: string,
  filters?: SupabaseDrawsFilter
): Promise<SupabaseDrawsResult> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: getSupabaseConfigError() ?? "Supabase client failed." };

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server." };
  }
  const pageOffset = Math.max(0, parseInt(offset ?? "0", 10) || 0);
  const end = pageOffset + PAGE_SIZE;

  let q = supabase
    .from(table)
    .select(
      "draw_id, draw_date, stream_id, score, total_draw_invitations, tie_breaking_time, rank_needed, details, category, program_name, occupation, noc_code, teer_category"
    )
    .order("draw_date", { ascending: false })
    .range(pageOffset, end);

  if (filters?.province && filters.province !== "All") {
    q = q.eq("program_name", normalizeFilterValue(filters.province));
  }
  if (filters?.category && filters.category !== "All") {
    q = q.eq("category", normalizeFilterValue(filters.category));
  }
  if (filters?.nocOccupationSearch) {
    const s = sanitizeSearchTerm(filters.nocOccupationSearch);
    if (s.length > 0) {
      const p = `%${s}%`;
      q = q.or(`occupation.ilike.${p},noc_code.ilike.${p}`);
    }
  }

  const { data, error } = await q;

  if (error) {
    console.error("[getSupabaseDraws]", error);
    return { error: error.message || "Failed to load draws from Supabase." };
  }

  const rows = (data ?? []) as DbDrawRow[];
  const hasMore = rows.length > PAGE_SIZE;
  const slice = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const draws = slice.map((row, index) => ({
    id: toText(row.draw_id) || `draw-${pageOffset + index}`,
    fields: toDrawFields(row),
  }));

  return {
    draws,
    offset: hasMore ? String(pageOffset + PAGE_SIZE) : undefined,
  };
}

/**
 * Paginated draws from Supabase. Expects a **view or table** with columns:
 * draw_id, draw_date, stream_id, score, total_draw_invitations, tie_breaking_time, rank_needed,
 * details, category, program_name, occupation, noc_code, teer_category
 */
export async function getSupabaseDraws(
  offset?: string,
  filters?: SupabaseDrawsFilter
): Promise<SupabaseDrawsResult> {
  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server." };
  }

  if (isFirstPageUnfilteredDraws(offset, filters)) {
    return unstable_cache(
      async () => fetchSupabaseDrawsUncached(undefined, undefined),
      ["draw-tracker-first-page", table],
      { revalidate: DRAW_FIRST_PAGE_REVALIDATE_SEC }
    )();
  }

  return fetchSupabaseDrawsUncached(offset, filters);
}

export async function getSupabaseUniqueFilterValues(
  column: "province" | "category"
): Promise<{ values?: string[]; error?: string }> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: "Supabase client failed." };

  const table = drawsSource();
  if (!table) {
    return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  }
  const dbColumn = dbColumnForFilter(column);
  const { data, error } = await supabase.from(table).select(dbColumn).limit(5000);

  if (error) {
    console.warn(
      `[getSupabaseUniqueFilterValues] Failed for column "${dbColumn}" on "${table}":`,
      error.message
    );
    return { values: [], error: `Could not load ${column} filter options.` };
  }

  const set = new Set<string>();
  for (const row of data ?? []) {
    const v = (row as Record<string, string | null>)[dbColumn];
    if (v) set.add(v);
  }
  return { values: Array.from(set).sort() };
}

const DISTINCT_SCAN_PAGE = 1000;

async function scanDistinctColumn(
  column: "program_name" | "category"
): Promise<{ values?: string[]; error?: string }> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: "Supabase client failed." };

  const table = drawsSource();
  if (!table) return { error: "SUPABASE_DRAWS_TABLE is not set." };

  const set = new Set<string>();
  let scanOffset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .range(scanOffset, scanOffset + DISTINCT_SCAN_PAGE - 1);

    if (error) {
      console.warn(`[scanDistinctColumn:${column}] Failed on "${table}" at offset ${scanOffset}:`, error.message);
      return { values: [], error: error.message };
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      const v = toText(row[column]);
      if (v) set.add(v);
    }

    if (rows.length < DISTINCT_SCAN_PAGE) break;
    scanOffset += DISTINCT_SCAN_PAGE;
  }

  return { values: Array.from(set).sort() };
}

/** Prefer Postgres RPC (single round-trip); fall back to paginated scan if RPC missing. */
async function fetchDistinctColumnViaRpcOrScan(
  column: "program_name" | "category"
): Promise<{ values?: string[]; error?: string }> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: "Supabase client failed." };

  const rpc =
    column === "program_name" ? "get_draw_distinct_program_names" : "get_draw_distinct_categories";
  const rowKey = column;

  const { data, error } = await supabase.rpc(rpc);
  if (!error && Array.isArray(data)) {
    const values = (data as Record<string, unknown>[])
      .map((row) => toText(row[rowKey]))
      .filter((v) => v.length > 0);
    return { values: [...new Set(values)].sort((a, b) => a.localeCompare(b)) };
  }

  if (error) {
    console.warn(`[fetchDistinctColumnViaRpcOrScan] RPC "${rpc}" unavailable, using scan:`, error.message);
  }
  return scanDistinctColumn(column);
}

async function fetchDistinctProgramNamesUncached(): Promise<{ values?: string[]; error?: string }> {
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return fetchDistinctColumnViaRpcOrScan("program_name");
}

async function fetchDistinctCategoriesUncached(): Promise<{ values?: string[]; error?: string }> {
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return fetchDistinctColumnViaRpcOrScan("category");
}

/** Distinct program_name values for filters (cached + RPC when installed). */
export async function getSupabaseDistinctProgramNames(): Promise<{ values?: string[]; error?: string }> {
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return unstable_cache(
    fetchDistinctProgramNamesUncached,
    ["draw-distinct", table, "program_name"],
    { revalidate: DRAW_FILTER_REVALIDATE_SEC }
  )();
}

/** Distinct category values for filters (cached + RPC when installed). */
export async function getSupabaseDistinctCategories(): Promise<{ values?: string[]; error?: string }> {
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return unstable_cache(fetchDistinctCategoriesUncached, ["draw-distinct", table, "category"], {
    revalidate: DRAW_FILTER_REVALIDATE_SEC,
  })();
}

export async function getSupabaseFilterOptions(): Promise<{
  provinceOptions?: string[];
  categoryOptions?: string[];
  error?: string;
}> {
  const [programRes, categoryRes] = await Promise.all([
    getSupabaseDistinctProgramNames(),
    getSupabaseDistinctCategories(),
  ]);
  const err = programRes.error || categoryRes.error;
  if (err && !programRes.values?.length && !categoryRes.values?.length) {
    return { provinceOptions: [], categoryOptions: [], error: err };
  }
  return {
    provinceOptions: programRes.values ?? [],
    categoryOptions: categoryRes.values ?? [],
    error: err,
  };
}

export async function getSupabaseDrawDetails(
  drawId: string
): Promise<{ details?: string; error?: string }> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: "Supabase client failed." };

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set." };
  }
  const { data, error } = await supabase
    .from(table)
    .select("details")
    .eq("draw_id", drawId)
    .maybeSingle();

  if (error) {
    console.error("[getSupabaseDrawDetails]", error);
    return { error: "Failed to fetch draw details." };
  }

  const details = (data as { details?: string | null } | null)?.details;
  return { details: details?.trim() ? details : "No additional details available." };
}
