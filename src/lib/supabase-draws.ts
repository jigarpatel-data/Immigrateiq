"use server";

import type { Draw } from "@/lib/draw-types";
import { getSupabaseConfigError, getSupabaseServerClient } from "@/lib/supabase/server-client";

const PAGE_SIZE = 1000;

/** Table or view name exposed in PostgREST (often `public.your_view`). */
function drawsSource(): string | null {
  const raw = process.env.SUPABASE_DRAWS_TABLE?.trim();
  if (!raw) return "draw_table_enriched_v";
  // Support env values written with quotes, e.g. SUPABASE_DRAWS_TABLE="my_view".
  const cleaned = raw.replace(/^['"]|['"]$/g, "").trim();
  return cleaned.length > 0 ? cleaned : "draw_table_enriched_v";
}

export type SupabaseDrawsFilter = {
  province?: string;
  category?: string;
  /** Partial match on `noc_code` or `occupation` (PostgREST ilike). */
  nocOccupationSearch?: string;
};

export type SupabaseDrawsResult = {
  draws?: { id: string; fields: Omit<Draw, "id"> }[];
  error?: string;
  /** Opaque cursor: next numeric offset as string (same contract as Airtable offset for the client). */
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

function toAbsoluteUrl(raw: string | null): string {
  const t = (raw ?? "").trim();
  if (!t) return "https://www.canada.ca/en/immigration-refugees-citizenship.html";
  const withScheme = t.startsWith("http://") || t.startsWith("https://") ? t : `https://${t}`;
  try {
    new URL(withScheme);
    return withScheme;
  } catch {
    return "https://www.canada.ca/en/immigration-refugees-citizenship.html";
  }
}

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

/** Strip characters that break PostgREST `or()` / `ilike` filter strings. */
function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%(),]/g, " ").replace(/\s+/g, " ").trim();
}

/** Normalize filter labels from UI to avoid trailing/duplicate-space mismatches. */
function normalizeFilterValue(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function dbColumnForFilter(column: "province" | "category"): "program_name" | "category" {
  return column === "province" ? "program_name" : "category";
}

/**
 * Paginated draws from Supabase. Expects a **view or table** with columns:
 * draw_id, draw_date, stream_id, score, total_draw_invitations, tie_breaking_time, rank_needed,
 * details, category, program_name, occupation, noc_code, teer_category
 *
 * Join your real tables in SQL as `draw_tracker_flat` (see `scripts/supabase-draw-tracker-flat.example.sql`). Used by `/draw-tracker`.
 */
export async function getSupabaseDraws(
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
  const end = pageOffset + PAGE_SIZE; // fetch PAGE_SIZE + 1 rows using range inclusive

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
    // Non-fatal: keep tracker usable even when filter metadata query fails.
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
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .range(offset, offset + DISTINCT_SCAN_PAGE - 1);

    if (error) {
      console.warn(`[scanDistinctColumn:${column}] Failed on "${table}" at offset ${offset}:`, error.message);
      return { values: [], error: error.message };
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      const v = toText(row[column]);
      if (v) set.add(v);
    }

    if (rows.length < DISTINCT_SCAN_PAGE) break;
    offset += DISTINCT_SCAN_PAGE;
  }

  return { values: Array.from(set).sort() };
}

/** Distinct `program_name` values from the draws view (full table scan, one column per request). */
export async function getSupabaseDistinctProgramNames(): Promise<{ values?: string[]; error?: string }> {
  return scanDistinctColumn("program_name");
}

/** Distinct `category` values from the draws view (full table scan, one column per request). */
export async function getSupabaseDistinctCategories(): Promise<{ values?: string[]; error?: string }> {
  return scanDistinctColumn("category");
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
