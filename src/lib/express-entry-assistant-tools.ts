/**
 * Deterministic read-only tools for the Express Entry AI Assistant.
 * All queries run server-side using SUPABASE_SERVICE_ROLE_KEY.
 */

import type { HighWageTier } from "@/lib/crs";
import { embedTextWithGemini } from "@/lib/gemini-embeddings";
import {
  IRCC_HIGH_WAGE_SOURCE_URL,
  getHighWageTierForNoc,
} from "@/lib/ircc-high-wage-nocs";
import { getSupabaseServerClient } from "@/lib/supabase/server-client";

const IRCC_CATEGORY_SELECTION_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html";
const IRCC_ROUNDS_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations.html";

export type AssistantSource = {
  label: string;
  url: string;
};

export type ToolExecutionOutput = {
  data: unknown;
  sources: AssistantSource[];
};

export const TOOL_STATUS_LABELS: Record<string, string> = {
  lookup_noc_and_categories: "Checking NOC & Express Entry categories...",
  get_ee_requirements: "Checking program & category requirements...",
  get_ee_draws: "Checking Express Entry draw history...",
  search_ee_knowledge: "Searching official IRCC Express Entry guides...",
};

const VALID_PATHWAY_CODES = ["cec", "fswp", "fstp"] as const;
const VALID_STREAM_IDS = [
  "ee_cec",
  "ee_pnp",
  "ee_french",
  "ee_healthcare",
  "ee_stem",
  "ee_trade",
  "ee_transport",
  "ee_education",
  "ee_physician",
  "ee_researcher",
  "ee_senior_manager",
  "ee_military",
] as const;

const VALID_KNOWLEDGE_TOPICS = [
  "overview",
  "eligibility",
  "category_based",
  "crs",
  "draws",
  "proof_of_funds",
  "language",
  "education_eca",
  "work_experience",
  "job_offer",
  "ita_process",
  "policy_change",
  "faq",
] as const;

export const EXPRESS_ENTRY_TOOLS = [
  {
    name: "lookup_noc_and_categories",
    description:
      "Look up a 5-digit NOC 2021 code or occupation title to check TEER, active and historically removed Express Entry category-based selection eligibility (including effective dates), and IRCC November 2026 high-wage CRS tier.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "5-digit NOC 2021 code (e.g. '41201', '31301') or occupation title/keyword (e.g. 'nurse', 'software developer', 'teaching assistant').",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_ee_requirements",
    description:
      "Fetch exact structured eligibility rules for Express Entry base programs (CEC, FSWP, FSTP) and/or active Express Entry draw streams/categories (work months, lookback window, Canadian-only requirement, language cutoffs, exclusions, and Nov 2026 updates). Omit both arrays to inspect all active pathways and streams.",
    input_schema: {
      type: "object",
      properties: {
        pathway_codes: {
          type: "array",
          items: { type: "string", enum: [...VALID_PATHWAY_CODES] },
          description: "Optional list of base Express Entry pathway codes to fetch.",
        },
        stream_ids: {
          type: "array",
          items: { type: "string", enum: [...VALID_STREAM_IDS] },
          description: "Optional list of Express Entry stream/category IDs to fetch.",
        },
      },
    },
  },
  {
    name: "get_ee_draws",
    description:
      "Query real Express Entry draw history (dates, CRS cutoff scores, invitations issued, tie-breaking rules, and deterministic min/max/avg summary stats). Use this before stating ANY draw cutoff score, date, or invitation count.",
    input_schema: {
      type: "object",
      properties: {
        stream_id: {
          type: "string",
          description:
            "Optional exact Express Entry stream_id (e.g. 'ee_cec', 'ee_healthcare', 'ee_french', 'ee_pnp', 'ee_stem', 'ee_trade', 'ee_transport', 'ee_education', 'ee_physician', 'ee_researcher', 'ee_senior_manager', 'ee_military').",
        },
        category_search: {
          type: "string",
          description:
            "Optional partial category name if stream_id is unknown (e.g. 'healthcare', 'french', 'researcher').",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          description: "Maximum number of recent draws to return (default 10, max 25).",
        },
        since_date: {
          type: "string",
          description: "Optional ISO date YYYY-MM-DD to filter draws on or after this date.",
        },
      },
    },
  },
  {
    name: "search_ee_knowledge",
    description:
      "Hybrid semantic + full-text search across curated Express Entry policy guides (Nov 2026 Labour Market Integration & high-wage tiers, LMIA removal & portal placeholder, Proof of Funds 2026 table, FSWP 67-point grid, language tests, ECA, work counting rules, tie-breaking, post-ITA eAPR, common mistakes).",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Natural-language question or keywords to search Express Entry policy guides.",
        },
        topic: {
          type: "string",
          enum: [...VALID_KNOWLEDGE_TOPICS],
          description: "Optional topic filter to narrow results.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 8,
          description: "Number of guides to return (default 4, max 8).",
        },
      },
      required: ["query"],
    },
  },
] as const;

function sanitizeSearchTerm(term: string): string {
  return term.replace(/[%(),]/g, " ").replace(/\s+/g, " ").trim();
}

function highWageTierInfo(tier: HighWageTier): {
  tier: HighWageTier;
  label: string;
  canadian_work_extra_pts: number;
  job_offer_pts: number;
} {
  switch (tier) {
    case "tier_2x":
      return {
        tier,
        label: "2x or more national median wage",
        canadian_work_extra_pts: 70,
        job_offer_pts: 100,
      };
    case "tier_1_5x":
      return {
        tier,
        label: "1.5x to <2.0x national median wage",
        canadian_work_extra_pts: 40,
        job_offer_pts: 70,
      };
    case "tier_1_3x":
      return {
        tier,
        label: "1.3x to <1.5x national median wage",
        canadian_work_extra_pts: 20,
        job_offer_pts: 50,
      };
    default:
      return {
        tier: "none",
        label: "Not on IRCC high-wage occupation list",
        canadian_work_extra_pts: 0,
        job_offer_pts: 0,
      };
  }
}

function sourceLabelFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const segment = u.pathname.split("/").filter(Boolean).pop()?.replace(/\.html$/i, "") ?? "";
    const labelMap: Record<string, string> = {
      "express-entry": "IRCC — Express Entry",
      "canadian-experience-class": "IRCC — Canadian Experience Class (CEC)",
      "federal-skilled-workers": "IRCC — Federal Skilled Worker Program (FSWP)",
      "federal-skilled-trades": "IRCC — Federal Skilled Trades Program (FSTP)",
      "category-based-selection": "IRCC — Category-Based Selection",
      "rounds-invitations": "IRCC — Rounds of Invitations",
      "crs-criteria": "IRCC — CRS Criteria",
      "high-wage": "IRCC — High-Wage Occupation List",
      "proof-funds": "IRCC — Proof of Funds",
      "language-test": "IRCC — Language Tests",
      "education-assessment": "IRCC — Educational Credential Assessment (ECA)",
      "offer-employment": "IRCC — Job Offers & Employment",
      "proof-work-experience": "IRCC — Proof of Work Experience",
      "apply-permanent-residence": "IRCC — Apply for PR (Post-ITA)",
    };
    if (labelMap[segment]) return labelMap[segment]!;
    if (segment) {
      return `IRCC — ${segment
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")}`;
    }
    return "IRCC — Canada.ca";
  } catch {
    return "IRCC — Canada.ca";
  }
}

function parseNumericValue(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[,\s]+/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function getSupabaseOrThrow() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    throw new Error("Supabase server client is not configured.");
  }
  return supabase;
}

// ─── Tool 1: lookup_noc_and_categories ───────────────────────────────────────

type CategoryOccRow = {
  category_id: string;
  category_name: string | null;
  noc_code: string | null;
  occupation: string | null;
  teer_category: string | null;
  effective_from: string;
  effective_to: string | null;
};

type NocDataRow = {
  noc_code: string | null;
  job_title: string | null;
  teer: string | null;
  class_definition: string | null;
  employment_requirements: string | null;
};

async function runLookupNocAndCategories(
  rawInput: Record<string, unknown>
): Promise<ToolExecutionOutput> {
  const rawQuery = typeof rawInput.query === "string" ? rawInput.query : "";
  const cleaned = sanitizeSearchTerm(rawQuery);
  if (!cleaned) {
    return {
      data: { error: "Please provide a 5-digit NOC code or occupation title." },
      sources: [],
    };
  }

  const supabase = getSupabaseOrThrow();
  const codeMatch = cleaned.match(/\b(\d{5})\b/);

  let catRows: CategoryOccRow[] = [];
  let nocRows: NocDataRow[] = [];

  if (codeMatch?.[1]) {
    const nocCode = codeMatch[1];
    const [catRes, nocRes] = await Promise.all([
      supabase
        .from("category_occupations")
        .select(
          "category_id, category_name, noc_code, occupation, teer_category, effective_from, effective_to"
        )
        .eq("noc_code", nocCode)
        .order("category_id", { ascending: true })
        .order("effective_from", { ascending: false })
        .limit(80),
      supabase
        .from("noc_data")
        .select("noc_code, job_title, teer, class_definition, employment_requirements")
        .eq("noc_code", nocCode)
        .limit(5),
    ]);

    if (catRes.error) throw new Error(`category_occupations query failed: ${catRes.error.message}`);
    if (nocRes.error) throw new Error(`noc_data query failed: ${nocRes.error.message}`);
    catRows = (catRes.data ?? []) as CategoryOccRow[];
    nocRows = (nocRes.data ?? []) as NocDataRow[];
  } else {
    const pattern = `%${cleaned}%`;
    const [catRes, nocRes] = await Promise.all([
      supabase
        .from("category_occupations")
        .select(
          "category_id, category_name, noc_code, occupation, teer_category, effective_from, effective_to"
        )
        .ilike("occupation", pattern)
        .order("effective_to", { ascending: true, nullsFirst: true })
        .order("noc_code", { ascending: true })
        .limit(60),
      supabase
        .from("noc_data")
        .select("noc_code, job_title, teer, class_definition, employment_requirements")
        .or(`job_title.ilike.${pattern},example_titles.ilike.${pattern}`)
        .limit(10),
    ]);

    if (catRes.error) throw new Error(`category_occupations query failed: ${catRes.error.message}`);
    if (nocRes.error) throw new Error(`noc_data query failed: ${nocRes.error.message}`);
    catRows = (catRes.data ?? []) as CategoryOccRow[];
    nocRows = (nocRes.data ?? []) as NocDataRow[];

    // If keyword search found NOCs in noc_data not in catRows, fetch their category rows too
    const foundNocCodes = [
      ...new Set(nocRows.map((r) => (r.noc_code ?? "").trim()).filter(Boolean)),
    ];
    const existingCatCodes = new Set(catRows.map((r) => (r.noc_code ?? "").trim()));
    const missingCodes = foundNocCodes.filter((c) => !existingCatCodes.has(c));
    if (missingCodes.length > 0) {
      const extraCatRes = await supabase
        .from("category_occupations")
        .select(
          "category_id, category_name, noc_code, occupation, teer_category, effective_from, effective_to"
        )
        .in("noc_code", missingCodes)
        .order("effective_to", { ascending: true, nullsFirst: true })
        .limit(100);
      if (!extraCatRes.error && extraCatRes.data) {
        catRows = [...catRows, ...(extraCatRes.data as CategoryOccRow[])];
      }
    }
  }

  type GroupedNoc = {
    noc_code: string;
    title: string;
    teer: string | null;
    class_definition: string | null;
    employment_requirements: string | null;
    high_wage: ReturnType<typeof highWageTierInfo>;
    active_categories: Array<{
      category_id: string;
      category_name: string;
      effective_from: string;
    }>;
    removed_categories: Array<{
      category_id: string;
      category_name: string;
      effective_from: string;
      effective_to: string;
    }>;
  };

  const map = new Map<string, GroupedNoc>();

  const ensureEntry = (code: string, fallbackTitle?: string | null, fallbackTeer?: string | null) => {
    let entry = map.get(code);
    if (!entry) {
      const tier = getHighWageTierForNoc(code);
      entry = {
        noc_code: code,
        title: (fallbackTitle ?? "").trim(),
        teer: fallbackTeer ?? null,
        class_definition: null,
        employment_requirements: null,
        high_wage: highWageTierInfo(tier),
        active_categories: [],
        removed_categories: [],
      };
      map.set(code, entry);
    }
    return entry;
  };

  for (const row of nocRows) {
    const code = (row.noc_code ?? "").trim();
    if (!code) continue;
    const entry = ensureEntry(code, row.job_title, row.teer);
    if (row.job_title?.trim()) entry.title = row.job_title.trim();
    if (row.teer !== null && row.teer !== undefined) entry.teer = String(row.teer).trim();
    if (row.class_definition?.trim()) entry.class_definition = row.class_definition.trim().slice(0, 400);
    if (row.employment_requirements?.trim()) {
      entry.employment_requirements = row.employment_requirements.trim().slice(0, 350);
    }
  }

  for (const row of catRows) {
    const code = (row.noc_code ?? "").trim();
    if (!code) continue;
    const entry = ensureEntry(code, row.occupation, row.teer_category);
    if (!entry.title && row.occupation?.trim()) entry.title = row.occupation.trim();
    if (!entry.teer && row.teer_category?.trim()) entry.teer = row.teer_category.trim();

    const catName = (row.category_name ?? row.category_id).trim();
    if (!row.effective_to) {
      if (!entry.active_categories.some((c) => c.category_id === row.category_id)) {
        entry.active_categories.push({
          category_id: row.category_id,
          category_name: catName,
          effective_from: row.effective_from,
        });
      }
    } else {
      const alreadyActive = entry.active_categories.some((c) => c.category_id === row.category_id);
      const alreadyRemoved = entry.removed_categories.some(
        (c) => c.category_id === row.category_id && c.effective_to === row.effective_to
      );
      if (!alreadyActive && !alreadyRemoved) {
        entry.removed_categories.push({
          category_id: row.category_id,
          category_name: catName,
          effective_from: row.effective_from,
          effective_to: row.effective_to,
        });
      }
    }
  }

  const results = Array.from(map.values()).slice(0, 10);
  const sources: AssistantSource[] = [
    { label: "IRCC — Category-Based Selection", url: IRCC_CATEGORY_SELECTION_URL },
  ];
  if (results.some((r) => r.high_wage.tier !== "none")) {
    sources.push({
      label: "IRCC — High-Wage Occupation List",
      url: IRCC_HIGH_WAGE_SOURCE_URL,
    });
  }

  return {
    data: {
      query: cleaned,
      match_count: results.length,
      note: "High-wage tier bonus points apply to the higher of Canadian skilled work experience (12+ months) or a qualifying high-wage job offer under Labour Market Integration (never both combined).",
      matches: results,
    },
    sources,
  };
}

// ─── Tool 2: get_ee_requirements ─────────────────────────────────────────────

async function runGetEeRequirements(
  rawInput: Record<string, unknown>
): Promise<ToolExecutionOutput> {
  const supabase = getSupabaseOrThrow();
  const pathwayCodes = Array.isArray(rawInput.pathway_codes)
    ? rawInput.pathway_codes.filter(
        (v): v is string => typeof v === "string" && v.trim().length > 0
      )
    : [];
  const streamIds = Array.isArray(rawInput.stream_ids)
    ? rawInput.stream_ids.filter(
        (v): v is string => typeof v === "string" && v.trim().length > 0
      )
    : [];

  const fetchAll = pathwayCodes.length === 0 && streamIds.length === 0;
  const shouldFetchPathways = fetchAll || pathwayCodes.length > 0;
  const shouldFetchStreams = fetchAll || streamIds.length > 0;

  let pathways: Array<Record<string, unknown>> = [];
  let streams: Array<Record<string, unknown>> = [];

  if (shouldFetchPathways) {
    let q = supabase
      .from("program_pathway_rules")
      .select(
        "pathway_code, pathway_name, min_work_months, min_work_hours, work_lookback_years, continuous_required, canadian_work_required, eligible_teers, language_rules, education_rule, job_offer_rule, proof_of_funds_rule, selection_factor_rule, exclusions, extra_rules, summary_md, source_url, effective_from, last_verified_at"
      )
      .eq("program_id", "program_1")
      .is("effective_to", null)
      .order("pathway_code", { ascending: true });
    if (pathwayCodes.length > 0) {
      q = q.in("pathway_code", pathwayCodes);
    }
    const { data, error } = await q;
    if (error) throw new Error(`program_pathway_rules query failed: ${error.message}`);
    pathways = (data ?? []) as Array<Record<string, unknown>>;
  }

  if (shouldFetchStreams) {
    let q = supabase
      .from("stream_requirements")
      .select(
        "stream_id, stream_name, selection_type, requires_base_ee_program, eligible_base_pathways, min_work_months, work_lookback_years, canadian_work_only, continuous_required, single_occupation_required, uses_category_occupations_table, language_override, extra_conditions, summary_md, source_url, effective_from, last_verified_at"
      )
      .eq("program_id", "program_1")
      .is("effective_to", null)
      .order("stream_id", { ascending: true });
    if (streamIds.length > 0) {
      q = q.in("stream_id", streamIds);
    }
    const { data, error } = await q;
    if (error) throw new Error(`stream_requirements query failed: ${error.message}`);
    streams = (data ?? []) as Array<Record<string, unknown>>;
  }

  const seenUrls = new Set<string>();
  const sources: AssistantSource[] = [];
  for (const row of [...pathways, ...streams]) {
    const url = typeof row.source_url === "string" ? row.source_url.trim() : "";
    if (url && !seenUrls.has(url)) {
      seenUrls.add(url);
      sources.push({ label: sourceLabelFromUrl(url), url });
    }
  }

  return {
    data: {
      pathways,
      streams,
    },
    sources,
  };
}

// ─── Tool 3: get_ee_draws ────────────────────────────────────────────────────

type StreamRow = {
  stream_id: string;
  stream_name: string | null;
  status: string | null;
};

type DrawRow = {
  ircc_draw_n: number | null;
  draw_date: string | null;
  stream_id: string | null;
  score_cutoff: string | null;
  invitations: string | null;
  tie_breaking_time: string | null;
  other_details: string | null;
  Link: string | null;
};

async function runGetEeDraws(
  rawInput: Record<string, unknown>
): Promise<ToolExecutionOutput> {
  const supabase = getSupabaseOrThrow();
  const requestedStreamId =
    typeof rawInput.stream_id === "string" ? rawInput.stream_id.trim() : "";
  const categorySearch =
    typeof rawInput.category_search === "string"
      ? rawInput.category_search.trim().toLowerCase()
      : "";
  const limit = clampInt(rawInput.limit, 10, 1, 25);
  const sinceDate =
    typeof rawInput.since_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawInput.since_date.trim())
      ? rawInput.since_date.trim()
      : null;

  const { data: streamData, error: streamError } = await supabase
    .from("stream")
    .select("stream_id, stream_name, status")
    .eq("program_id", "program_1");

  if (streamError) throw new Error(`stream query failed: ${streamError.message}`);
  const allStreams = (streamData ?? []) as StreamRow[];
  const streamMap = new Map<string, StreamRow>();
  for (const s of allStreams) {
    streamMap.set(s.stream_id, s);
  }

  let targetStreamIds: string[] = [];
  if (requestedStreamId) {
    targetStreamIds = [requestedStreamId];
  } else if (categorySearch) {
    targetStreamIds = allStreams
      .filter((s) => {
        const name = (s.stream_name ?? "").toLowerCase();
        const id = s.stream_id.toLowerCase();
        return name.includes(categorySearch) || id.includes(categorySearch);
      })
      .map((s) => s.stream_id);
  } else {
    targetStreamIds = allStreams.map((s) => s.stream_id);
  }

  if (targetStreamIds.length === 0) {
    return {
      data: {
        message: `No Express Entry draw stream matched "${requestedStreamId || categorySearch}".`,
        available_streams: allStreams.map((s) => ({
          stream_id: s.stream_id,
          stream_name: s.stream_name,
          status: s.status,
        })),
        draws: [],
      },
      sources: [{ label: "IRCC — Rounds of Invitations", url: IRCC_ROUNDS_URL }],
    };
  }

  let q = supabase
    .from("draw_table")
    .select(
      "ircc_draw_n, draw_date, stream_id, score_cutoff, invitations, tie_breaking_time, other_details, Link"
    )
    .in("stream_id", targetStreamIds)
    .order("draw_date", { ascending: false })
    .order("ircc_draw_n", { ascending: false })
    .limit(limit);

  if (sinceDate) {
    q = q.gte("draw_date", sinceDate);
  }

  const { data: drawData, error: drawError } = await q;
  if (drawError) throw new Error(`draw_table query failed: ${drawError.message}`);

  const rows = (drawData ?? []) as DrawRow[];
  const cutoffs: number[] = [];
  let totalInvitations = 0;

  const draws = rows.map((r) => {
    const cutoffNum = parseNumericValue(r.score_cutoff);
    const invitesNum = parseNumericValue(r.invitations);
    if (cutoffNum !== null) cutoffs.push(cutoffNum);
    if (invitesNum !== null) totalInvitations += invitesNum;
    const stream = r.stream_id ? streamMap.get(r.stream_id) : undefined;
    return {
      draw_number: r.ircc_draw_n,
      draw_date: r.draw_date,
      stream_id: r.stream_id,
      category: stream?.stream_name ?? r.stream_id,
      score_cutoff: cutoffNum ?? r.score_cutoff,
      invitations: invitesNum ?? r.invitations,
      tie_breaking_time: r.tie_breaking_time,
      details: r.other_details,
      official_url: r.Link || IRCC_ROUNDS_URL,
    };
  });

  const minCutoff = cutoffs.length > 0 ? Math.min(...cutoffs) : null;
  const maxCutoff = cutoffs.length > 0 ? Math.max(...cutoffs) : null;
  const avgCutoff =
    cutoffs.length > 0
      ? Math.round((cutoffs.reduce((a, b) => a + b, 0) / cutoffs.length) * 10) / 10
      : null;

  return {
    data: {
      summary: {
        count_returned: draws.length,
        latest_date: draws[0]?.draw_date ?? null,
        latest_cutoff: draws[0]?.score_cutoff ?? null,
        min_cutoff: minCutoff,
        max_cutoff: maxCutoff,
        avg_cutoff: avgCutoff,
        total_invitations: totalInvitations,
      },
      draws,
    },
    sources: [{ label: "IRCC — Rounds of Invitations", url: IRCC_ROUNDS_URL }],
  };
}

// ─── Tool 4: search_ee_knowledge ─────────────────────────────────────────────

type MatchedDocRow = {
  slug: string;
  topic: string;
  title: string;
  content_md: string;
  source_url: string;
  effective_from: string;
  last_verified_at: string;
  semantic_similarity: number;
  keyword_rank: number;
  combined_score: number;
};

async function runSearchEeKnowledge(
  rawInput: Record<string, unknown>
): Promise<ToolExecutionOutput> {
  const query = typeof rawInput.query === "string" ? rawInput.query.trim() : "";
  if (!query) {
    return {
      data: { error: "Please provide a search query." },
      sources: [],
    };
  }
  const topic =
    typeof rawInput.topic === "string" && rawInput.topic.trim().length > 0
      ? rawInput.topic.trim()
      : null;
  const limit = clampInt(rawInput.limit, 4, 1, 8);

  const supabase = getSupabaseOrThrow();

  let queryEmbedding: number[] | null = null;
  try {
    queryEmbedding = await embedTextWithGemini(query, { taskType: "RETRIEVAL_QUERY" });
  } catch (err) {
    console.warn(
      "[express-entry-assistant-tools] Gemini query embedding failed; using keyword fallback:",
      err instanceof Error ? err.message : String(err)
    );
    queryEmbedding = null;
  }

  const { data, error } = await supabase.rpc("match_immigration_knowledge", {
    query_embedding: queryEmbedding,
    query_text: query,
    filter_program_id: "program_1",
    filter_topic: topic,
    match_threshold: 0.3,
    match_count: limit,
  });

  if (error) {
    throw new Error(`match_immigration_knowledge failed: ${error.message}`);
  }

  const rows = (data ?? []) as MatchedDocRow[];
  const seenUrls = new Set<string>();
  const sources: AssistantSource[] = [];
  for (const row of rows) {
    if (row.source_url && !seenUrls.has(row.source_url)) {
      seenUrls.add(row.source_url);
      sources.push({
        label: sourceLabelFromUrl(row.source_url),
        url: row.source_url,
      });
    }
  }

  return {
    data: {
      search_mode: queryEmbedding ? "hybrid_semantic_keyword" : "keyword_fallback",
      count: rows.length,
      guides: rows.map((r) => ({
        slug: r.slug,
        topic: r.topic,
        title: r.title,
        content_md: r.content_md,
        source_url: r.source_url,
        effective_from: r.effective_from,
        last_verified_at: r.last_verified_at,
        relevance: Math.round(r.combined_score * 1000) / 1000,
      })),
    },
    sources,
  };
}

// ─── Dispatcher ──────────────────────────────────────────────────────────────

export async function executeExpressEntryTool(
  name: string,
  rawInput: Record<string, unknown>
): Promise<ToolExecutionOutput> {
  switch (name) {
    case "lookup_noc_and_categories":
      return runLookupNocAndCategories(rawInput);
    case "get_ee_requirements":
      return runGetEeRequirements(rawInput);
    case "get_ee_draws":
      return runGetEeDraws(rawInput);
    case "search_ee_knowledge":
      return runSearchEeKnowledge(rawInput);
    default:
      return {
        data: { error: `Unknown tool: ${name}` },
        sources: [],
      };
  }
}
