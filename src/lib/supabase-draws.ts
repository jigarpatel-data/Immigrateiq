"use server";

import { unstable_cache } from "next/cache";
import type { Draw } from "@/lib/draw-types";
import { getSupabaseConfigError, getSupabaseServerClient } from "@/lib/supabase/server-client";
import { AuthError, requireAuth } from "@/lib/auth-server";

const RAW_BATCH_SIZE = 1000;
const DEFAULT_UNIQUE_DRAWS = 25;
const MAX_UNIQUE_DRAWS = 100;
const WAVE_CONCURRENCY = 4;
const MAX_RAW_ROWS = 40000;
const UNSPECIFIED_NOC = "Not specified";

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

export type SupabaseRecentDrawSummary = {
  id: string;
  date: string;
  program: string;
  province: string;
  invitations: string;
  score: string;
};

export type SupabaseRecentDrawsResult = {
  draws?: SupabaseRecentDrawSummary[];
  error?: string;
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
  link?: unknown;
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

function getRawRowGroupKey(row: DbDrawRow): string {
  const id = toText(row.draw_id);
  if (id) return id;
  return `${toText(row.draw_date)}|${toText(row.program_name)}|${toText(row.category)}|${toText(row.score)}|${toText(row.total_draw_invitations)}`;
}

function formatRowNocEntry(
  row: Pick<DbDrawRow, "occupation" | "noc_code" | "teer_category">
): string {
  return [toText(row.occupation), toText(row.noc_code), toText(row.teer_category)]
    .filter(Boolean)
    .join(" | ");
}

function formatGroupedNoc(matchedNocs: string[]): string {
  if (matchedNocs.length === 0) return UNSPECIFIED_NOC;
  if (matchedNocs.length === 1) return matchedNocs[0];
  if (matchedNocs.length === 2) return matchedNocs.join(" • ");
  return `${matchedNocs.slice(0, 2).join(" • ")} (+${matchedNocs.length - 2} more)`;
}

function toGroupedDrawFields(row: DbDrawRow, matchedNocs: string[]): Omit<Draw, "id"> {
  const score = toText(row.score) || undefined;
  const invites = toText(row.total_draw_invitations) || undefined;
  const programName = toText(row.program_name);
  const rawLink = toText(row.link);
  const url =
    rawLink.startsWith("http://") || rawLink.startsWith("https://")
      ? rawLink
      : /oinp|ontario/i.test(programName)
        ? "https://www.ontario.ca/page/2026-ontario-immigrant-nominee-program-updates"
        : "https://www.canada.ca/en/immigration-refugees-citizenship.html";

  return {
    "Draw Date": toText(row.draw_date),
    Province: programName,
    Category: toText(row.category),
    Score: score,
    "Total Draw Invitations": invites,
    "NOC/Other": formatGroupedNoc(matchedNocs),
    URL: url,
    Details: undefined,
    Notes: undefined,
    matchedNocs,
  };
}

function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%(),]/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeFilterValue(value: string): string {
  return value.replace(/\s+/g, " ").trim();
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

function clampUniqueLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_UNIQUE_DRAWS;
  return Math.max(1, Math.min(MAX_UNIQUE_DRAWS, Math.floor(limit)));
}

async function fetchSupabaseDrawsUncached(
  offset?: string,
  filters?: SupabaseDrawsFilter,
  limit?: number
): Promise<SupabaseDrawsResult> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: getSupabaseConfigError() ?? "Supabase client failed." };

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server." };
  }

  const targetUniqueDraws = clampUniqueLimit(limit);
  const startRawOffset = Math.max(0, parseInt(offset ?? "0", 10) || 0);
  const normalizedProvince =
    filters?.province && filters.province !== "All"
      ? normalizeFilterValue(filters.province)
      : undefined;
  const normalizedCategory =
    filters?.category && filters.category !== "All"
      ? normalizeFilterValue(filters.category)
      : undefined;
  const sanitizedSearch = filters?.nocOccupationSearch
    ? sanitizeSearchTerm(filters.nocOccupationSearch)
    : "";

  const fetchBatch = async (batchStart: number) => {
    let q = supabase
      .from(table)
      .select(
        "draw_id, draw_date, score, total_draw_invitations, category, program_name, occupation, noc_code, teer_category, link"
      )
      .order("draw_date", { ascending: false })
      .order("draw_id", { ascending: false })
      .order("noc_code", { ascending: true })
      .range(batchStart, batchStart + RAW_BATCH_SIZE - 1);

    if (normalizedProvince) {
      q = q.eq("program_name", normalizedProvince);
    }
    if (normalizedCategory) {
      q = q.eq("category", normalizedCategory);
    }
    if (sanitizedSearch.length > 0) {
      const p = `%${sanitizedSearch}%`;
      q = q.or(`occupation.ilike.${p},noc_code.ilike.${p}`);
    }

    const { data, error } = await q;
    return { batchStart, data: (data ?? []) as DbDrawRow[], error };
  };

  type GroupedEntry = {
    id: string;
    sample: DbDrawRow;
    nocs: string[];
    nocSet: Set<string>;
  };

  const groupOrder: string[] = [];
  const groups = new Map<string, GroupedEntry>();

  let rawCursor = startRawOffset;
  let scannedRows = 0;
  let reachedEnd = false;
  let foundOverflowDraw = false;
  let nextOffset: string | undefined;

  while (!foundOverflowDraw && !reachedEnd && scannedRows < MAX_RAW_ROWS) {
    const waveCount = rawCursor === startRawOffset ? 1 : WAVE_CONCURRENCY;
    const waveStarts = Array.from(
      { length: waveCount },
      (_, idx) => rawCursor + idx * RAW_BATCH_SIZE
    );
    const waveResults = await Promise.all(waveStarts.map((start) => fetchBatch(start)));

    for (const batch of waveResults) {
      if (batch.error) {
        console.error("[getSupabaseDraws]", batch.error);
        return { error: batch.error.message || "Failed to load draws from Supabase." };
      }

      const rows = batch.data;
      if (rows.length === 0) {
        reachedEnd = true;
        break;
      }

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const key = getRawRowGroupKey(row);
        let entry = groups.get(key);

        if (!entry) {
          if (groups.size >= targetUniqueDraws) {
            nextOffset = String(batch.batchStart + i);
            foundOverflowDraw = true;
            break;
          }
          entry = {
            id: toText(row.draw_id) || `draw-${batch.batchStart + i}`,
            sample: row,
            nocs: [],
            nocSet: new Set(),
          };
          groups.set(key, entry);
          groupOrder.push(key);
        }

        const nocEntry = formatRowNocEntry(row);
        if (nocEntry && nocEntry !== UNSPECIFIED_NOC && !entry.nocSet.has(nocEntry)) {
          entry.nocSet.add(nocEntry);
          entry.nocs.push(nocEntry);
        }
      }

      if (foundOverflowDraw) {
        break;
      }

      rawCursor = batch.batchStart + rows.length;
      scannedRows += rows.length;

      if (rows.length < RAW_BATCH_SIZE) {
        reachedEnd = true;
        break;
      }
      if (scannedRows >= MAX_RAW_ROWS) {
        break;
      }
    }
  }

  if (!foundOverflowDraw && !reachedEnd) {
    nextOffset = String(rawCursor);
  }

  const draws = groupOrder.map((key) => {
    const entry = groups.get(key)!;
    return {
      id: entry.id,
      fields: toGroupedDrawFields(entry.sample, entry.nocs),
    };
  });

  return {
    draws,
    offset: nextOffset,
  };
}

/**
 * Paginated, grouped draws from Supabase. Expects a **view or table** with columns:
 * draw_id, draw_date, score, total_draw_invitations, details, category, program_name,
 * occupation, noc_code, teer_category
 */
export async function getSupabaseDraws(
  offset?: string,
  filters?: SupabaseDrawsFilter,
  limit?: number
): Promise<SupabaseDrawsResult> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server." };
  }

  const isDefaultLimit = limit === undefined || clampUniqueLimit(limit) === DEFAULT_UNIQUE_DRAWS;
  if (isFirstPageUnfilteredDraws(offset, filters) && isDefaultLimit) {
    return unstable_cache(
      async () => fetchSupabaseDrawsUncached(undefined, undefined, DEFAULT_UNIQUE_DRAWS),
      ["draw-tracker-first-page-v6", table],
      { revalidate: DRAW_FIRST_PAGE_REVALIDATE_SEC }
    )();
  }

  return fetchSupabaseDrawsUncached(offset, filters, limit);
}

const DEFAULT_RECENT_DRAWS_LIMIT = 8;
const MAX_RECENT_DRAWS_LIMIT = 50;

function clampRecentDrawsLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_RECENT_DRAWS_LIMIT;
  return Math.max(1, Math.min(MAX_RECENT_DRAWS_LIMIT, Math.floor(limit)));
}

async function fetchRecentDrawsSummaryStrict(
  province?: string,
  limit = DEFAULT_RECENT_DRAWS_LIMIT
): Promise<SupabaseRecentDrawSummary[]> {
  const configError = getSupabaseConfigError();
  if (configError) {
    throw new Error(configError);
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new Error(getSupabaseConfigError() ?? "Supabase client failed.");
  }

  const table = drawsSource();
  if (!table) {
    throw new Error("SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server.");
  }

  const clampedLimit = clampRecentDrawsLimit(limit);
  const normalizedProvince =
    province && province !== "All" ? normalizeFilterValue(province) : undefined;

  if (table === "draw_table_enriched_v") {
    const [streamsRes, programsRes] = await Promise.all([
      supabase
        .from("stream")
        .select("stream_id, stream_name, program_id, program_name")
        .eq("status", "active"),
      supabase
        .from("Programs")
        .select("id, program_id, program_name")
        .order("id", { ascending: true }),
    ]);

    if (streamsRes.error) {
      throw new Error(streamsRes.error.message || "Failed to load active streams from Supabase.");
    }
    if (programsRes.error) {
      throw new Error(programsRes.error.message || "Failed to load programs from Supabase.");
    }

    const programNameById = new Map<string, string>();
    for (const row of (programsRes.data ?? []) as Array<{
      id: unknown;
      program_id: unknown;
      program_name: unknown;
    }>) {
      const programId = toText(row.program_id);
      const programName = toText(row.program_name);
      if (programId && !programNameById.has(programId)) {
        programNameById.set(programId, programName);
      }
    }

    const streamInfoById = new Map<string, { streamName: string; programName: string }>();
    for (const s of (streamsRes.data ?? []) as Array<{
      stream_id: unknown;
      stream_name: unknown;
      program_id: unknown;
      program_name: unknown;
    }>) {
      const streamId = toText(s.stream_id);
      if (!streamId) continue;
      const programId = toText(s.program_id);
      const resolvedProgramName = programNameById.get(programId) || toText(s.program_name);
      if (normalizedProvince && resolvedProgramName !== normalizedProvince) continue;
      streamInfoById.set(streamId, {
        streamName: toText(s.stream_name),
        programName: resolvedProgramName,
      });
    }

    const matchedStreamIds = Array.from(streamInfoById.keys());
    if (matchedStreamIds.length === 0) {
      return [];
    }

    const { data: drawRows, error: drawError } = await supabase
      .from("draw_table")
      .select("draw_id, ircc_draw_n, draw_date, stream_id, score_cutoff, invitations")
      .in("stream_id", matchedStreamIds)
      .order("draw_date", { ascending: false })
      .order("ircc_draw_n", { ascending: false })
      .limit(clampedLimit);

    if (drawError) {
      throw new Error(drawError.message || "Failed to load recent draws from Supabase.");
    }

    const seenKeys = new Set<string>();
    const results: SupabaseRecentDrawSummary[] = [];

    const rows = (drawRows ?? []) as Array<{
      draw_id: unknown;
      ircc_draw_n: unknown;
      draw_date: unknown;
      stream_id: unknown;
      score_cutoff: unknown;
      invitations: unknown;
    }>;

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const streamInfo = streamInfoById.get(toText(row.stream_id));
      const id = toText(row.ircc_draw_n) || toText(row.draw_id) || `draw-${idx}`;
      const date = toText(row.draw_date) || "—";
      const provinceName = streamInfo?.programName || normalizedProvince || "Express Entry";
      const program = streamInfo?.streamName || provinceName;
      const invitations = toText(row.invitations) || "—";
      const score = toText(row.score_cutoff) || "—";
      const key = id || `${date}|${program}|${score}|${invitations}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      results.push({ id, date, program, province: provinceName, invitations, score });
    }

    return results;
  }

  const fallback = await fetchSupabaseDrawsUncached(
    undefined,
    normalizedProvince ? { province: normalizedProvince } : undefined,
    clampedLimit
  );
  if (fallback.error) {
    throw new Error(fallback.error);
  }

  const seenKeys = new Set<string>();
  const results: SupabaseRecentDrawSummary[] = [];

  for (let idx = 0; idx < (fallback.draws ?? []).length; idx++) {
    const d = fallback.draws![idx];
    const date = d.fields["Draw Date"] || "—";
    const provinceName = d.fields["Province"] || normalizedProvince || "Express Entry";
    const program = d.fields["Category"] || provinceName;
    const invitations = d.fields["Total Draw Invitations"] || "—";
    const score = d.fields["Score"] || "—";
    const id = d.id?.trim() || `draw-${idx}`;
    const key = id || `${date}|${program}|${score}|${invitations}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    results.push({ id, date, program, province: provinceName, invitations, score });
  }

  return results;
}

/**
 * Lightweight, cached recent draw summaries for dashboard cards/tables.
 * Avoids scanning NOC-exploded rows from `draw_table_enriched_v`.
 */
export async function getSupabaseRecentDrawsSummary(options?: {
  province?: string;
  limit?: number;
}): Promise<SupabaseRecentDrawsResult> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set. Add it to .env.local and restart the dev server." };
  }

  const normalizedProvince =
    options?.province && options.province !== "All"
      ? normalizeFilterValue(options.province)
      : undefined;
  const clampedLimit = clampRecentDrawsLimit(options?.limit);

  try {
    const draws = await unstable_cache(
      async () => fetchRecentDrawsSummaryStrict(normalizedProvince, clampedLimit),
      ["dashboard-recent-draws-v1", table, normalizedProvince ?? "ALL", String(clampedLimit)],
      { revalidate: DRAW_FIRST_PAGE_REVALIDATE_SEC }
    )();
    return { draws };
  } catch (err) {
    console.error("[getSupabaseRecentDrawsSummary]", err);
    return {
      error: err instanceof Error ? err.message : "Failed to load recent draws.",
    };
  }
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

export type SupabaseDrawFilterOptionsResult = {
  programNames?: string[];
  categories?: string[];
  categoriesByProgram?: Record<string, string[]>;
  error?: string;
};

type DrawFilterOptionsData = {
  programNames: string[];
  categories: string[];
  categoriesByProgram: Record<string, string[]>;
};

function buildFilterOptionsFromPairs(
  pairs: Array<{ programName: string; category: string }>
): DrawFilterOptionsData {
  const programSet = new Set<string>();
  const categorySet = new Set<string>();
  const categoriesByProgramSets = new Map<string, Set<string>>();

  for (const pair of pairs) {
    const programName = pair.programName.trim();
    const category = pair.category.trim();

    if (programName) {
      programSet.add(programName);
      if (!categoriesByProgramSets.has(programName)) {
        categoriesByProgramSets.set(programName, new Set<string>());
      }
    }
    if (category) {
      categorySet.add(category);
    }
    if (programName && category) {
      categoriesByProgramSets.get(programName)!.add(category);
    }
  }

  const programNames = Array.from(programSet).sort((a, b) => a.localeCompare(b));
  const categories = Array.from(categorySet).sort((a, b) => a.localeCompare(b));
  const categoriesByProgram: Record<string, string[]> = {};

  for (const programName of programNames) {
    categoriesByProgram[programName] = Array.from(
      categoriesByProgramSets.get(programName) ?? []
    ).sort((a, b) => a.localeCompare(b));
  }

  return { programNames, categories, categoriesByProgram };
}

async function fetchDrawFilterOptionsStrict(): Promise<DrawFilterOptionsData> {
  const configError = getSupabaseConfigError();
  if (configError) {
    throw new Error(configError);
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new Error(getSupabaseConfigError() ?? "Supabase client failed.");
  }

  const table = drawsSource();
  if (!table) {
    throw new Error("SUPABASE_DRAWS_TABLE is not set.");
  }

  // Tier 1: Single-round-trip Postgres RPC
  const rpcRes = await supabase.rpc("get_draw_program_categories");
  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    const pairs = (rpcRes.data as Record<string, unknown>[]).map((row) => ({
      programName: toText(row.program_name),
      category: toText(row.category),
    }));
    return buildFilterOptionsFromPairs(pairs);
  }
  if (rpcRes.error) {
    console.warn(
      '[fetchDrawFilterOptionsStrict] RPC "get_draw_program_categories" unavailable, trying fallback:',
      rpcRes.error.message
    );
  }

  // Tier 2: Fast base-table path for draw_table_enriched_v
  if (table === "draw_table_enriched_v") {
    try {
      const fetchActiveDrawStreamIds = async (): Promise<Set<string>> => {
        const streamIds = new Set<string>();
        let scanOffset = 0;

        while (true) {
          const { data, error } = await supabase
            .from("draw_table")
            .select("stream_id")
            .order("draw_id", { ascending: true })
            .range(scanOffset, scanOffset + DISTINCT_SCAN_PAGE - 1);

          if (error) {
            throw new Error(error.message || "Failed to scan draw_table stream IDs.");
          }

          const rows = (data ?? []) as Array<{ stream_id: unknown }>;
          for (const row of rows) {
            const streamId = toText(row.stream_id);
            if (streamId) streamIds.add(streamId);
          }

          if (rows.length < DISTINCT_SCAN_PAGE) break;
          scanOffset += DISTINCT_SCAN_PAGE;
        }

        return streamIds;
      };

      const [streamsRes, programsRes, activeDrawStreamIds] = await Promise.all([
        supabase
          .from("stream")
          .select("stream_id, stream_name, program_id")
          .eq("status", "active"),
        supabase
          .from("Programs")
          .select("id, program_id, program_name")
          .order("id", { ascending: true }),
        fetchActiveDrawStreamIds(),
      ]);

      if (streamsRes.error) {
        throw new Error(streamsRes.error.message || "Failed to load active streams.");
      }
      if (programsRes.error) {
        throw new Error(programsRes.error.message || "Failed to load programs.");
      }

      const programNameById = new Map<string, string>();
      for (const row of (programsRes.data ?? []) as Array<{
        id: unknown;
        program_id: unknown;
        program_name: unknown;
      }>) {
        const programId = toText(row.program_id);
        if (programId && !programNameById.has(programId)) {
          programNameById.set(programId, toText(row.program_name));
        }
      }

      const pairs: Array<{ programName: string; category: string }> = [];
      for (const stream of (streamsRes.data ?? []) as Array<{
        stream_id: unknown;
        stream_name: unknown;
        program_id: unknown;
      }>) {
        const streamId = toText(stream.stream_id);
        if (!streamId || !activeDrawStreamIds.has(streamId)) continue;
        pairs.push({
          programName: programNameById.get(toText(stream.program_id)) ?? "",
          category: toText(stream.stream_name),
        });
      }

      return buildFilterOptionsFromPairs(pairs);
    } catch (err) {
      console.warn(
        "[fetchDrawFilterOptionsStrict] Base-table path failed, falling back to view scan:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // Tier 3: Generic fallback scan on `table`
  const pairs: Array<{ programName: string; category: string }> = [];
  let scanOffset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("program_name, category")
      .range(scanOffset, scanOffset + DISTINCT_SCAN_PAGE - 1);

    if (error) {
      throw new Error(
        error.message || `Failed to scan filter options from "${table}".`
      );
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      pairs.push({
        programName: toText(row.program_name),
        category: toText(row.category),
      });
    }

    if (rows.length < DISTINCT_SCAN_PAGE) break;
    scanOffset += DISTINCT_SCAN_PAGE;
  }

  return buildFilterOptionsFromPairs(pairs);
}

/** Combined program + category cross-filter options (cached + RPC when installed). */
export async function getSupabaseDrawFilterOptions(): Promise<SupabaseDrawFilterOptionsResult> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }

  const table = drawsSource();
  if (!table) return { error: "SUPABASE_DRAWS_TABLE is not set." };

  try {
    const options = await unstable_cache(
      fetchDrawFilterOptionsStrict,
      ["draw-filter-options-v1", table],
      { revalidate: DRAW_FILTER_REVALIDATE_SEC }
    )();
    return options;
  } catch (err) {
    console.error("[getSupabaseDrawFilterOptions]", err);
    return {
      error: err instanceof Error ? err.message : "Failed to load draw filter options.",
    };
  }
}

/** Distinct program_name values for filters (cached + RPC when installed). */
export async function getSupabaseDistinctProgramNames(): Promise<{ values?: string[]; error?: string }> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return unstable_cache(
    fetchDistinctProgramNamesUncached,
    ["draw-distinct-v2", table, "program_name"],
    { revalidate: DRAW_FILTER_REVALIDATE_SEC }
  )();
}

/** Distinct category values for filters (cached + RPC when installed). */
export async function getSupabaseDistinctCategories(): Promise<{ values?: string[]; error?: string }> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
  const table = drawsSource();
  if (!table) return { values: [], error: "SUPABASE_DRAWS_TABLE is not set." };
  return unstable_cache(fetchDistinctCategoriesUncached, ["draw-distinct-v2", table, "category"], {
    revalidate: DRAW_FILTER_REVALIDATE_SEC,
  })();
}

const MAX_DRAW_DETAIL_ROWS = 10000;

export async function getSupabaseDrawDetails(
  drawId: string
): Promise<{ details?: string; occupations?: string[]; error?: string }> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: "Supabase client failed." };

  const table = drawsSource();
  if (!table) {
    return { error: "SUPABASE_DRAWS_TABLE is not set." };
  }

  let detailsText = "";
  const occupations: string[] = [];
  const occupationSet = new Set<string>();
  let offset = 0;

  while (offset < MAX_DRAW_DETAIL_ROWS) {
    const { data, error } = await supabase
      .from(table)
      .select("details, occupation, noc_code, teer_category")
      .eq("draw_id", drawId)
      .order("noc_code", { ascending: true })
      .range(offset, offset + RAW_BATCH_SIZE - 1);

    if (error) {
      console.error("[getSupabaseDrawDetails]", error);
      return { error: "Failed to fetch draw details." };
    }

    const rows = (data ?? []) as Array<{
      details?: string | null;
      occupation: unknown;
      noc_code: unknown;
      teer_category: unknown;
    }>;

    for (const row of rows) {
      if (!detailsText) {
        const d = toText(row.details);
        if (d) detailsText = d;
      }
      const nocEntry = formatRowNocEntry(row);
      if (nocEntry && nocEntry !== UNSPECIFIED_NOC && !occupationSet.has(nocEntry)) {
        occupationSet.add(nocEntry);
        occupations.push(nocEntry);
      }
    }

    if (rows.length < RAW_BATCH_SIZE) break;
    offset += RAW_BATCH_SIZE;
  }

  return {
    details: detailsText || "No additional details available.",
    occupations,
  };
}
