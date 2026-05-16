import type { NocDbRow } from "@/components/noc/types";
import { createNocSupabaseClient } from "@/lib/supabase";
import OpenAI from "openai";

const TABLE = "noc_data";

const supabase = createNocSupabaseClient();

function getOpenAiClient(): OpenAI {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("OPENAI_API_KEY is not set in .env.local");
  return new OpenAI({ apiKey: key });
}

// ─── Stop words ───────────────────────────────────────────────────────────────

const STOP_WORDS = new Set([
  "what", "is", "the", "noc", "code", "for", "a", "an",
  "find", "me", "my", "i", "am", "work", "as", "job",
  "occupation", "career", "title", "looking", "need",
  "want", "how", "can", "please", "help", "im", "get",
  "tell", "give", "show", "which", "do", "does", "are",
  "canada", "canadian", "pr", "immigration", "permanent",
  "resident", "residence", "express", "entry", "visa",
  "permit", "about", "that", "this", "with", "have", "has",
  "working", "long", "term", "currently", "role", "position",
  "sector", "field", "industry", "area", "type", "level",
  "years", "experience", "at", "in", "on", "of", "and",
  "or", "to", "from", "by",
]);

// ─── Types ────────────────────────────────────────────────────────────────────

export type NocDbRowWithSimilarity = NocDbRow & { similarity?: number };

// ─── Keyword extractor ────────────────────────────────────────────────────────

export function extractKeywords(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .filter((w) => !STOP_WORDS.has(w))
    .join(" ");
}

export function escapeIlikePattern(token: string): string {
  return `%${token.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;
}

// ─── Haiku job title extractor ────────────────────────────────────────────────

const HAIKU_JOB_TITLE_SYSTEM = `You extract job titles from user messages and expand them with 
key synonyms. Reply with ONLY the job title and 2-3 common 
alternate titles separated by commas.
No explanation, no punctuation at end, no extra words.

If the user message includes a "Previous conversation" block, the last line under "Current user message"
may be a short follow-up — infer the occupation from the prior turns (e.g. "that role", "same job", "TEER for that").

Examples:
User: "personal support worker"
You: personal support worker, home support worker, caregiver, home care aide

User: "nurse working in ICU"
You: registered nurse, RN, critical care nurse

User: "software engineer at a startup"
You: software developer, programmer, application developer

User: "I drive trucks long haul"
You: transport truck driver, long haul driver, truck driver

User: "welder in a factory"
You: welder, industrial welder, arc welder

User: "fixing cars at a garage"
You: automotive service technician, mechanic, auto mechanic

User: "teaching kids in elementary school"
You: elementary school teacher, primary school teacher

User: "I help elderly people bathe and dress"
You: personal support worker, home support worker, caregiver

User: "PSW in long term care"
You: personal support worker, home support worker, caregiver

User: "RN in hospital"
You: registered nurse, critical care nurse, staff nurse

If you cannot identify a job title, return the most relevant 
occupation keywords only. Never return more than 15 words total.`;

function extractAnthropicMessageText(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const o = raw as { content?: unknown };
  if (!Array.isArray(o.content)) return "";
  return o.content
    .map((block) => {
      if (!block || typeof block !== "object") return "";
      const b = block as { type?: string; text?: string };
      return b.type === "text" && typeof b.text === "string" ? b.text : "";
    })
    .join("")
    .trim();
}

export async function extractJobTitleWithAI(query: string): Promise<string> {
  const input = query.trim();
  console.log("[NOC extract] input :", input);

  const withFallback = (reason: string): string => {
    const fb = extractKeywords(input).toLowerCase().trim();
    console.log("[NOC extract] fallback used:", reason);
    console.log("[NOC extract] output:", fb);
    return fb;
  };

  const withSuccess = (extracted: string): string => {
    const out = extracted.toLowerCase().trim();
    console.log("[NOC extract] output:", out);
    return out;
  };

  if (!input) return withFallback("empty input");

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return withFallback("missing ANTHROPIC_API_KEY");

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 50,
        system: HAIKU_JOB_TITLE_SYSTEM,
        messages: [{ role: "user", content: input }],
      }),
    });

    const raw: unknown = await res.json().catch(() => ({}));

    if (!res.ok) {
      const msg =
        raw && typeof raw === "object" && "error" in raw
          ? JSON.stringify((raw as { error: unknown }).error)
          : res.statusText;
      return withFallback(`anthropic HTTP ${res.status}: ${msg}`);
    }

    const text = extractAnthropicMessageText(raw);
    const extracted = text.split("\n")[0]?.replace(/^["']|["']$/g, "").trim() ?? "";

    if (extracted.length === 0) return withFallback("empty model response");
    if (extracted.length > 200) return withFallback("extracted length > 200");

    return withSuccess(extracted);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return withFallback(`exception: ${msg}`);
  }
}

// ─── Intent classifier (P5) ──────────────────────────────────────────────────
// Single Haiku call that replaces the old detectComparisonQuery +
// extractComparisonTerms + extractJobTitleWithAI helpers.

export type QueryIntent =
  | { type: "find_noc"; query: string }
  | { type: "comparison"; terms: [string, string] }
  | { type: "follow_up"; topic: "teer" | "pr" | "duties" | "education" | "general"; query: string }
  | { type: "list_alternatives"; forCode?: string }
  | { type: "eligibility"; query: string }
  | { type: "off_topic" };

const HAIKU_INTENT_SYSTEM = `You classify user messages for a Canadian immigration NOC assistant.
Analyze the message (which may include prior conversation) and return a JSON intent.

INTENT TYPES:
- find_noc: User wants to find their NOC code (default for any job-related query)
- comparison: User wants to compare two occupations (keywords: vs, versus, compare, difference between)
- follow_up: Short question about a previously discussed occupation (TEER, PR, duties, education)
- list_alternatives: User wants related or alternative NOC codes
- eligibility: User is primarily asking about PR/Express Entry eligibility for an occupation
- off_topic: Clearly unrelated to Canadian occupations or immigration (e.g. recipes, weather)

RULES:
- Default to find_noc for ANY job description, even vague ones.
- For find_noc/eligibility: extract clean job title + 2-3 synonyms as "query" (comma-separated, max 15 words).
- For follow_up: extract occupation name from prior context as "query"; set "topic".
- For comparison: extract exactly two job titles as the "terms" array.
- Only use off_topic if the message has ZERO relation to work, occupations, or immigration.

Output ONLY valid JSON (no markdown, no code blocks). Examples:
{"type":"find_noc","query":"software developer, programmer, software engineer"}
{"type":"comparison","terms":["registered nurse","licensed practical nurse"]}
{"type":"follow_up","topic":"teer","query":"registered nurse"}
{"type":"eligibility","query":"welder"}
{"type":"list_alternatives"}
{"type":"off_topic"}`;

export async function classifyIntent(context: string): Promise<QueryIntent> {
  const input = context.trim();
  const fallback = (): QueryIntent => ({ type: "find_noc", query: extractKeywords(input) });

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || !input) return fallback();

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 80,
        system: HAIKU_INTENT_SYSTEM,
        messages: [{ role: "user", content: input }],
      }),
    });

    const raw: unknown = await res.json().catch(() => ({}));
    if (!res.ok) return fallback();

    const text = extractAnthropicMessageText(raw).trim();
    console.log("[NOC intent] raw:", text);

    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return fallback();

    const parsed = JSON.parse(m[0]) as Record<string, unknown>;
    const type = String(parsed.type ?? "find_noc");

    if (type === "comparison") {
      const terms = Array.isArray(parsed.terms)
        ? (parsed.terms as unknown[]).map((t) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];
      if (terms.length >= 2) {
        console.log("[NOC intent] comparison:", terms[0], "|", terms[1]);
        return { type: "comparison", terms: [terms[0], terms[1]] };
      }
      return fallback();
    }

    if (type === "follow_up") {
      const validTopics = new Set(["teer", "pr", "duties", "education", "general"]);
      const rawTopic = String(parsed.topic ?? "general");
      const topic = validTopics.has(rawTopic)
        ? (rawTopic as "teer" | "pr" | "duties" | "education" | "general")
        : "general";
      const query = String(parsed.query ?? "").trim() || extractKeywords(input);
      return { type: "follow_up", topic, query };
    }

    if (type === "list_alternatives") {
      return { type: "list_alternatives", forCode: parsed.for_code ? String(parsed.for_code) : undefined };
    }

    if (type === "eligibility") {
      const query = String(parsed.query ?? "").trim() || extractKeywords(input);
      return { type: "eligibility", query };
    }

    if (type === "off_topic") {
      console.log("[NOC intent] off_topic");
      return { type: "off_topic" };
    }

    // Default: find_noc
    const query = String(parsed.query ?? "").trim() || extractKeywords(input);
    console.log("[NOC intent] find_noc query:", query);
    return { type: "find_noc", query };
  } catch (err) {
    console.warn("[NOC intent] error:", err instanceof Error ? err.message : err);
    return fallback();
  }
}

// ─── Stage 1: Title embedding search ─────────────────────────────────────────
// Uses embedding_title column (job_title + example_titles + class_definition)
// Best for short queries < 50 words

export async function searchNocByTitleEmbedding(
  query: string
): Promise<{ results: NocDbRowWithSimilarity[]; topSimilarity: number }> {
  if (!supabase) return { results: [], topSimilarity: 0 };

  console.log("[NOC title embed] input:", query);
  const embeddingInput = query.trim();
  if (!embeddingInput) return { results: [], topSimilarity: 0 };

  try {
    const openai = getOpenAiClient();

    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: embeddingInput,
    });

    const queryEmbedding = response.data[0].embedding;

    const { data, error } = await supabase.rpc("match_noc_title", {
      query_embedding: queryEmbedding,
      match_threshold: 0.0,  // no minimum — always return top N
      match_count: 8,
    });

    if (error) {
      console.error("[NOC title embed] search error:", error.message);
      return { results: [], topSimilarity: 0 };
    }

    const results = (data ?? []) as NocDbRowWithSimilarity[];
    const topSimilarity = results[0]?.similarity ?? 0;

    console.log(
      "[NOC title embed] results:",
      results.map((r) => `${r.noc_code}(${(r.similarity ?? 0).toFixed(2)})`)
    );
    console.log("[NOC title embed] top similarity:", topSimilarity.toFixed(2));

    return { results, topSimilarity };

  } catch (err) {
    console.error("[NOC title embed] error:", err);
    return { results: [], topSimilarity: 0 };
  }
}

// ─── Stage 2: Description embedding search ────────────────────────────────────
// Uses embedding_desc column (job_description only)
// Best for long queries >= 50 words (pasted job descriptions)

export async function searchNocByDescEmbedding(
  query: string
): Promise<NocDbRowWithSimilarity[]> {
  if (!supabase) return [];

  console.log("[NOC desc embed] input:", query.slice(0, 100) + (query.length > 100 ? "..." : ""));
  const embeddingInput = query.trim().slice(0, 8000);
  if (!embeddingInput) return [];

  try {
    const openai = getOpenAiClient();

    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: embeddingInput,
    });

    const queryEmbedding = response.data[0].embedding;

    const { data, error } = await supabase.rpc("match_noc_desc", {
      query_embedding: queryEmbedding,
      match_threshold: 0.0,  // no minimum — always return top N
      match_count: 8,
    });

    if (error) {
      console.error("[NOC desc embed] search error:", error.message);
      return [];
    }

    const results = (data ?? []) as NocDbRowWithSimilarity[];

    console.log(
      "[NOC desc embed] results:",
      results.map((r) => `${r.noc_code}(${(r.similarity ?? 0).toFixed(2)})`)
    );

    return results;

  } catch (err) {
    console.error("[NOC desc embed] error:", err);
    return [];
  }
}

// ─── Merge by highest similarity ─────────────────────────────────────────────
// Combines title + desc results, keeps highest similarity score per noc_code
// Used for long queries where both stages run in parallel

export function mergeByHighestSimilarity(
  titleResults: NocDbRowWithSimilarity[],
  descResults: NocDbRowWithSimilarity[],
  limit: number
): NocDbRowWithSimilarity[] {
  const scoreMap = new Map<string, NocDbRowWithSimilarity>();

  // Process title results first
  for (const row of titleResults) {
    const code = String(row.noc_code).trim();
    if (!code) continue;
    const existing = scoreMap.get(code);
    const rowSim = row.similarity ?? 0;
    if (!existing || (existing.similarity ?? 0) < rowSim) {
      scoreMap.set(code, { ...row, similarity: rowSim });
    }
  }

  // Process desc results — keep higher score if same code appears
  for (const row of descResults) {
    const code = String(row.noc_code).trim();
    if (!code) continue;
    const existing = scoreMap.get(code);
    const rowSim = row.similarity ?? 0;
    if (!existing || (existing.similarity ?? 0) < rowSim) {
      scoreMap.set(code, { ...row, similarity: rowSim });
    }
  }

  // Sort descending by similarity
  const merged = Array.from(scoreMap.values())
    .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0))
    .slice(0, limit);

  console.log(
    "[NOC merge] merged:",
    merged.map((r) => `${r.noc_code}(${(r.similarity ?? 0).toFixed(2)})`)
  );

  return merged;
}

// ─── Keyword search (fallback) ────────────────────────────────────────────────
// Only used when both embedding searches return nothing
// Caller passes already-clean search string

export async function searchNocByKeyword(cleanKeywords: string): Promise<NocDbRow[]> {
  if (!supabase) return [];

  console.log("[NOC keyword] input:", cleanKeywords);
  const q = cleanKeywords.trim();
  if (!q) return [];

  const keywordList = q.split(/\s+/).filter(Boolean);
  const seen = new Set<string>();
  const merged: NocDbRow[] = [];

  function addRows(rows: NocDbRow[]) {
    for (const row of rows) {
      const code = String(row.noc_code).trim();
      if (!seen.has(code)) {
        seen.add(code);
        merged.push(row);
      }
    }
  }

  // Strategy 1 — full phrase in job_title
  if (keywordList.length > 1) {
    const phrase = keywordList.join(" ");
    const { data } = await supabase
      .from(TABLE).select("*")
      .ilike("job_title", escapeIlikePattern(phrase))
      .limit(5);
    console.log("[NOC keyword] phrase job_title:", phrase, data?.length ?? 0);
    addRows((data ?? []) as NocDbRow[]);
  }

  if (merged.length >= 3) return merged.slice(0, 5);

  // Strategy 2 — full phrase in example_titles
  if (keywordList.length > 1) {
    const phrase = keywordList.join(" ");
    const { data } = await supabase
      .from(TABLE).select("*")
      .ilike("example_titles", escapeIlikePattern(phrase))
      .limit(5);
    console.log("[NOC keyword] phrase example_titles:", phrase, data?.length ?? 0);
    addRows((data ?? []) as NocDbRow[]);
  }

  if (merged.length >= 3) return merged.slice(0, 5);

  // Strategy 3 — bigrams across job_title and example_titles
  if (keywordList.length >= 2) {
    for (let i = 0; i < keywordList.length - 1; i++) {
      const bigram = `${keywordList[i]} ${keywordList[i + 1]}`;
      const p = escapeIlikePattern(bigram);
      const { data } = await supabase
        .from(TABLE).select("*")
        .or(`job_title.ilike.${p},example_titles.ilike.${p}`)
        .limit(5);
      console.log("[NOC keyword] bigram:", bigram, data?.length ?? 0);
      addRows((data ?? []) as NocDbRow[]);
      if (merged.length >= 3) break;
    }
  }

  if (merged.length >= 1) return merged.slice(0, 5);

  // Strategy 4 — last keyword then first keyword (single word fallback)
  const lastKeyword = keywordList[keywordList.length - 1];
  const firstKeyword = keywordList[0];

  for (const kw of [lastKeyword, firstKeyword]) {
    if (!kw) continue;
    const p = escapeIlikePattern(kw);
    const { data } = await supabase
      .from(TABLE).select("*")
      .or(`job_title.ilike.${p},example_titles.ilike.${p}`)
      .limit(5);
    console.log("[NOC keyword] single keyword:", kw, data?.length ?? 0);
    addRows((data ?? []) as NocDbRow[]);
    if (merged.length >= 3) break;
  }

  console.log("[NOC keyword] final:", merged.length, merged.map((r) => r.noc_code));
  return merged.slice(0, 5);
}