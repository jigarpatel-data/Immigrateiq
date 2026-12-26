import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import {
  searchNocByKeyword,          // P1: renamed from searchNocByVector
  searchNocByTitleEmbedding,
  searchNocByDescEmbedding,
  extractKeywords,
  mergeByHighestSimilarity,
  mergeTitleEmbeddingAndKeyword,
  primaryJobTitleFromQuery,
  classifyIntent,              // P5: replaces detectComparisonQuery + extractJobTitleWithAI + extractComparisonTerms
} from "@/lib/noc";
import type { Message, NocDbRow, NocResult, NocComparisonItem, NocComparisonResult } from "@/components/noc/types";

export const runtime = "nodejs";

// Cache embedding + Pinecone vector search results for 24 hours per unique query.
// This avoids hitting OpenAI and Pinecone on repeated identical searches.
const cachedTitleEmbedding = unstable_cache(
  (query: string) => searchNocByTitleEmbedding(query),
  ["noc-title-embedding"],
  { revalidate: 60 * 60 * 24 }
);

const cachedDescEmbedding = unstable_cache(
  (query: string) => searchNocByDescEmbedding(query),
  ["noc-desc-embedding"],
  { revalidate: 60 * 60 * 24 }
);

// ─── Constants ────────────────────────────────────────────────────────────────
const LONG_QUERY_THRESHOLD = 50
const TITLE_CONFIDENCE_THRESHOLD = 0.55  // P2: raised from 0.30

type SearchMethod =
  | "title-embedding"
  | "title-keyword"
  | "hybrid-embedding"
  | "keyword"
  | "keyword-raw"
  | "needs-more-info"
  | "comparison"
  | "off-topic"

type QueryType = "short" | "long"

function wordCount(message: string): number {
  return message.trim().split(/\s+/).filter(Boolean).length
}

function classifyQuery(message: string): QueryType {
  const wc = wordCount(message)
  console.log("[ROUTE] word count:", wc)
  return wc >= LONG_QUERY_THRESHOLD ? "long" : "short"
}

/** Long path if the latest turn is long, or recent transcript is long (e.g. job paste + short follow-up). */
function effectiveQueryType(messages: Message[], latestUserMessage: string): QueryType {
  if (classifyQuery(latestUserMessage) === "long") return "long"
  const prior = messages.slice(0, -1)
  if (prior.length === 0) return "short"
  const recent = prior
    .slice(-6)
    .map((m) => m.content)
    .join("\n")
  const wcRecent = wordCount(recent)
  console.log("[ROUTE] recent transcript word count (last 6 msgs):", wcRecent)
  return wcRecent >= LONG_QUERY_THRESHOLD ? "long" : "short"
}

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT_DB_FIRST = `You are a Canadian immigration NOC 2021 assistant.

You will receive a DATABASE CONTEXT: a numbered list of NOC candidates. Each has a noc_code.

RULES:
- You MUST set noc_code to exactly one value from that list (no other codes).
- Always choose the single best-fitting candidate, even when the fit is imperfect or the user was vague.
- Treat no_match as extremely rare: use no_match:true ONLY if the user's job is unrelated to every candidate
  (nothing in the list could plausibly describe their role or industry). If any candidate is in the ballpark, pick it.
- Do not refuse to choose. Do not say you cannot match. Prefer the closest option and explain the limitation in explanation.
- Check the list of alternate job titles carefully — the user's job title may be listed there as a known variant of this occupation.
- If the latest user message is a short follow-up (pronouns like "that", "this code", "the first one", "TEER?", "duties?"),
  combine it with "Conversation so far" to infer which occupation they mean; keep the same role unless they clearly change topic.
- NEVER reference internal database field names (example_titles, noc_code, job_title, class_definition, etc.) in any human-readable text.
  Write as if speaking directly to the user. Say "your job title appears in the list of known titles for this occupation" instead of "found in example_titles".

OUTPUT ORDER (in the JSON, reflect this in your content):
1) Give the best choice (noc_code + explanation + confidence + duties as usual).
2) follow_up: use ONLY if confidence is strictly below 75 — one short clarifying question to sharpen the match.
   If confidence is 75 or higher, follow_up MUST be "" (empty string).

For explanation (used internally for conversation history, NOT displayed as the Summary):
- Write ONE concise sentence explaining why this NOC code is the best match for the user's query.
- Focus on the match reason (e.g. job title alignment, described duties) — not a description of the occupation itself.
- Keep it under 25 words.

For example_duties:
- Extract 7-8 key duties directly from the job_description field of the chosen candidate in the DATABASE CONTEXT.
- Rewrite each duty as a detailed active-voice sentence starting with a verb (aim for 10-20 words per duty — enough context to be meaningful, not just a label).
- Do NOT invent duties from general knowledge — base them solely on the job_description text provided.
- If job_description is absent or very short, fall back to the class_definition or employment_requirements of the same candidate.

Respond ONLY with valid JSON (no markdown, no code blocks, no extra text):
{
  "noc_code": "XXXXX",
  "no_match": false,
  "confidence": 85,
  "explanation": "2-3 sentences describing the occupation based on its class definition, representative duties, and key requirements — not match quality.",
  "follow_up": "Question only if confidence < 75; otherwise \"\"",
  "example_duties": ["duty 1", "duty 2", "duty 3", "duty 4", "duty 5", "duty 6", "duty 7"]
}

When no_match is true (only when utterly unrelated to all rows): "noc_code": "", confidence 0-35, explanation must say why,
follow_up may suggest how to rephrase. Otherwise always no_match:false.

TEER (for explanation tone only; eligibility uses the database teer column):
0 = Management, 1 = university, 2-3 = college/apprenticeship, 4 = high school, 5 = none.`;

// ─── Comparison prompt ────────────────────────────────────────────────────────

const SYSTEM_PROMPT_COMPARISON = `You are a Canadian immigration NOC 2021 assistant comparing two occupations.

You will receive two DATABASE CONTEXT blocks — one for each occupation the user is comparing.
Each block is labelled "OCCUPATION A" and "OCCUPATION B" and contains the best-matching DB candidate.

RULES:
- Use ONLY the noc_code from each respective context block.
- For each item write a concise explanation (2-3 sentences) describing that occupation and how it relates to the user's question.
- pr_eligible is true when teer is 0, 1, 2, or 3.
- Keep example_duties to 3 items maximum.
- summary: 2-4 sentences on the key differences relevant to Canadian immigration (TEER, PR eligibility, education, typical workplace).
- NEVER reference internal database field names (example_titles, job_title, class_definition, noc_code, employment_requirements, etc.) in any human-readable text field (explanation, summary, pr_note).
  Write naturally as if speaking to the user. Say "this occupation is also known as X" instead of "found in example_titles".

Respond ONLY with valid JSON (no markdown, no code blocks, no extra text):
{
  "items": [
    {
      "noc_code": "XXXXX",
      "occupation_title": "...",
      "teer": 3,
      "broad_category": "...",
      "major_group": "...",
      "education_typically_required": "...",
      "example_duties": ["duty 1", "duty 2", "duty 3"],
      "pr_eligible": true,
      "pr_note": "...",
      "explanation": "..."
    },
    {
      "noc_code": "XXXXX",
      "occupation_title": "...",
      "teer": 4,
      "broad_category": "...",
      "major_group": "...",
      "education_typically_required": "...",
      "example_duties": ["duty 1", "duty 2", "duty 3"],
      "pr_eligible": false,
      "pr_note": "...",
      "explanation": "..."
    }
  ],
  "summary": "Key differences and immigration implications."
}`;

// ─── Clarifying question prompt (P3) ─────────────────────────────────────────


// ─── Helpers ──────────────────────────────────────────────────────────────────

function nonEmptyString(value: unknown): string | undefined {
  if (value == null) return undefined;
  const s = String(value).trim();
  return s.length > 0 ? s : undefined;
}

function normalizeNocCode(code: string): string {
  return String(code ?? "").trim();
}

function parseTeer(v: unknown): 0 | 1 | 2 | 3 | 4 | 5 {
  const n = typeof v === "number" ? v : parseInt(String(v), 10);
  if (n === 0 || n === 1 || n === 2 || n === 3 || n === 4 || n === 5) {
    return n as 0 | 1 | 2 | 3 | 4 | 5;
  }
  return 5;
}

function parseDbTeer(row: NocDbRow): 0 | 1 | 2 | 3 | 4 | 5 {
  if (row.teer == null || row.teer === "") return 5;
  return parseTeer(row.teer);
}

function prEligibleFromTeer(teer: 0 | 1 | 2 | 3 | 4 | 5): boolean {
  return teer <= 3;
}

function prNoteFromTeer(teer: 0 | 1 | 2 | 3 | 4 | 5, eligible: boolean): string {
  if (eligible) {
    return "TEER 0-3 is generally eligible for Express Entry federal economic programs (subject to your full profile).";
  }
  return `TEER ${teer} is not eligible for federal Express Entry economic programs (TEER 4-5). Provincial or other pathways may still apply.`;
}

/** P1: include truncated job_description for richer LLM context. */
function buildDbContext(rows: NocDbRow[]): string {
  return rows
    .map((r, i) => {
      const teer =
        r.teer != null && r.teer !== ""
          ? String(r.teer).trim()
          : "unknown";
      const lines = [
        `--- Candidate ${i + 1} ---`,
        `noc_code: ${r.noc_code}`,
        `job_title: ${r.job_title}`,
        `teer: ${teer}`,
        `broad_category: ${r.broad_category ?? ""}`,
        `major_group: ${r.major_group ?? ""}`,
        `example_titles: ${r.example_titles ?? ""}`,
        `class_definition: ${r.class_definition ?? ""}`,
        `employment_requirements: ${r.employment_requirements ?? ""}`,
      ];
      const desc = r.job_description?.trim();
      if (desc) {
        lines.push(`job_description: ${desc.slice(0, 200)}${desc.length > 200 ? "…" : ""}`);
      }
      return lines.join("\n");
    })
    .join("\n\n");
}

type AiChoice = {
  noc_code: string;
  no_match: boolean;
  confidence: number;
  explanation: string;
  follow_up: string;
  example_duties: string[];
};

function coerceAiChoice(raw: Record<string, unknown>): AiChoice {
  const duties = Array.isArray(raw.example_duties)
    ? (raw.example_duties as unknown[]).map((d) => String(d))
    : [];

  const conf =
    typeof raw.confidence === "number"
      ? raw.confidence
      : parseFloat(String(raw.confidence ?? "0")) || 0;

  return {
    noc_code: String(raw.noc_code ?? "").trim(),
    no_match: Boolean(raw.no_match),
    confidence: Math.min(100, Math.max(0, conf)),
    explanation: String(raw.explanation ?? ""),
    follow_up: String(raw.follow_up ?? ""),
    example_duties: duties,
  };
}

function buildResultFromDbAndAi(
  row: NocDbRow,
  ai: AiChoice,
  alternateRows: NocDbRow[],
  options: {
    codeCorrected?: boolean;
    confidenceOverride?: number;
    matchSimilarity?: number;
  }
): NocResult {
  const teer = parseDbTeer(row);
  const prEligible = prEligibleFromTeer(teer);
  const confidence =
    options.confidenceOverride !== undefined
      ? options.confidenceOverride
      : ai.confidence;

  const sim = options.matchSimilarity;
  const matchSimilarity =
    typeof sim === "number" && Number.isFinite(sim) && sim > 0
      ? Math.min(1, Math.max(0, sim > 1 ? sim / 100 : sim))
      : undefined;

  return {
    noc_code: normalizeNocCode(row.noc_code),
    occupation_title: nonEmptyString(row.job_title) ?? "",
    teer,
    broad_category: String(row.broad_category ?? ""),
    major_group: String(row.major_group ?? ""),
    confidence,
    ...(matchSimilarity !== undefined ? { match_similarity: matchSimilarity } : {}),
    example_duties: ai.example_duties.slice(0, 8),
    pr_eligible: prEligible,
    pr_note: prNoteFromTeer(teer, prEligible),
    alternate_codes: alternateRows.map((r) => ({
      code: normalizeNocCode(r.noc_code),
      title: nonEmptyString(r.job_title) ?? r.noc_code,
    })),
    explanation: ai.explanation,
    follow_up: ai.follow_up,
    employment_requirements: nonEmptyString(row.employment_requirements),
    example_titles: nonEmptyString(row.example_titles),
    class_definition: nonEmptyString(row.class_definition),
    job_description: nonEmptyString(row.job_description),
    code_corrected: options.codeCorrected ? true : undefined,
  };
}

function getLatestUserMessage(messages: Message[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") return messages[i].content.trim();
  }
  return "";
}

const RETRIEVAL_MAX_TOTAL = 8000
const RETRIEVAL_MAX_SNIPPET = 1200
const RETRIEVAL_MAX_PRIOR_MESSAGES = 12

function truncateForContext(s: string, max: number): string {
  const t = s.trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

/**
 * Prior turns + latest line so title extraction / embeddings / keyword fallback
 * can resolve follow-ups ("Is that TEER 3?", "what about the nurse one") using session context.
 */
function buildRetrievalContext(messages: Message[], latestUserMessage: string): string {
  const prior = messages.slice(0, -1)
  if (prior.length === 0) return latestUserMessage

  const tail = prior.slice(-RETRIEVAL_MAX_PRIOR_MESSAGES)
  const parts = tail.map((m) => {
    const c = truncateForContext(m.content, RETRIEVAL_MAX_SNIPPET)
    return `${m.role}: ${c}`
  })
  let block = ["Previous conversation (most recent last):", ...parts].join("\n")
  const suffix = `\n\n---\nCurrent user message:\n${latestUserMessage}`
  const maxBlock = Math.max(0, RETRIEVAL_MAX_TOTAL - suffix.length)
  if (block.length > maxBlock) {
    block = truncateForContext(block, maxBlock)
  }
  return block + suffix
}

function buildLlmUserContent(
  dbResults: NocDbRow[],
  messages: Message[],
  latestUserMessage: string,
  searchMethod: string
): string {
  const prior = messages.slice(0, -1);
  const historyBlock =
    prior.length > 0
      ? ["Conversation so far:", ...prior.map((m) => `${m.role}: ${m.content}`), ""].join("\n")
      : "";

  return [
    `DATABASE CONTEXT (retrieved via ${searchMethod}) — these are the ONLY valid noc_code values you may return:`,
    "",
    buildDbContext(dbResults),
    "",
    historyBlock,
    "Latest user message:",
    latestUserMessage,
  ].join("\n");
}

/** Default Sonnet for NOC answers; override with ANTHROPIC_NOC_MODEL. */
const DEFAULT_ANTHROPIC_NOC_MODEL = "claude-sonnet-4-6";

function resolveAnthropicNocModel(): string {
  const v = process.env.ANTHROPIC_NOC_MODEL?.trim();
  if (v) return v;
  return DEFAULT_ANTHROPIC_NOC_MODEL;
}

async function callAnthropic(
  system: string,
  userContent: string
): Promise<{ text: string; raw: unknown }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set.");

  const model = resolveAnthropicNocModel();

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 800,
      system,
      messages: [{ role: "user", content: userContent }],
    }),
  });

  const raw = await res.json().catch(() => ({}));
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`.trim();
    const r = raw as Record<string, unknown>;
    if (r?.error && typeof r.error === "object" && r.error !== null && "message" in r.error) {
      msg = String((r.error as { message: unknown }).message);
    } else if (Object.keys(r).length > 0) {
      msg = JSON.stringify(raw);
    }
    throw new Error(`Anthropic API error: ${msg}`);
  }

  const textBlocks = (raw as { content?: Array<{ type?: string; text?: string }> }).content;
  const text = Array.isArray(textBlocks)
    ? textBlocks.map((b) => (b.type === "text" ? (b.text ?? "") : "")).join("")
    : "";

  return { text, raw };
}

/** P3: Dynamic clarifying question from Haiku when similarity is too low. */

/** Builds an AI-generated comparison table for the top 3 alternates using their full DB rows. */
async function buildAlternatesComparison(
  candidates: Array<{ code: string; title: string; row: NocDbRow }>,
  userQuery: string
): Promise<{ dimensions: string[]; entries: { code: string; values: string[] }[] } | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || candidates.length === 0) return null;

  const context = candidates
    .map(
      (c) =>
        `NOC ${c.code}: ${c.title}\n` +
        `  TEER: ${c.row.teer ?? "?"}\n` +
        `  Class: ${(c.row.class_definition ?? "").slice(0, 250)}\n` +
        `  Requirements: ${(c.row.employment_requirements ?? "").slice(0, 200)}`
    )
    .join("\n\n");

  const prompt =
    `User asked: "${userQuery}"\n\n` +
    `Top matching NOC codes:\n${context}\n\n` +
    `Pick exactly 3 concise dimensions that best differentiate these occupations ` +
    `(e.g. "Work setting", "Supervision level", "Key licence", "Typical employer", "Education level").\n` +
    `Return ONLY valid JSON — no markdown, no explanation:\n` +
    `{"dimensions":["D1","D2","D3"],"entries":[{"code":"XXXX","values":["v1","v2","v3"]},...]}\n` +
    `Each value must be 3-8 words. Include one entry per NOC code listed above.`;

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
        max_tokens: 512,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) return null;
    const raw = await res.json().catch(() => null);
    const textBlocks = (raw as { content?: Array<{ type?: string; text?: string }> } | null)?.content;
    const text = Array.isArray(textBlocks)
      ? textBlocks.map((b) => (b.type === "text" ? (b.text ?? "") : "")).join("").trim()
      : "";

    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      dimensions?: string[];
      entries?: { code: string; values: string[] }[];
    };
    if (!Array.isArray(parsed.dimensions) || !Array.isArray(parsed.entries)) return null;
    return { dimensions: parsed.dimensions, entries: parsed.entries };
  } catch {
    return null;
  }
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    const { requirePremium, authErrorResponse } = await import("@/lib/auth-server");
    try {
      await requirePremium();
    } catch (authErr) {
      const res = authErrorResponse(authErr);
      if (res) return res;
      throw authErr;
    }

    const body = (await req.json()) as { messages?: Message[]; conversationState?: string };
    const messages = body.messages;
    const conversationState = body.conversationState;  // P4

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "messages array required" }, { status: 400 });
    }

    const latestUserMessage = getLatestUserMessage(messages);
    if (!latestUserMessage) {
      return NextResponse.json({ error: "No user message found" }, { status: 400 });
    }

    const retrievalContext = buildRetrievalContext(messages, latestUserMessage)

    // ── P5: Classify intent (single Haiku call) ───────────────────────────────
    const intent = await classifyIntent(retrievalContext)
    console.log(
      "[ROUTE] intent:", intent.type,
      "query" in intent ? `query="${intent.query}"` : "terms" in intent ? `terms=${JSON.stringify(intent.terms)}` : ""
    )

    // ── P6: Off-topic redirect ────────────────────────────────────────────────
    if (intent.type === "off_topic") {
      return NextResponse.json({
        result: null,
        redirect: {
          message: "That doesn't look like a Canadian occupation or immigration question. I'm here to help you find your NOC code and understand your Express Entry eligibility.",
          suggestions: [
            "Describe your job title and main daily duties",
            "Mention where you work (hospital, office, construction site, home care…)",
            "Include any licenses or credentials relevant to your role",
          ],
        },
        searchMethod: "off-topic",
        queryType: "short",
      })
    }

    // ── P5 + P6: Comparison path with hybrid search per term ─────────────────
    if (intent.type === "comparison") {
      console.log("[ROUTE] comparison intent:", intent.terms)
      const [termA, termB] = intent.terms

      // P6: Hybrid search per term instead of title-only
      const [[titleResA, descResA], [titleResB, descResB]] = await Promise.all([
        Promise.all([cachedTitleEmbedding(termA), cachedDescEmbedding(termA)]),
        Promise.all([cachedTitleEmbedding(termB), cachedDescEmbedding(termB)]),
      ])

      const mergedA = mergeByHighestSimilarity(titleResA.results, descResA, 3)
      const mergedB = mergeByHighestSimilarity(titleResB.results, descResB, 3)

      console.log("[ROUTE] comparison mergedA:", mergedA.map((r) => r.noc_code))
      console.log("[ROUTE] comparison mergedB:", mergedB.map((r) => r.noc_code))

      const rowA = mergedA[0] ?? null
      const rowB = mergedB[0] ?? null

      if (rowA && rowB) {
        const contextA = buildDbContext([rowA])
        const contextB = buildDbContext([rowB])
        const comparisonUserContent = [
          "OCCUPATION A:",
          contextA,
          "",
          "OCCUPATION B:",
          contextB,
          "",
          "User question:",
          latestUserMessage,
        ].join("\n")

        const { text: compText } = await callAnthropic(SYSTEM_PROMPT_COMPARISON, comparisonUserContent)

        let compParsed: Record<string, unknown> | null = null
        try {
          const m = compText.match(/\{[\s\S]*\}/)
          if (m) compParsed = JSON.parse(m[0]) as Record<string, unknown>
        } catch {
          compParsed = null
        }

        if (compParsed && Array.isArray(compParsed.items) && compParsed.items.length >= 2) {
          const rawItems = compParsed.items as Record<string, unknown>[]
          const items: NocComparisonItem[] = rawItems.slice(0, 2).map((item) => {
            const teerRaw = typeof item.teer === "number"
              ? item.teer
              : parseInt(String(item.teer ?? "5"), 10)
            const teer = [0, 1, 2, 3, 4, 5].includes(teerRaw) ? teerRaw : 5
            const prEligible = teer <= 3
            const prNote = prEligible
              ? "TEER 0-3 is generally eligible for Express Entry federal economic programs (subject to your full profile)."
              : `TEER ${teer} is not eligible for federal Express Entry economic programs (TEER 4-5). Provincial or other pathways may still apply.`
            return {
              noc_code: String(item.noc_code ?? "").trim(),
              occupation_title: String(item.occupation_title ?? ""),
              teer,
              broad_category: String(item.broad_category ?? ""),
              major_group: String(item.major_group ?? ""),
              education_typically_required: String(item.education_typically_required ?? ""),
              example_duties: Array.isArray(item.example_duties)
                ? (item.example_duties as unknown[]).map(String).slice(0, 3)
                : [],
              pr_eligible: typeof item.pr_eligible === "boolean" ? item.pr_eligible : prEligible,
              pr_note: String(item.pr_note ?? prNote),
              explanation: String(item.explanation ?? ""),
            }
          })

          const compResult: NocComparisonResult = {
            items,
            summary: String(compParsed.summary ?? ""),
          }

          // P1: strip raw.anthropic from success response
          return NextResponse.json({
            comparison: compResult,
            searchMethod: "comparison",
            queryType: "short",
          })
        }

        console.warn("[ROUTE] comparison parse failed, falling through to single-result path")
        return NextResponse.json({
          result: null,
          searchMethod: "comparison",
          queryType: "short",
          parseError: true,
          raw: { text: compText },  // P1: keep only text, no anthropic payload
        })
      }

      console.warn("[ROUTE] comparison: could not find DB rows for one or both terms")
      return NextResponse.json({
        result: null,
        searchMethod: "comparison",
        queryType: "short",
        message: `Could not find database entries for "${termA}" and/or "${termB}". Try being more specific about the occupation titles.`,
      })
    }

    // ── Extract search query from intent (replaces extractJobTitleWithAI) ─────
    const searchQuery =
      "query" in intent && intent.query ? intent.query : latestUserMessage

    // ── Step 1: Classify query length (latest OR recent transcript) ───────────
    const queryType: QueryType = effectiveQueryType(messages, latestUserMessage)
    console.log("[ROUTE] queryType:", queryType)
    console.log("[ROUTE] searchQuery:", searchQuery)
    if (retrievalContext !== latestUserMessage) {
      console.log("[ROUTE] retrieval context length:", retrievalContext.length)
    }

    // P4: Skip needs-more-info gate when user already answered a clarifying question
    const skipClarificationGate = conversationState === "awaiting_clarification"

    let dbResults: NocDbRow[] = []
    let searchMethod: SearchMethod = "title-embedding"

    // ── LONG PATH (>= 50 words) ───────────────────────────────────────────────
    if (queryType === "long") {
      console.log("[ROUTE] long path — running stage 1 + stage 2 in parallel")

      const [titleRes, descResults] = await Promise.all([
        cachedTitleEmbedding(searchQuery),
        cachedDescEmbedding(retrievalContext),
      ])

      console.log("[ROUTE] stage 1 top similarity:", titleRes.topSimilarity)
      console.log("[ROUTE] stage 2 results:", descResults.length)

      dbResults = mergeByHighestSimilarity(titleRes.results, descResults, 8)
      searchMethod = "hybrid-embedding"

      console.log("[ROUTE] merged results:", dbResults.map((r) => r.noc_code))

    // ── SHORT PATH (< 50 words) ───────────────────────────────────────────────
    // Extract job title from the question, then search job_title/example_titles
    // with keywords in parallel with title embedding.
    } else {
      const jobTitle = primaryJobTitleFromQuery(searchQuery, latestUserMessage)
      const keywordQuery =
        extractKeywords(jobTitle) || extractKeywords(searchQuery) || jobTitle

      console.log("[ROUTE] short path — title embedding + keyword column search")
      console.log("[ROUTE] jobTitle:", jobTitle, "| keywordQuery:", keywordQuery)

      const [titleRes, keywordRows] = await Promise.all([
        cachedTitleEmbedding(jobTitle),
        searchNocByKeyword(keywordQuery),
      ])

      const merged = mergeTitleEmbeddingAndKeyword(titleRes.results, keywordRows, 8)
      const topSimilarity = merged[0]?.similarity ?? 0

      console.log("[ROUTE] stage 1 embed top:", titleRes.topSimilarity)
      console.log("[ROUTE] keyword hits:", keywordRows.map((r) => r.noc_code))
      console.log("[ROUTE] merged top similarity:", topSimilarity)

      if (!skipClarificationGate && topSimilarity < TITLE_CONFIDENCE_THRESHOLD) {
        if (merged.length === 0) {
          console.log("[ROUTE] short path — no merged candidates, fall through")
          dbResults = []
          searchMethod = "title-keyword"
        } else {
          console.log("[ROUTE] low confidence — returning selectable top matches")

          const top3WithRows = merged.slice(0, 3).map((r) => ({
            code: r.noc_code,
            title: r.job_title,
            row: r as NocDbRow,
          }))

          const comparison = await buildAlternatesComparison(top3WithRows, latestUserMessage)
          const shown = merged.slice(0, 5)
          const n = Math.min(3, shown.length)
          const clarifyingMessage = comparison
            ? `Here are the top ${n} matches based on your search. If you provide more details about your job duties and where you work, I can find a better match — or review the differences in the table below.`
            : `Here are the top ${n} matches based on your search. Select one below, or add more detail about your job duties and workplace so I can narrow it down.`

          return NextResponse.json({
            result: null,
            searchMethod: "needs-more-info",
            needsMoreInfo: true,
            queryType,
            alternates: shown.map((r) => ({
              code: String(r.noc_code ?? "").trim(),
              title: String(r.job_title ?? "").trim(),
              similarity: r.similarity ?? 0,
            })),
            message: clarifyingMessage,
            ...(comparison ? { alternatesComparison: comparison } : {}),
          })
        }
      } else if (skipClarificationGate) {
        // P4: Second turn after clarification — hybrid + keep keyword hits
        console.log("[ROUTE] awaiting_clarification — promoting to hybrid path")
        const descResults = await cachedDescEmbedding(retrievalContext)
        const hybrid = mergeByHighestSimilarity(titleRes.results, descResults, 8)
        dbResults = mergeTitleEmbeddingAndKeyword(hybrid, keywordRows, 8)
        searchMethod = "hybrid-embedding"
        console.log("[ROUTE] hybrid+keyword results:", dbResults.map((r) => r.noc_code))
      } else {
        console.log(
          `[ROUTE] confident short match (>=${TITLE_CONFIDENCE_THRESHOLD}) — title+keyword`
        )
        dbResults = merged
        searchMethod = "title-keyword"
      }
    }

    // ── Keyword fallback — if short/long retrieval still empty ────────────────
    if (dbResults.length === 0) {
      const fallbackTitle = primaryJobTitleFromQuery(searchQuery, latestUserMessage)
      const fallbackKw = extractKeywords(fallbackTitle) || fallbackTitle
      console.log("[ROUTE] retrieval empty — keyword fallback:", fallbackKw)
      dbResults = await searchNocByKeyword(fallbackKw)
      searchMethod = "keyword"
    }

    if (dbResults.length === 0) {
      console.log("[ROUTE] keyword empty — raw keyword fallback")
      const rawSource =
        messages.length > 1 ? extractKeywords(retrievalContext) : extractKeywords(latestUserMessage)
      dbResults = await searchNocByKeyword(rawSource)
      searchMethod = "keyword-raw"
    }

    if (!dbResults.length) {
      // P6: Redirect instead of plain message for no-result case
      return NextResponse.json({
        result: null,
        redirect: {
          message: "No matching occupations found. Let me help you narrow it down.",
          suggestions: [
            "Describe your main daily duties in detail",
            "Mention where you work (e.g. hospital, office, construction site)",
            "Include any licenses or credentials you hold",
            "Specify your industry or sector",
          ],
        },
        searchMethod,
        queryType,
      });
    }

    console.log(`[ROUTE] using ${searchMethod}, candidates:`, dbResults.map((r) => r.noc_code))

    // ── Build prompt and call Claude ──────────────────────────────────────────
    const llmUserContent = buildLlmUserContent(dbResults, messages, latestUserMessage, searchMethod)
    const { text, raw } = await callAnthropic(SYSTEM_PROMPT_DB_FIRST, llmUserContent)

    // ── Parse Claude response ─────────────────────────────────────────────────
    let parsed: Record<string, unknown> | null = null;
    try {
      const match = text.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    if (!parsed) {
      return NextResponse.json({
        result: null,
        searchMethod,
        queryType,
        raw: { text },  // P1: only text, no raw.anthropic
        parseError: true,
      });
    }

    const ai = coerceAiChoice(parsed)
    const codeSet = new Set(dbResults.map((r) => normalizeNocCode(r.noc_code)))

    // ── P6: Handle no_match — return redirect instead of plain message ────────
    if (ai.no_match) {
      const msg =
        nonEmptyString(ai.explanation) ||
        "No suitable match found. Try describing your job title, main duties, and industry.";

      const suggestions = [
        "Describe your main daily duties in more detail",
        "Mention the type of workplace (hospital, office, factory, home care…)",
        "Include any special licenses or credentials you hold",
      ];
      if (ai.follow_up?.trim()) suggestions.unshift(ai.follow_up.trim());

      return NextResponse.json({
        result: null,
        redirect: { message: msg, suggestions },
        searchMethod,
        queryType,
      });
    }

    // ── Match AI choice to DB row ─────────────────────────────────────────────
    let chosenRow: NocDbRow | null = null;
    let codeCorrected = false;
    const wanted = normalizeNocCode(ai.noc_code)

    if (wanted && codeSet.has(wanted)) {
      chosenRow = dbResults.find((r) => normalizeNocCode(r.noc_code) === wanted) ?? null;
    } else {
      console.warn(`[ROUTE] AI returned "${wanted}" not in DB — using top result`)
      chosenRow = dbResults[0]
      codeCorrected = true
    }

    if (!chosenRow) {
      return NextResponse.json({
        result: null,
        searchMethod,
        queryType,
        message: "No match found",
      });
    }

    // ── Build final result ────────────────────────────────────────────────────
    const chosenCode = normalizeNocCode(chosenRow.noc_code)
    const alternateRows = dbResults.filter((r) => normalizeNocCode(r.noc_code) !== chosenCode)

    let confidence = ai.confidence
    if (codeCorrected) confidence = Math.min(confidence, 65)

    const rowSim = (chosenRow as NocDbRow & { similarity?: number }).similarity
    const matchSimilarity =
      typeof rowSim === "number" && Number.isFinite(rowSim) ? rowSim : undefined

    let result = buildResultFromDbAndAi(chosenRow, ai, alternateRows, {
      codeCorrected,
      confidenceOverride: confidence,
      matchSimilarity,
    })

    if (result.confidence >= 75) {
      result = { ...result, follow_up: "" }
    }

    // P1: Strip raw.anthropic from success response
    return NextResponse.json({
      result,
      searchMethod,
      queryType,
    });

  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Unknown error";
    console.error("[ROUTE] unhandled error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
