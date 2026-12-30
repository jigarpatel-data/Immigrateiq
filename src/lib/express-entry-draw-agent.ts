import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { callAnthropic, parseJsonObject } from "@/lib/anthropic-client";
import {
  getSupabaseConfigError,
  getSupabaseServerClient,
} from "@/lib/supabase/server-client";

export const IRCC_ROUNDS_PAGE_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations.html";
export const IRCC_ROUNDS_JSON_FALLBACK_URL =
  "https://www.canada.ca/content/dam/ircc/documents/json/ee_rounds_123_en.json";
export const EXPRESS_ENTRY_PROGRAM_ID = "program_1";
export const EXPRESS_ENTRY_PROGRAM_NAME = "Express Entry";

const DRAW_FETCH_TIMEOUT_MS = 20_000;
const DRAW_BATCH_SIZE = 50;
const EXISTING_SCAN_PAGE_SIZE = 1000;
const USER_AGENT =
  "Mozilla/5.0 (compatible; ImmigrateIQ-DrawSyncAgent/1.0; +https://github.com/jigarpatel-data/Immigrateiq)";

export interface NormalizedIrccRound {
  drawNumberRaw: string;
  drawNumberInt: number;
  isSuffixed: boolean;
  drawDate: string;
  drawName: string;
  scoreCutoff: string;
  invitations: string;
  tieBreakingTime: string | null;
  rankNeeded: string;
  otherDetails: string;
  link: string;
  eligiblePrograms: string;
}

export interface ExistingStreamRow {
  id?: number | null;
  stream_id: string;
  program_id: string | null;
  program_name: string | null;
  stream_name: string | null;
  type: string | null;
  program_requirement: string | null;
}

export interface CreatedStreamSummary {
  streamId: string;
  streamName: string;
  drawNameTrigger: string;
  source: "canonical" | "ai_anthropic" | "ai_openai" | "fallback";
  reason: string;
}

export interface InsertedDrawSummary {
  drawNumberRaw: string;
  drawDate: string;
  streamId: string;
  scoreCutoff: string;
  invitations: string;
  irccDrawN: number | null;
  link: string;
}

export interface SyncExpressEntryOptions {
  dryRun?: boolean;
  respectTorontoWindow?: boolean;
  minDrawNumber?: number;
  repairExisting?: boolean;
  now?: Date;
}

export interface SyncExpressEntryResult {
  ok: boolean;
  checkedAt: string;
  dryRun: boolean;
  jsonUrlUsed: string | null;
  torontoWindow: {
    inWindow: boolean;
    torontoWeekday: string;
    torontoHour: number;
    torontoTimestamp: string;
  };
  skippedReason?: string;
  totalFetched: number;
  consideredCount: number;
  alreadyExisting: number;
  insertedCount: number;
  repairedCount: number;
  createdStreams: CreatedStreamSummary[];
  insertedDraws: InsertedDrawSummary[];
  warnings: string[];
  errors: string[];
}

const RawIrccRoundSchema = z.object({
  drawNumber: z.union([z.string(), z.number()]),
  drawDate: z.string(),
  drawName: z.string(),
  drawSize: z.union([z.string(), z.number()]),
  drawCRS: z.union([z.string(), z.number()]),
  drawCutOff: z.string().optional().nullable(),
  drawNumberURL: z.string().optional().nullable(),
  DrawText1: z.string().optional().nullable(),
  mitext: z.string().optional().nullable(),
  drawText2: z.string().optional().nullable(),
});

const RawIrccFeedSchema = z.object({
  rounds: z.array(z.unknown()),
});

const AiStreamDecisionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("match"),
    stream_id: z.string().min(1),
    reason: z.string().min(1),
  }),
  z.object({
    action: z.literal("create"),
    stream_id: z.string().min(1),
    stream_name: z.string().min(2).max(120),
    program_requirement: z.string().max(500).default(""),
    reason: z.string().min(1),
  }),
]);

type ExistingDrawRow = {
  draw_id: string;
  draw_date: string | null;
  stream_id: string | null;
  score_cutoff: string | null;
  invitations: string | null;
  tie_breaking_time: string | null;
  rank_needed: string | null;
  ircc_draw_n: number | null;
  other_details: string | null;
  Link: string | null;
};

type CanonicalStreamRule = {
  test: RegExp;
  stream_id: string;
  stream_name: string;
  program_requirement: string;
};

/**
 * Note: "Federal Skilled Trades" must be checked BEFORE the generic "trades?" rule
 * so historical FST rounds map to `ee_fst` instead of `ee_trade`.
 */
const CANONICAL_STREAM_RULES: CanonicalStreamRule[] = [
  {
    test: /canadian experience class/i,
    stream_id: "ee_cec",
    stream_name: "Canadian Experience Class",
    program_requirement: "Canadian Experience Class (CEC)",
  },
  {
    test: /provincial nominee program/i,
    stream_id: "ee_pnp",
    stream_name: "Provincial Nominee Program",
    program_requirement: "Provincial Nominee Program (PNP)",
  },
  {
    test: /french/i,
    stream_id: "ee_french",
    stream_name: "French-Language proficiency",
    program_requirement: "French-language proficiency category-based selection",
  },
  {
    test: /healthcare/i,
    stream_id: "ee_healthcare",
    stream_name: "Healthcare and social services occupations",
    program_requirement:
      "Healthcare and social services occupations category-based selection",
  },
  {
    test: /\bstem\b|science,?\s*technology/i,
    stream_id: "ee_stem",
    stream_name: "Science, Technology, Engineering and Math (STEM)",
    program_requirement: "STEM occupations category-based selection",
  },
  {
    test: /federal skilled trades/i,
    stream_id: "ee_fst",
    stream_name: "Federal Skilled Trades",
    program_requirement: "Federal Skilled Trades Program (FSTP)",
  },
  {
    test: /federal skilled worker/i,
    stream_id: "ee_fsw",
    stream_name: "Federal Skilled Worker",
    program_requirement: "Federal Skilled Worker Program (FSWP)",
  },
  {
    test: /\btrades?\b/i,
    stream_id: "ee_trade",
    stream_name: "Trade",
    program_requirement: "Trade occupations category-based selection",
  },
  {
    test: /transport/i,
    stream_id: "ee_transport",
    stream_name: "Transport",
    program_requirement: "Transport occupations category-based selection",
  },
  {
    test: /education/i,
    stream_id: "ee_education",
    stream_name: "Education",
    program_requirement: "Education occupations category-based selection",
  },
  {
    test: /physician/i,
    stream_id: "ee_physician",
    stream_name: "Physicians with Canadian work experience",
    program_requirement:
      "Physicians with Canadian work experience category-based selection",
  },
  {
    test: /researcher/i,
    stream_id: "ee_researcher",
    stream_name: "Researchers with Canadian work experience",
    program_requirement:
      "Researchers with Canadian work experience category-based selection",
  },
  {
    test: /senior manager/i,
    stream_id: "ee_senior_manager",
    stream_name: "Senior managers with Canadian work experience",
    program_requirement:
      "Senior managers with Canadian work experience category-based selection",
  },
  {
    test: /military/i,
    stream_id: "ee_military",
    stream_name: "Skilled military recruits",
    program_requirement:
      "Skilled military recruits category-based selection",
  },
  {
    test: /no program specified/i,
    stream_id: "ee_no_program_specified",
    stream_name: "No Program Specified",
    program_requirement:
      "All-program Express Entry draw (FSWP, CEC, FSTP, or PNP)",
  },
  {
    test: /^general$/i,
    stream_id: "ee_general",
    stream_name: "General",
    program_requirement:
      "General Express Entry round inviting eligible candidates across programs",
  },
  {
    test: /agriculture/i,
    stream_id: "ee_agriculture",
    stream_name: "Agriculture and agri-food occupations",
    program_requirement:
      "Agriculture and agri-food occupations category-based selection",
  },
];

export function isWithinTorontoScheduleWindow(date: Date = new Date()): {
  inWindow: boolean;
  torontoWeekday: string;
  torontoHour: number;
  torontoTimestamp: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(date);

  const torontoWeekday =
    parts.find((p) => p.type === "weekday")?.value ?? "Unknown";
  const rawHour = parts.find((p) => p.type === "hour")?.value ?? "0";
  const parsedHour = parseInt(rawHour, 10);
  const torontoHour = parsedHour === 24 ? 0 : Number.isNaN(parsedHour) ? 0 : parsedHour;

  const torontoTimestamp = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);

  const isWeekday = ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(
    torontoWeekday
  );
  const inWindow = isWeekday && torontoHour >= 8 && torontoHour <= 16;

  return {
    inWindow,
    torontoWeekday,
    torontoHour,
    torontoTimestamp,
  };
}

function stripVersionSuffix(raw: string): string {
  return raw
    .replace(/,?\s*\d{4}\s*-\s*version\s*\d+\s*$/i, "")
    .replace(/\s*\(\s*version\s*\d+\s*\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeStreamLabel(raw: string): string {
  return stripVersionSuffix(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function sanitizeStreamId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const withPrefix = cleaned.startsWith("ee_") ? cleaned : `ee_${cleaned}`;
  const trimmed = withPrefix.slice(0, 48).replace(/_+$/g, "");
  return /^[a-z0-9_]{3,48}$/.test(trimmed) ? trimmed : "ee_other_category";
}

function stripCommasAndWhitespace(value: string | number): string {
  return String(value).replace(/[,\s]+/g, "").trim();
}

function extractOfficialLink(
  ...candidates: Array<string | null | undefined>
): string {
  for (const html of candidates) {
    if (!html) continue;
    const match = html.match(/href=['"]([^'"]+)['"]/i);
    if (!match?.[1]) continue;
    let href = match[1].trim();
    if (href.startsWith("/content/canadasite")) {
      href = href.slice("/content/canadasite".length);
    }
    if (href.startsWith("http://") || href.startsWith("https://")) {
      return href;
    }
    if (href.startsWith("/")) {
      return `https://www.canada.ca${href}`;
    }
  }
  return IRCC_ROUNDS_PAGE_URL;
}

function normalizeIrccRound(raw: unknown): NormalizedIrccRound | null {
  const parsed = RawIrccRoundSchema.safeParse(raw);
  if (!parsed.success) return null;

  const r = parsed.data;
  const drawNumberRaw = String(r.drawNumber).trim();
  const numMatch = drawNumberRaw.match(/^(\d+)([a-z]*)$/i);
  if (!numMatch) return null;

  const drawNumberInt = parseInt(numMatch[1]!, 10);
  const isSuffixed = Boolean(numMatch[2]);

  const drawDate = r.drawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(drawDate)) return null;

  const drawName = r.drawName.replace(/\s+/g, " ").trim();
  if (!drawName) return null;

  const invitations = stripCommasAndWhitespace(r.drawSize);
  const scoreCutoff = stripCommasAndWhitespace(r.drawCRS);
  if (!/^\d+$/.test(invitations) || !/^\d+$/.test(scoreCutoff)) return null;

  const tieBreakingRaw = (r.drawCutOff ?? "").replace(/\s+/g, " ").trim();
  const tieBreakingTime = tieBreakingRaw.length > 0 ? tieBreakingRaw : null;

  const rankNeeded = `${Number(invitations).toLocaleString("en-US")} or above`;
  const otherDetails = isSuffixed
    ? `Round #${drawNumberRaw} — ${drawName}`
    : drawName;
  const link = extractOfficialLink(r.drawNumberURL, r.DrawText1, r.mitext);
  const eligiblePrograms = (r.drawText2 ?? "").replace(/\s+/g, " ").trim();

  return {
    drawNumberRaw,
    drawNumberInt,
    isSuffixed,
    drawDate,
    drawName,
    scoreCutoff,
    invitations,
    tieBreakingTime,
    rankNeeded,
    otherDetails,
    link,
    eligiblePrograms,
  };
}

export async function fetchIrccExpressEntryRounds(): Promise<{
  rounds: NormalizedIrccRound[];
  jsonUrlUsed: string;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const candidateUrls: string[] = [];

  try {
    const htmlRes = await fetch(IRCC_ROUNDS_PAGE_URL, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(DRAW_FETCH_TIMEOUT_MS),
      cache: "no-store",
    });

    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const matches = [
        ...new Set(
          html.match(
            /\/content\/dam\/ircc\/documents\/json\/ee_rounds_[^"'\s]+\.json/g
          ) ?? []
        ),
      ];
      const sorted = matches.sort((a, b) => {
        const aPreferred = a.includes("ee_rounds_123_en.json") ? 0 : 1;
        const bPreferred = b.includes("ee_rounds_123_en.json") ? 0 : 1;
        return aPreferred - bPreferred;
      });
      for (const path of sorted) {
        candidateUrls.push(`https://www.canada.ca${path}`);
      }
    } else {
      warnings.push(
        `IRCC HTML page returned HTTP ${htmlRes.status}; falling back to direct JSON feed.`
      );
    }
  } catch (err) {
    warnings.push(
      `IRCC HTML discovery failed (${err instanceof Error ? err.message : String(err)}); falling back to direct JSON feed.`
    );
  }

  if (!candidateUrls.includes(IRCC_ROUNDS_JSON_FALLBACK_URL)) {
    candidateUrls.push(IRCC_ROUNDS_JSON_FALLBACK_URL);
  }

  let lastError: string | null = null;

  for (const jsonUrl of candidateUrls) {
    try {
      const res = await fetch(jsonUrl, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(DRAW_FETCH_TIMEOUT_MS),
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = `${jsonUrl} returned HTTP ${res.status}`;
        continue;
      }

      const rawData: unknown = await res.json();
      const feed = RawIrccFeedSchema.safeParse(rawData);
      if (!feed.success || feed.data.rounds.length === 0) {
        lastError = `${jsonUrl} did not contain a non-empty rounds array`;
        continue;
      }

      const normalized: NormalizedIrccRound[] = [];
      let skippedMalformed = 0;

      for (const item of feed.data.rounds) {
        const round = normalizeIrccRound(item);
        if (round) {
          normalized.push(round);
        } else {
          skippedMalformed++;
        }
      }

      if (normalized.length === 0) {
        lastError = `${jsonUrl} had zero valid rounds after normalization`;
        continue;
      }

      if (skippedMalformed > 0) {
        warnings.push(
          `Skipped ${skippedMalformed} malformed round record(s) from ${jsonUrl}.`
        );
      }

      normalized.sort((a, b) => {
        if (a.drawDate !== b.drawDate) return a.drawDate.localeCompare(b.drawDate);
        if (a.drawNumberInt !== b.drawNumberInt) {
          return a.drawNumberInt - b.drawNumberInt;
        }
        return a.drawNumberRaw.localeCompare(b.drawNumberRaw);
      });

      return { rounds: normalized, jsonUrlUsed: jsonUrl, warnings };
    } catch (err) {
      lastError = `${jsonUrl} fetch error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  throw new Error(
    `Failed to fetch IRCC Express Entry rounds JSON from all candidate URLs. Last error: ${lastError ?? "unknown"}`
  );
}

async function classifyUnknownStreamWithAi(
  drawName: string,
  eligiblePrograms: string,
  existingStreams: ExistingStreamRow[]
): Promise<{
  decision: z.infer<typeof AiStreamDecisionSchema>;
  source: "ai_anthropic" | "ai_openai" | "fallback";
}> {
  const catalog = existingStreams.map((s) => ({
    stream_id: s.stream_id,
    stream_name: s.stream_name ?? "",
  }));

  const systemPrompt = [
    "You classify Canadian Express Entry draw category names for a Supabase database.",
    "Given an unrecognized IRCC drawName, eligiblePrograms text, and existing Express Entry streams:",
    "- If it is a renamed, shortened, or versioned variant of an existing stream, return action='match' with that exact stream_id.",
    "- If IRCC introduced a genuinely new category not covered by any existing stream, return action='create' with a snake_case stream_id prefixed by 'ee_' (3-48 chars, lowercase a-z, 0-9, underscore), a clean stream_name without year/version suffixes, and a concise program_requirement.",
    "Respond with STRICT JSON ONLY (no markdown prose):",
    'Match:  {"action":"match","stream_id":"ee_...","reason":"..."}',
    'Create: {"action":"create","stream_id":"ee_...","stream_name":"...","program_requirement":"...","reason":"..."}',
  ].join("\n");

  const userPrompt = JSON.stringify({
    drawName,
    eligiblePrograms,
    existingStreams: catalog,
  });

  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    try {
      const rawText = await callAnthropic({
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
        maxTokens: 300,
      });
      const parsedJson = parseJsonObject<unknown>(rawText);
      const validated = AiStreamDecisionSchema.safeParse(parsedJson);
      if (validated.success) {
        return { decision: validated.data, source: "ai_anthropic" };
      }
    } catch (err) {
      console.warn(
        `[express-entry-draw-agent] Anthropic stream classification failed for "${drawName}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (process.env.OPENAI_API_KEY?.trim()) {
    try {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY.trim() });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });
      const rawText = completion.choices[0]?.message?.content ?? "";
      const parsedJson = parseJsonObject<unknown>(rawText);
      const validated = AiStreamDecisionSchema.safeParse(parsedJson);
      if (validated.success) {
        return { decision: validated.data, source: "ai_openai" };
      }
    } catch (err) {
      console.warn(
        `[express-entry-draw-agent] OpenAI stream classification failed for "${drawName}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const cleanedName = stripVersionSuffix(drawName) || drawName;
  const synthesizedId = sanitizeStreamId(cleanedName);
  return {
    source: "fallback",
    decision: {
      action: "create",
      stream_id: synthesizedId,
      stream_name: cleanedName,
      program_requirement: eligiblePrograms || `Express Entry — ${cleanedName}`,
      reason:
        "No AI provider returned a valid classification; synthesized stream from IRCC drawName.",
    },
  };
}

async function insertNewExpressEntryStream(
  supabase: SupabaseClient,
  payload: {
    stream_id: string;
    stream_name: string;
    program_requirement: string;
    drawNameTrigger: string;
    source: CreatedStreamSummary["source"];
    reason: string;
  },
  dryRun: boolean,
  streamById: Map<string, ExistingStreamRow>,
  createdStreams: CreatedStreamSummary[],
  warnings: string[]
): Promise<string> {
  const rowBase = {
    stream_id: payload.stream_id,
    program_id: EXPRESS_ENTRY_PROGRAM_ID,
    program_name: EXPRESS_ENTRY_PROGRAM_NAME,
    stream_name: payload.stream_name,
    type: "fixed",
    program_requirement: payload.program_requirement,
  };

  if (dryRun) {
    streamById.set(payload.stream_id, rowBase);
    createdStreams.push({
      streamId: payload.stream_id,
      streamName: payload.stream_name,
      drawNameTrigger: payload.drawNameTrigger,
      source: payload.source,
      reason: payload.reason,
    });
    return payload.stream_id;
  }

  const firstAttempt = await supabase.from("stream").insert(rowBase).select().maybeSingle();
  if (!firstAttempt.error) {
    const inserted = (firstAttempt.data ?? rowBase) as ExistingStreamRow;
    streamById.set(payload.stream_id, inserted);
    createdStreams.push({
      streamId: payload.stream_id,
      streamName: payload.stream_name,
      drawNameTrigger: payload.drawNameTrigger,
      source: payload.source,
      reason: payload.reason,
    });
    return payload.stream_id;
  }

  const errCode = firstAttempt.error.code;

  if (errCode === "23505") {
    const { data: existing } = await supabase
      .from("stream")
      .select("id, stream_id, program_id, program_name, stream_name, type, program_requirement")
      .eq("stream_id", payload.stream_id)
      .maybeSingle();
    if (existing) {
      streamById.set(payload.stream_id, existing as ExistingStreamRow);
      return payload.stream_id;
    }
  }

  if (errCode === "23502") {
    const { data: maxRow, error: maxErr } = await supabase
      .from("stream")
      .select("id")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (maxErr) {
      throw new Error(
        `Failed to compute next stream.id for "${payload.stream_id}": ${maxErr.message}`
      );
    }

    const nextId = Number((maxRow as { id?: number } | null)?.id ?? 0) + 1;
    const retryAttempt = await supabase
      .from("stream")
      .insert({ id: nextId, ...rowBase })
      .select()
      .maybeSingle();

    if (!retryAttempt.error) {
      warnings.push(
        `public.stream.id lacked a default; inserted "${payload.stream_id}" with explicit id=${nextId}.`
      );
      const inserted = (retryAttempt.data ?? {
        id: nextId,
        ...rowBase,
      }) as ExistingStreamRow;
      streamById.set(payload.stream_id, inserted);
      createdStreams.push({
        streamId: payload.stream_id,
        streamName: payload.stream_name,
        drawNameTrigger: payload.drawNameTrigger,
        source: payload.source,
        reason: payload.reason,
      });
      return payload.stream_id;
    }

    if (retryAttempt.error.code === "23505") {
      const { data: existing } = await supabase
        .from("stream")
        .select("id, stream_id, program_id, program_name, stream_name, type, program_requirement")
        .eq("stream_id", payload.stream_id)
        .maybeSingle();
      if (existing) {
        streamById.set(payload.stream_id, existing as ExistingStreamRow);
        return payload.stream_id;
      }
    }

    throw new Error(
      `Failed to insert stream "${payload.stream_id}" (retry with explicit id=${nextId}): ${retryAttempt.error.message} (code ${retryAttempt.error.code ?? "unknown"})`
    );
  }

  throw new Error(
    `Failed to insert stream "${payload.stream_id}": ${firstAttempt.error.message} (code ${errCode ?? "unknown"})`
  );
}

async function resolveOrCreateStream(params: {
  supabase: SupabaseClient;
  drawName: string;
  eligiblePrograms: string;
  streamById: Map<string, ExistingStreamRow>;
  resolvedByDrawName: Map<string, string>;
  createdStreams: CreatedStreamSummary[];
  warnings: string[];
  dryRun: boolean;
}): Promise<string> {
  const {
    supabase,
    drawName,
    eligiblePrograms,
    streamById,
    resolvedByDrawName,
    createdStreams,
    warnings,
    dryRun,
  } = params;

  const cached = resolvedByDrawName.get(drawName);
  if (cached) return cached;

  const normalizedDrawName = normalizeStreamLabel(drawName);

  // 1. Exact or normalized match against existing stream.stream_name
  for (const existing of streamById.values()) {
    if (!existing.stream_name) continue;
    if (normalizeStreamLabel(existing.stream_name) === normalizedDrawName) {
      resolvedByDrawName.set(drawName, existing.stream_id);
      return existing.stream_id;
    }
  }

  // 2. Canonical keyword rules
  for (const rule of CANONICAL_STREAM_RULES) {
    const matchesRaw = rule.test.test(drawName);
    const matchesStripped = rule.test.test(stripVersionSuffix(drawName));
    if (!matchesRaw && !matchesStripped) continue;

    if (streamById.has(rule.stream_id)) {
      resolvedByDrawName.set(drawName, rule.stream_id);
      return rule.stream_id;
    }

    const createdId = await insertNewExpressEntryStream(
      supabase,
      {
        stream_id: rule.stream_id,
        stream_name: rule.stream_name,
        program_requirement: rule.program_requirement,
        drawNameTrigger: drawName,
        source: "canonical",
        reason: `Matched canonical Express Entry category rule for "${rule.stream_name}".`,
      },
      dryRun,
      streamById,
      createdStreams,
      warnings
    );
    resolvedByDrawName.set(drawName, createdId);
    return createdId;
  }

  // 3. AI agent fallback (Anthropic -> OpenAI -> deterministic fallback)
  const existingList = Array.from(streamById.values());
  const { decision, source } = await classifyUnknownStreamWithAi(
    drawName,
    eligiblePrograms,
    existingList
  );

  if (decision.action === "match" && streamById.has(decision.stream_id)) {
    warnings.push(
      `AI (${source}) mapped unknown drawName "${drawName}" -> existing stream "${decision.stream_id}" (${decision.reason}).`
    );
    resolvedByDrawName.set(drawName, decision.stream_id);
    return decision.stream_id;
  }

  const sanitizedId =
    decision.action === "create"
      ? sanitizeStreamId(decision.stream_id)
      : sanitizeStreamId(stripVersionSuffix(drawName) || drawName);

  if (streamById.has(sanitizedId)) {
    resolvedByDrawName.set(drawName, sanitizedId);
    return sanitizedId;
  }

  const streamName =
    decision.action === "create"
      ? decision.stream_name.trim()
      : stripVersionSuffix(drawName) || drawName;
  const programRequirement =
    decision.action === "create"
      ? decision.program_requirement.trim()
      : eligiblePrograms || `Express Entry — ${streamName}`;

  const createdId = await insertNewExpressEntryStream(
    supabase,
    {
      stream_id: sanitizedId,
      stream_name: streamName,
      program_requirement: programRequirement,
      drawNameTrigger: drawName,
      source,
      reason: decision.reason,
    },
    dryRun,
    streamById,
    createdStreams,
    warnings
  );
  resolvedByDrawName.set(drawName, createdId);
  return createdId;
}

async function fetchAllExistingDraws(
  supabase: SupabaseClient
): Promise<ExistingDrawRow[]> {
  const allRows: ExistingDrawRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("draw_table")
      .select(
        'draw_id, draw_date, stream_id, score_cutoff, invitations, tie_breaking_time, rank_needed, ircc_draw_n, other_details, Link'
      )
      .order("draw_id", { ascending: true })
      .range(offset, offset + EXISTING_SCAN_PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to read existing public.draw_table rows: ${error.message}`);
    }

    const batch = (data ?? []) as ExistingDrawRow[];
    allRows.push(...batch);
    if (batch.length < EXISTING_SCAN_PAGE_SIZE) break;
    offset += EXISTING_SCAN_PAGE_SIZE;
  }

  return allRows;
}

export async function syncExpressEntryDraws(
  options: SyncExpressEntryOptions = {}
): Promise<SyncExpressEntryResult> {
  const dryRun = Boolean(options.dryRun);
  const repairExisting = Boolean(options.repairExisting);
  const now = options.now ?? new Date();
  const torontoWindow = isWithinTorontoScheduleWindow(now);

  const baseResult: SyncExpressEntryResult = {
    ok: true,
    checkedAt: now.toISOString(),
    dryRun,
    jsonUrlUsed: null,
    torontoWindow,
    totalFetched: 0,
    consideredCount: 0,
    alreadyExisting: 0,
    insertedCount: 0,
    repairedCount: 0,
    createdStreams: [],
    insertedDraws: [],
    warnings: [],
    errors: [],
  };

  if (options.respectTorontoWindow && !torontoWindow.inWindow) {
    return {
      ...baseResult,
      skippedReason: "outside_toronto_window",
    };
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    return {
      ...baseResult,
      ok: false,
      errors: [configError],
    };
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      ...baseResult,
      ok: false,
      errors: ["Supabase server client could not be initialized."],
    };
  }

  try {
    // 1. Fetch IRCC Express Entry rounds
    const { rounds, jsonUrlUsed, warnings: feedWarnings } =
      await fetchIrccExpressEntryRounds();
    baseResult.jsonUrlUsed = jsonUrlUsed;
    baseResult.totalFetched = rounds.length;
    baseResult.warnings.push(...feedWarnings);

    const considered =
      options.minDrawNumber !== undefined && Number.isFinite(options.minDrawNumber)
        ? rounds.filter((r) => r.drawNumberInt >= options.minDrawNumber!)
        : rounds;
    baseResult.consideredCount = considered.length;

    // 2. Load existing Express Entry streams
    const { data: streamRows, error: streamErr } = await supabase
      .from("stream")
      .select("id, stream_id, program_id, program_name, stream_name, type, program_requirement")
      .eq("program_id", EXPRESS_ENTRY_PROGRAM_ID);

    if (streamErr) {
      throw new Error(`Failed to read public.stream rows: ${streamErr.message}`);
    }

    const streamById = new Map<string, ExistingStreamRow>();
    for (const row of (streamRows ?? []) as ExistingStreamRow[]) {
      if (row.stream_id) {
        streamById.set(row.stream_id, row);
      }
    }
    const resolvedByDrawName = new Map<string, string>();

    // 3. Load existing draw_table rows for idempotent dedupe
    const existingRows = await fetchAllExistingDraws(supabase);
    const existingByIntDrawNum = new Map<number, ExistingDrawRow>();
    const existingByLink = new Map<string, ExistingDrawRow>();
    const existingByComposite = new Map<string, ExistingDrawRow>();

    for (const row of existingRows) {
      if (row.ircc_draw_n !== null && row.ircc_draw_n !== undefined) {
        const num = Number(row.ircc_draw_n);
        if (!Number.isNaN(num)) {
          existingByIntDrawNum.set(num, row);
        }
      }
      if (row.Link?.trim()) {
        existingByLink.set(row.Link.trim(), row);
      }
      if (row.draw_date && row.stream_id) {
        existingByComposite.set(`${row.draw_date}|${row.stream_id}`, row);
      }
    }

    // 4. Resolve streams and partition into existing vs new draws
    type PendingInsert = {
      round: NormalizedIrccRound;
      payload: {
        draw_date: string;
        stream_id: string;
        score_cutoff: string;
        invitations: string;
        tie_breaking_time: string | null;
        rank_needed: string;
        other_details: string;
        ircc_draw_n: number | null;
        Link: string;
      };
    };

    const pendingInserts: PendingInsert[] = [];

    for (const round of considered) {
      const streamId = await resolveOrCreateStream({
        supabase,
        drawName: round.drawName,
        eligiblePrograms: round.eligiblePrograms,
        streamById,
        resolvedByDrawName,
        createdStreams: baseResult.createdStreams,
        warnings: baseResult.warnings,
        dryRun,
      });

      const compositeKey = `${round.drawDate}|${streamId}`;
      const existing = round.isSuffixed
        ? existingByLink.get(round.link) ?? existingByComposite.get(compositeKey)
        : existingByIntDrawNum.get(round.drawNumberInt);

      if (existing) {
        baseResult.alreadyExisting++;

        if (repairExisting) {
          const patch: Record<string, string | null> = {};
          if ((existing.score_cutoff ?? null) !== round.scoreCutoff) {
            patch.score_cutoff = round.scoreCutoff;
          }
          if ((existing.invitations ?? null) !== round.invitations) {
            patch.invitations = round.invitations;
          }
          if ((existing.rank_needed ?? null) !== round.rankNeeded) {
            patch.rank_needed = round.rankNeeded;
          }
          if ((existing.tie_breaking_time ?? null) !== round.tieBreakingTime) {
            patch.tie_breaking_time = round.tieBreakingTime;
          }
          if ((existing.other_details ?? null) !== round.otherDetails) {
            patch.other_details = round.otherDetails;
          }
          if ((existing.Link ?? null) !== round.link) {
            patch.Link = round.link;
          }

          if (Object.keys(patch).length > 0) {
            if (dryRun) {
              baseResult.repairedCount++;
            } else {
              const { error: updateErr } = await supabase
                .from("draw_table")
                .update(patch)
                .eq("draw_id", existing.draw_id);
              if (updateErr) {
                baseResult.errors.push(
                  `Failed to repair draw #${round.drawNumberRaw} (${existing.draw_id}): ${updateErr.message}`
                );
              } else {
                baseResult.repairedCount++;
              }
            }
          }
        }
        continue;
      }

      pendingInserts.push({
        round,
        payload: {
          draw_date: round.drawDate,
          stream_id: streamId,
          score_cutoff: round.scoreCutoff,
          invitations: round.invitations,
          tie_breaking_time: round.tieBreakingTime,
          rank_needed: round.rankNeeded,
          other_details: round.otherDetails,
          ircc_draw_n: round.drawNumberInt,
          Link: round.link,
        },
      });
    }

    // 5. Insert missing draws in batches of 50 with per-row fallback
    if (dryRun) {
      for (const item of pendingInserts) {
        baseResult.insertedCount++;
        baseResult.insertedDraws.push({
          drawNumberRaw: item.round.drawNumberRaw,
          drawDate: item.payload.draw_date,
          streamId: item.payload.stream_id,
          scoreCutoff: item.payload.score_cutoff,
          invitations: item.payload.invitations,
          irccDrawN: item.payload.ircc_draw_n,
          link: item.payload.Link,
        });
      }
    } else {
      for (let i = 0; i < pendingInserts.length; i += DRAW_BATCH_SIZE) {
        const batch = pendingInserts.slice(i, i + DRAW_BATCH_SIZE);
        const batchRes = await supabase
          .from("draw_table")
          .insert(batch.map((b) => b.payload));

        if (!batchRes.error) {
          for (const item of batch) {
            baseResult.insertedCount++;
            baseResult.insertedDraws.push({
              drawNumberRaw: item.round.drawNumberRaw,
              drawDate: item.payload.draw_date,
              streamId: item.payload.stream_id,
              scoreCutoff: item.payload.score_cutoff,
              invitations: item.payload.invitations,
              irccDrawN: item.payload.ircc_draw_n,
              link: item.payload.Link,
            });
          }
          continue;
        }

        baseResult.warnings.push(
          `Batch insert (${i}..${i + batch.length - 1}) failed: ${batchRes.error.message}. Retrying row-by-row.`
        );

        for (const item of batch) {
          const singleRes = await supabase
            .from("draw_table")
            .insert(item.payload);

          if (!singleRes.error) {
            baseResult.insertedCount++;
            baseResult.insertedDraws.push({
              drawNumberRaw: item.round.drawNumberRaw,
              drawDate: item.payload.draw_date,
              streamId: item.payload.stream_id,
              scoreCutoff: item.payload.score_cutoff,
              invitations: item.payload.invitations,
              irccDrawN: item.payload.ircc_draw_n,
              link: item.payload.Link,
            });
            continue;
          }

          if (item.round.isSuffixed && singleRes.error.code === "23505") {
            const nullDrawNPayload = { ...item.payload, ircc_draw_n: null };
            const retryRes = await supabase
              .from("draw_table")
              .insert(nullDrawNPayload);
            if (!retryRes.error) {
              baseResult.warnings.push(
                `Suffixed round #${item.round.drawNumberRaw} hit unique constraint on ircc_draw_n; inserted with ircc_draw_n=null (preserved in other_details and Link).`
              );
              baseResult.insertedCount++;
              baseResult.insertedDraws.push({
                drawNumberRaw: item.round.drawNumberRaw,
                drawDate: nullDrawNPayload.draw_date,
                streamId: nullDrawNPayload.stream_id,
                scoreCutoff: nullDrawNPayload.score_cutoff,
                invitations: nullDrawNPayload.invitations,
                irccDrawN: null,
                link: nullDrawNPayload.Link,
              });
              continue;
            }
            baseResult.errors.push(
              `Failed to insert suffixed round #${item.round.drawNumberRaw}: ${retryRes.error.message}`
            );
            continue;
          }

          baseResult.errors.push(
            `Failed to insert round #${item.round.drawNumberRaw}: ${singleRes.error.message} (code ${singleRes.error.code ?? "unknown"})`
          );
        }
      }
    }

    baseResult.ok = baseResult.errors.length === 0;
    return baseResult;
  } catch (err) {
    return {
      ...baseResult,
      ok: false,
      errors: [
        ...baseResult.errors,
        err instanceof Error ? err.message : String(err),
      ],
    };
  }
}
