"use server";

import { unstable_cache } from "next/cache";
import type {
  ProgramBrowseRow,
  ProgramBrowseFilters,
  ProgramBrowseSearchResult,
  ProgramEligibilityRow,
  ProgramFinderFilterOptions,
  ProgramFinderFilters,
  ProgramFinderSearchResult,
  ProgramFilterOption,
} from "@/lib/program-finder-types";
import { getSupabaseConfigError, getSupabaseServerClient } from "@/lib/supabase/server-client";
import { AuthError, requireAuth } from "@/lib/auth-server";

const PAGE_SIZE = 1000;
const FILTER_REVALIDATE_SEC = 300;

const SELECT_COLUMNS =
  "stream_id, program_id, stream_name, program_requirements, category_id, category_name, noc_code, occupation, teer_category, program_name, program_pathway, main_requirements, work_experience, language_requirement, job_offer_required, other";

const SELECT_COLUMNS_MINIMAL =
  "stream_id, program_id, stream_name, program_requirements, category_id, category_name, noc_code, occupation, teer_category";

const BROWSE_SELECT_COLUMNS =
  "stream_id, program_id, stream_name, program_name, program_requirement";

type DbEligibilityRow = {
  stream_id: unknown;
  program_id: unknown;
  stream_name: unknown;
  program_requirements: unknown;
  category_id: unknown;
  category_name: unknown;
  noc_code: unknown;
  occupation: unknown;
  teer_category: unknown;
  program_name?: unknown;
  program_pathway?: unknown;
  main_requirements?: unknown;
  work_experience?: unknown;
  language_requirement?: unknown;
  job_offer_required?: unknown;
  other?: unknown;
};

type DbBrowseRow = {
  stream_id: unknown;
  program_id: unknown;
  stream_name: unknown;
  program_name?: unknown;
  program_requirement?: unknown;
};

function programFinderSource(): string {
  const raw = process.env.SUPABASE_PROGRAM_FINDER_VIEW?.trim();
  if (!raw) return "program_eligibility_v";
  const cleaned = raw.replace(/^['"]|['"]$/g, "").trim();
  return cleaned.length > 0 ? cleaned : "program_eligibility_v";
}

function programBrowseSource(): string {
  const raw =
    process.env.SUPABASE_PROGRAM_BROWSE_TABLE?.trim() ||
    process.env.SUPABASE_PROGRAM_BROWSE_VIEW?.trim();
  if (!raw) return "stream";
  const cleaned = raw.replace(/^['"]|['"]$/g, "").trim();
  return cleaned.length > 0 ? cleaned : "stream";
}

function programsTable(): string {
  return process.env.SUPABASE_PROGRAMS_TABLE?.trim() || "Programs";
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return String(value);
}

function toNullableText(value: unknown): string | null {
  const t = toText(value);
  return t || null;
}

function mapRow(row: DbEligibilityRow, programNameLookup?: Map<string, string>): ProgramEligibilityRow {
  const programId = toText(row.program_id);
  return {
    stream_id: toText(row.stream_id),
    program_id: programId,
    stream_name: toText(row.stream_name),
    program_requirements: toNullableText(row.program_requirements),
    category_id: toText(row.category_id),
    category_name: toText(row.category_name),
    noc_code: toText(row.noc_code),
    occupation: toText(row.occupation),
    teer_category: toText(row.teer_category),
    program_name: toText(row.program_name) || programNameLookup?.get(programId) || programId,
    program_pathway: toNullableText(row.program_pathway),
    main_requirements: toNullableText(row.main_requirements),
    work_experience: toNullableText(row.work_experience),
    language_requirement: toNullableText(row.language_requirement),
    job_offer_required: toNullableText(row.job_offer_required),
    other: toNullableText(row.other),
  };
}

function mapBrowseRow(row: DbBrowseRow, programNameLookup?: Map<string, string>): ProgramBrowseRow {
  const programId = toText(row.program_id);
  return {
    stream_id: toText(row.stream_id),
    program_id: programId,
    stream_name: toText(row.stream_name),
    program_name: toText(row.program_name) || programNameLookup?.get(programId) || programId,
    program_requirement: toNullableText(row.program_requirement),
  };
}

function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%(),]/g, " ").replace(/\s+/g, " ").trim();
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function normalizeFilterValue(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function isAllFilter(value?: string): boolean {
  return !value || value === "All" || value === "all";
}

function isMissingColumnError(message: string): boolean {
  return message.includes("does not exist") || message.includes("42703");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyCommonFilters(q: any, filters?: ProgramFinderFilters) {
  if (!isAllFilter(filters?.programId)) {
    q = q.eq("program_id", normalizeFilterValue(filters!.programId!));
  }
  if (!isAllFilter(filters?.streamName)) {
    q = q.eq("stream_name", normalizeFilterValue(filters!.streamName!));
  }
  if (!isAllFilter(filters?.categoryName)) {
    q = q.eq("category_name", normalizeFilterValue(filters!.categoryName!));
  }
  return q;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyBrowseFilters(q: any, filters?: ProgramBrowseFilters) {
  if (!isAllFilter(filters?.programId)) {
    q = q.eq("program_id", normalizeFilterValue(filters!.programId!));
  }
  if (!isAllFilter(filters?.streamName)) {
    q = q.eq("stream_name", normalizeFilterValue(filters!.streamName!));
  }
  return q;
}

async function fetchProgramsLookup(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const supabase = getSupabaseServerClient();
  if (!supabase) return map;

  const table = programsTable();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("program_id, program_name")
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      console.warn("[program-finder] programs lookup:", error.message);
      return map;
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      const id = toText(row.program_id);
      const name = toText(row.program_name);
      if (id) map.set(id, name || id);
    }

    if (rows.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return map;
}

async function runEligibilityQuery(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  apply: (
    table: string,
    supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
    selectColumns: string
  ) => any
): Promise<ProgramFinderSearchResult> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: getSupabaseConfigError() ?? "Supabase client failed." };

  const table = programFinderSource();
  const programNameLookup = await fetchProgramsLookup();

  let { data, error } = await apply(table, supabase, SELECT_COLUMNS);

  if (error && isMissingColumnError(error.message)) {
    console.warn("[program-finder] falling back to minimal view columns:", error.message);
    ({ data, error } = await apply(table, supabase, SELECT_COLUMNS_MINIMAL));
  }

  if (error) {
    console.error("[program-finder]", error);
    const msg = error.message || "Failed to load program eligibility data.";
    if (isMissingColumnError(msg)) {
      return {
        error:
          "The program_eligibility_v view is missing columns. Re-run the updated view SQL in Supabase, then reload the API schema (Settings → API → Reload schema).",
      };
    }
    return { error: msg };
  }

  return { rows: ((data ?? []) as DbEligibilityRow[]).map((r) => mapRow(r, programNameLookup)) };
}

async function runBrowseQuery(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  apply: (
    table: string,
    supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>
  ) => any
): Promise<ProgramBrowseSearchResult> {
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const supabase = getSupabaseServerClient();
  if (!supabase) return { error: getSupabaseConfigError() ?? "Supabase client failed." };

  const table = programBrowseSource();
  const programNameLookup = await fetchProgramsLookup();

  const { data, error } = await apply(table, supabase);

  if (error) {
    console.error("[program-finder browse]", error);
    const msg = error.message || "Failed to load program browse data.";
    if (isMissingColumnError(msg)) {
      return {
        error:
          "The stream table is missing columns. Ensure stream has stream_id, program_id, stream_name, program_name, and program_requirement, then reload the API schema (Settings → API → Reload schema).",
      };
    }
    return { error: msg };
  }

  return {
    rows: ((data ?? []) as DbBrowseRow[]).map((r) => mapBrowseRow(r, programNameLookup)),
  };
}

async function fetchDistinctFromTable(
  table: string,
  column: string
): Promise<string[]> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return [];

  const set = new Set<string>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      console.warn(`[program-finder] distinct ${table}.${column}:`, error.message);
      return [];
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      const v = toText(row[column]);
      if (v) set.add(v);
    }

    if (rows.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

async function fetchProgramFilterOptions(): Promise<ProgramFilterOption[]> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return [];

  const table = programsTable();
  const byId = new Map<string, string>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("program_id, program_name")
      .order("program_name", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      console.warn("[program-finder] program filter options:", error.message);
      return [];
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    for (const row of rows) {
      const id = toText(row.program_id);
      const name = toText(row.program_name);
      if (id) byId.set(id, name || id);
    }

    if (rows.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return Array.from(byId.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function fetchFilterOptionsUncached(): Promise<ProgramFinderFilterOptions> {
  const [programs, streamNames, categoryNames] = await Promise.all([
    fetchProgramFilterOptions(),
    fetchDistinctFromTable("stream", "stream_name"),
    fetchDistinctFromTable("category_occupations", "category_name"),
  ]);
  return { programs, streamNames, categoryNames };
}

export async function getProgramFinderFilterOptions(): Promise<{
  options?: ProgramFinderFilterOptions;
  error?: string;
}> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
  const configError = getSupabaseConfigError();
  if (configError) return { error: configError };

  const table = programFinderSource();
  const options = await unstable_cache(
    fetchFilterOptionsUncached,
    ["program-finder-filters-v2", table, programsTable()],
    { revalidate: FILTER_REVALIDATE_SEC }
  )();

  const hasAny =
    options.programs.length > 0 ||
    options.streamNames.length > 0 ||
    options.categoryNames.length > 0;

  if (!hasAny) {
    return {
      options,
      error:
        "Could not load filter options. Check that Programs, stream, and category_occupations tables are accessible.",
    };
  }

  return { options };
}

/** NOC-first: search by occupation title or NOC code. */
export async function searchProgramsByOccupation(
  searchTerm: string,
  filters?: ProgramFinderFilters
): Promise<ProgramFinderSearchResult> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { rows: [], error: e.message };
    throw e;
  }
  const term = sanitizeSearchTerm(searchTerm);
  if (!term) return { rows: [] };

  const digits = digitsOnly(term);

  return runEligibilityQuery((table, supabase, selectColumns) => {
    let q = supabase
      .from(table)
      .select(selectColumns)
      .order("program_id", { ascending: true })
      .order("stream_name", { ascending: true })
      .order("occupation", { ascending: true })
      .limit(PAGE_SIZE);

    if (digits.length > 0) {
      q = q.or(`noc_code.ilike.%${term}%,occupation.ilike.%${term}%,noc_code.ilike.%${digits}%`);
    } else {
      q = q.or(`noc_code.ilike.%${term}%,occupation.ilike.%${term}%`);
    }

    return applyCommonFilters(q, filters);
  });
}

/** Program-first: browse by program / stream filters and optional text search. */
export async function browseProgramEligibility(
  searchTerm?: string,
  filters?: ProgramBrowseFilters
): Promise<ProgramBrowseSearchResult> {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof AuthError) return { rows: [], error: e.message };
    throw e;
  }
  const term = sanitizeSearchTerm(searchTerm ?? "");

  return runBrowseQuery((table, supabase) => {
    let q = supabase
      .from(table)
      .select(BROWSE_SELECT_COLUMNS)
      .order("program_id", { ascending: true })
      .order("stream_name", { ascending: true })
      .limit(PAGE_SIZE);

    q = applyBrowseFilters(q, filters);

    if (term) {
      q = q.or(
        `program_name.ilike.%${term}%,stream_name.ilike.%${term}%,program_id.ilike.%${term}%`
      );
    }

    return q;
  });
}
