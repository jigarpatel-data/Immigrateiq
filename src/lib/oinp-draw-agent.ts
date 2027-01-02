import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { callAnthropic, parseJsonObject } from "@/lib/anthropic-client";
import { isWithinTorontoScheduleWindow } from "@/lib/express-entry-draw-agent";
import {
  getSupabaseConfigError,
  getSupabaseServerClient,
} from "@/lib/supabase/server-client";

export const OINP_INVITATIONS_URL =
  "https://www.ontario.ca/page/ontario-immigrant-nominee-program-oinp-invitations-apply";
export const OINP_UPDATES_BASE_URL = "https://www.ontario.ca/page";
export const OINP_PROGRAM_ID = "program_2";
export const OINP_PROGRAM_NAME = "OINP (Ontario Immigrant Nominee Program)";

const FETCH_TIMEOUT_MS = 20_000;
const OCCUPATION_BATCH_SIZE = 100;
const NOC_SCAN_PAGE_SIZE = 1000;
const USER_AGENT =
  "Mozilla/5.0 (compatible; ImmigrateIQ-OinpDrawSyncAgent/1.0; +https://github.com/jigarpatel-data/Immigrateiq)";

export type OinpTeerTier = "teer_0_3" | "teer_4_5" | "all";

export interface OinpDrawNocEntry {
  nocCode: string;
  occupation: string;
}

export interface ParsedOinpDraw {
  drawDate: string; // YYYY-MM-DD
  streamTitle: string; // e.g. "Ontario Workforce Priority Stream"
  categoryKey: string; // e.g. "healthcare" | "francophone" | "general" | "northern_ontario" | ...
  teerTier: OinpTeerTier;
  heading: string;
  scoreCutoff: string | null;
  scoreRangeText: string;
  invitations: string;
  profilesCreated: string | null;
  eligibilitySummary: string;
  otherDetails: string;
  link: string;
  nocs: OinpDrawNocEntry[];
  source: "merged" | "invitations_only" | "updates_only" | "ai_extracted";
}

export interface OinpStreamRow {
  id?: number | null;
  stream_id: string;
  program_id: string | null;
  program_name: string | null;
  stream_name: string | null;
  type: string | null;
  status: string | null;
  program_requirement: string | null;
}

export interface CreatedOinpStreamSummary {
  streamId: string;
  streamName: string;
  trigger: string;
  source: "canonical" | "ai_anthropic" | "ai_openai" | "fallback";
  reason: string;
}

export interface SyncedOinpDrawSummary {
  drawDate: string;
  streamId: string;
  scoreCutoff: string | null;
  invitations: string;
  nocCount: number;
  link: string;
  source: ParsedOinpDraw["source"];
}

export interface SyncOinpOptions {
  dryRun?: boolean;
  respectTorontoWindow?: boolean;
  repairExisting?: boolean;
  now?: Date;
}

export interface SyncOinpResult {
  ok: boolean;
  checkedAt: string;
  dryRun: boolean;
  torontoWindow: {
    inWindow: boolean;
    torontoWeekday: string;
    torontoHour: number;
    torontoTimestamp: string;
  };
  skippedReason?: string;
  pagesChecked: string[];
  expiredStreamsSkipped: string[];
  totalParsedDraws: number;
  alreadyExisting: number;
  insertedCount: number;
  repairedCount: number;
  insertedOccupationsCount: number;
  existingOccupationsCount: number;
  createdStreams: CreatedOinpStreamSummary[];
  syncedDraws: SyncedOinpDrawSummary[];
  warnings: string[];
  errors: string[];
}

type InvitationsRow = {
  streamTitle: string;
  drawDate: string;
  invitations: string;
  profilesCreated: string | null;
  scoreCutoff: string | null;
  scoreRangeText: string;
  notesText: string;
  categoryKey: string;
  teerTier: OinpTeerTier;
  linkedUpdatesUrls: string[];
};

type UpdatesSubTier = {
  drawDate: string;
  streamTitle: string;
  heading: string;
  categoryKey: string;
  teerTier: OinpTeerTier;
  scoreCutoff: string | null;
  scoreRangeText: string;
  totalInvitations: string | null;
  eligibilitySummary: string;
  link: string;
  nocs: OinpDrawNocEntry[];
  aiExtracted?: boolean;
};

export type UnparsedOinpSection = {
  heading: string;
  sectionUrl: string;
  year: number;
  readableText: string;
};

type CanonicalOinpStreamRule = {
  streamTitleMatch: RegExp;
  categoryKey: string;
  teerTier?: OinpTeerTier;
  stream_id: string;
  stream_name: string;
  program_requirement: string;
};

const EXPIRED_OINP_STREAM_PATTERNS: RegExp[] = [
  /employer job offer/i,
  /foreign worker stream/i,
  /international student stream/i,
  /in-?demand skills/i,
  /masters?\s*(?:and\s*phd\s*)?graduate/i,
  /phd\s*graduate/i,
  /human capital priorities/i,
  /skilled trades stream/i,
  /french-?speaking skilled worker/i,
  /entrepreneur stream/i,
];

const NON_DRAW_UPDATE_PATTERNS: RegExp[] = [
  /allocation reached/i,
  /portal now open/i,
  /redesign/i,
  /contravention/i,
  /publishing orders/i,
  /scoring factor/i,
  /web pages updated/i,
  /regulatory amendments/i,
  /regional economic development through immigration \(redi\) initiative$/i,
];

const CANONICAL_OINP_STREAM_RULES: CanonicalOinpStreamRule[] = [
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "healthcare",
    teerTier: "teer_0_3",
    stream_id: "oinp_owps_healthcare_teer_0_3",
    stream_name: "Ontario Workforce Priority — Healthcare (TEER 0–3)",
    program_requirement:
      "Ontario Workforce Priority Stream — targeted Healthcare occupations (TEER 0–3)",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "healthcare",
    teerTier: "teer_4_5",
    stream_id: "oinp_owps_healthcare_teer_4_5",
    stream_name: "Ontario Workforce Priority — Healthcare (TEER 4–5)",
    program_requirement:
      "Ontario Workforce Priority Stream — targeted Healthcare occupations (TEER 4–5)",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "francophone",
    teerTier: "teer_0_3",
    stream_id: "oinp_owps_francophone_teer_0_3",
    stream_name: "Ontario Workforce Priority — Francophone (TEER 0–3)",
    program_requirement:
      "Ontario Workforce Priority Stream — targeted Francophone candidates (TEER 0–3)",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "francophone",
    teerTier: "teer_4_5",
    stream_id: "oinp_owps_francophone_teer_4_5",
    stream_name: "Ontario Workforce Priority — Francophone (TEER 4–5)",
    program_requirement:
      "Ontario Workforce Priority Stream — targeted Francophone candidates (TEER 4–5)",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "general",
    stream_id: "oinp_owps_general",
    stream_name: "Ontario Workforce Priority — General",
    program_requirement: "Ontario Workforce Priority Stream — General draw",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "physicians",
    stream_id: "oinp_owps_physicians",
    stream_name: "Ontario Workforce Priority — Physicians",
    program_requirement:
      "Ontario Workforce Priority Stream — Physicians targeted draw",
  },
  {
    streamTitleMatch: /ontario workforce priority/i,
    categoryKey: "regional",
    stream_id: "oinp_owps_regional",
    stream_name: "Ontario Workforce Priority — Regional",
    program_requirement:
      "Ontario Workforce Priority Stream — Regional targeted draw",
  },
];

const AiOinpStreamDecisionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("match"),
    stream_id: z.string().min(1),
    reason: z.string().min(1),
  }),
  z.object({
    action: z.literal("create"),
    stream_id: z.string().min(1),
    stream_name: z.string().min(2).max(140),
    program_requirement: z.string().max(500).default(""),
    reason: z.string().min(1),
  }),
]);

const AiExtractedOinpSectionSchema = z.object({
  streamTitle: z.string().min(2).max(160),
  drawDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eligibilitySummary: z.string().default(""),
  tiers: z
    .array(
      z.object({
        categoryKey: z.string().min(1).max(60),
        teerTier: z.enum(["teer_0_3", "teer_4_5", "all"]).default("all"),
        scoreCutoff: z
          .union([z.string(), z.number()])
          .nullable()
          .optional()
          .transform((val) => {
            if (val === null || val === undefined) return null;
            const m = String(val).match(/\d+/);
            return m ? m[0]! : null;
          }),
        scoreRangeText: z.string().default("Not specified"),
        invitations: z
          .union([z.string(), z.number()])
          .nullable()
          .optional()
          .transform((val) => {
            if (val === null || val === undefined) return null;
            const digits = String(val).replace(/[,\s]+/g, "");
            return /^\d+$/.test(digits) ? digits : null;
          }),
        nocs: z
          .array(
            z.object({
              nocCode: z.string().regex(/^\d{5}$/),
              occupation: z.string().min(1).max(300),
            })
          )
          .default([]),
      })
    )
    .min(1),
});

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

export function isExpiredOinpStream(label: string): boolean {
  const normalized = label.replace(/\s+/g, " ").trim();
  return EXPIRED_OINP_STREAM_PATTERNS.some((re) => re.test(normalized));
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = parseInt(num, 10);
      return Number.isNaN(code) ? "" : String.fromCharCode(code);
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isNaN(code) ? "" : String.fromCharCode(code);
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&rdquo;/gi, '"')
    .replace(/&ldquo;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[\u00a0\u2011]/g, (ch) => (ch === "\u2011" ? "-" : " "));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractMainHtml(html: string): string {
  const match = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  return match?.[1] ?? html;
}

function parseMonthDayYear(
  raw: string,
  fallbackYear?: number
): string | null {
  const cleaned = stripTags(raw).replace(/\./g, "");
  const fullMatch = cleaned.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,\s*|\s+)(20\d{2})\b/i
  );
  if (fullMatch) {
    const mm = MONTH_MAP[fullMatch[1]!.toLowerCase()];
    if (!mm) return null;
    const dd = String(parseInt(fullMatch[2]!, 10)).padStart(2, "0");
    return `${fullMatch[3]}-${mm}-${dd}`;
  }

  if (fallbackYear) {
    const mdMatch = cleaned.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/i
    );
    if (mdMatch) {
      const mm = MONTH_MAP[mdMatch[1]!.toLowerCase()];
      if (!mm) return null;
      const dd = String(parseInt(mdMatch[2]!, 10)).padStart(2, "0");
      return `${fallbackYear}-${mm}-${dd}`;
    }
  }

  return null;
}

function inferCategoryKey(text: string): string {
  if (/healthcare|health care/i.test(text)) return "healthcare";
  if (/francophone/i.test(text)) return "francophone";
  if (/physician/i.test(text)) return "physicians";
  if (/general draw|\bgeneral\b/i.test(text)) return "general";
  if (/northern ontario/i.test(text)) return "northern_ontario";
  if (/eastern ontario/i.test(text)) return "eastern_ontario";
  if (/southwestern ontario/i.test(text)) return "southwestern_ontario";
  if (/central ontario/i.test(text)) return "central_ontario";
  if (/greater toronto area|\bgta\b/i.test(text)) return "gta";
  if (/\bredi\b|regional economic development/i.test(text)) return "redi";
  if (/regional/i.test(text)) return "regional";
  if (/early childhood/i.test(text)) return "ece";
  if (/tech\b|technology|\bstem\b/i.test(text)) return "tech";
  if (/trades?\b|skilled trade/i.test(text)) return "trades";
  const slug = stripTags(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return slug || "general";
}

function inferTeerTier(text: string): OinpTeerTier {
  if (/TEER\s*4\s*[–—-]\s*5/i.test(text)) return "teer_4_5";
  if (/TEER\s*0\s*[–—-]\s*3/i.test(text)) return "teer_0_3";
  return "all";
}

function sanitizeOinpStreamId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const withPrefix = cleaned.startsWith("oinp_") ? cleaned : `oinp_${cleaned}`;
  const trimmed = withPrefix.slice(0, 60).replace(/_+$/g, "");
  return /^[a-z0-9_]{5,60}$/.test(trimmed) ? trimmed : "oinp_other_stream";
}

function getTorontoCurrentYear(date: Date): number {
  const yearStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
  }).format(date);
  const parsed = parseInt(yearStr, 10);
  return Number.isNaN(parsed) ? date.getUTCFullYear() : parsed;
}

export function parseInvitationsPage(html: string): {
  rows: InvitationsRow[];
  expiredStreamsSkipped: string[];
} {
  const main = extractMainHtml(html);
  const rows: InvitationsRow[] = [];
  const expiredStreamsSkipped: string[] = [];

  const h3Matches = [...main.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)];
  for (let i = 0; i < h3Matches.length; i++) {
    const m = h3Matches[i]!;
    const headingText = stripTags(m[1]!);
    if (!headingText) continue;

    const startIdx = (m.index ?? 0) + m[0].length;
    const nextH3Idx = h3Matches[i + 1]?.index ?? main.length;
    const nextH2Rel = main.slice(startIdx, nextH3Idx).search(/<h2\b/i);
    const endIdx =
      nextH2Rel >= 0 ? startIdx + nextH2Rel : nextH3Idx;
    const sectionHtml = main.slice(startIdx, endIdx);

    const tableMatch = sectionHtml.match(/<table[\s\S]*?<\/table>/i);
    if (!tableMatch) continue;

    if (isExpiredOinpStream(headingText)) {
      if (!expiredStreamsSkipped.includes(headingText)) {
        expiredStreamsSkipped.push(headingText);
      }
      continue;
    }

    const tbodyMatch = tableMatch[0].match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
    const bodyHtml = tbodyMatch?.[1] ?? tableMatch[0];
    const trMatches = [...bodyHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];

    for (const tr of trMatches) {
      const cells = [...tr[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(
        (c) => c[1]!
      );
      if (cells.length < 5) continue;

      const drawDate = parseMonthDayYear(cells[0]!);
      if (!drawDate) continue;

      const invitationsRaw = stripTags(cells[1]!).replace(/[,\s]+/g, "");
      if (!/^\d+$/.test(invitationsRaw)) continue;

      const profilesCreatedText = stripTags(cells[2]!);
      const profilesCreated =
        profilesCreatedText.length > 0 ? profilesCreatedText : null;

      const scoreRangeText = stripTags(cells[3]!) || "Not applicable";
      const scoreMatch = scoreRangeText.match(/\d+/);
      const scoreCutoff = scoreMatch ? scoreMatch[0]! : null;

      const notesHtml = cells[4]!;
      const notesText = stripTags(notesHtml);

      if (isExpiredOinpStream(notesText)) continue;

      const linkedUpdatesUrls: string[] = [];
      for (const linkMatch of notesHtml.matchAll(
        /href=["']([^"']*20\d\d-ontario-immigrant-nominee-program-updates[^"']*)["']/gi
      )) {
        const href = linkMatch[1]!.trim();
        const fullUrl = href.startsWith("http")
          ? href.split("#")[0]!
          : `https://www.ontario.ca${href.startsWith("/") ? "" : "/"}${href.split("#")[0]!}`;
        if (!linkedUpdatesUrls.includes(fullUrl)) {
          linkedUpdatesUrls.push(fullUrl);
        }
      }

      rows.push({
        streamTitle: headingText,
        drawDate,
        invitations: invitationsRaw,
        profilesCreated,
        scoreCutoff,
        scoreRangeText,
        notesText,
        categoryKey: inferCategoryKey(notesText),
        teerTier: inferTeerTier(notesText),
        linkedUpdatesUrls,
      });
    }
  }

  return { rows, expiredStreamsSkipped };
}

function extractNocsFromTable(tableHtml: string): OinpDrawNocEntry[] {
  const results: OinpDrawNocEntry[] = [];
  const tbodyMatch = tableHtml.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  const bodyHtml = tbodyMatch?.[1] ?? tableHtml;
  const trMatches = [...bodyHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];

  for (const tr of trMatches) {
    const cells = [...tr[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) =>
      stripTags(c[1]!)
    );
    if (cells.length === 0) continue;

    let nocCode: string | null = null;
    let occupation = "";

    for (let idx = 0; idx < cells.length; idx++) {
      const cell = cells[idx]!;
      const m = cell.match(/^(?:NOC\s*)?(\d{5})\b(?:\s*[—–:-]+\s*(.+))?$/i);
      if (m) {
        nocCode = m[1]!;
        if (m[2]?.trim()) {
          occupation = m[2].trim();
        } else {
          const companion = cells.find(
            (other, j) =>
              j !== idx &&
              other.length > 1 &&
              !/^(?:TEER\s*)?[0-5]$/i.test(other)
          );
          occupation = companion?.trim() ?? "";
        }
        break;
      }
    }

    if (nocCode && !results.some((n) => n.nocCode === nocCode)) {
      results.push({ nocCode, occupation: occupation || `NOC ${nocCode}` });
    }
  }

  return results;
}

function htmlToCompactReadableText(html: string, maxChars = 16_000): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<(h[1-6]|p|li|tr|div)[^>]*>/gi, "\n")
      .replace(/<t[dh][^>]*>/gi, " | ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
    .slice(0, maxChars);
}

export function parseUpdatesPage(
  html: string,
  year: number,
  pageUrl: string
): {
  subTiers: UpdatesSubTier[];
  expiredSkipped: string[];
  unparsedSections: UnparsedOinpSection[];
} {
  const main = extractMainHtml(html);
  const subTiers: UpdatesSubTier[] = [];
  const expiredSkipped: string[] = [];
  const unparsedSections: UnparsedOinpSection[] = [];

  const headingMatches = [...main.matchAll(/<h([34])([^>]*)>([\s\S]*?)<\/h\1>/gi)];
  for (let i = 0; i < headingMatches.length; i++) {
    const m = headingMatches[i]!;
    const attrs = m[2] ?? "";
    const heading = stripTags(m[3]!);
    if (!heading) continue;

    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
    const sectionUrl = idMatch?.[1] ? `${pageUrl}#${idMatch[1]}` : pageUrl;

    const startIdx = (m.index ?? 0) + m[0].length;
    const nextHeadingIdx = headingMatches[i + 1]?.index ?? main.length;
    const nextH2Rel = main.slice(startIdx, nextHeadingIdx).search(/<h2\b/i);
    const endIdx = nextH2Rel >= 0 ? startIdx + nextH2Rel : nextHeadingIdx;
    const sectionHtml = main.slice(startIdx, endIdx);

    if (isExpiredOinpStream(heading)) {
      if (!expiredSkipped.includes(heading)) {
        expiredSkipped.push(heading);
      }
      continue;
    }

    if (NON_DRAW_UPDATE_PATTERNS.some((re) => re.test(heading))) {
      continue;
    }

    const firstParaMatch = sectionHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const firstParaText = firstParaMatch ? stripTags(firstParaMatch[1]!) : "";
    if (!firstParaText && !/<table\b/i.test(sectionHtml)) continue;

    const looksLikeDraw =
      /invited|general draw|invitations to apply/i.test(heading) ||
      /issued\s+[\d,]+\s+invitations to apply/i.test(firstParaText);
    if (!looksLikeDraw) continue;

    if (isExpiredOinpStream(firstParaText)) {
      if (!expiredSkipped.includes(heading)) {
        expiredSkipped.push(heading);
      }
      continue;
    }

    const drawDate =
      parseMonthDayYear(heading, year) ?? parseMonthDayYear(firstParaText, year);
    if (!drawDate) {
      unparsedSections.push({
        heading,
        sectionUrl,
        year,
        readableText: htmlToCompactReadableText(`<h3>${heading}</h3>\n${sectionHtml}`),
      });
      continue;
    }

    const streamTitleMatch = heading.match(
      /:\s*([^:]+?Stream)\s*(?::|$)/i
    );
    const streamTitle =
      streamTitleMatch?.[1]?.trim() ||
      (/ontario workforce priority/i.test(heading) ||
      /ontario workforce priority/i.test(firstParaText)
        ? "Ontario Workforce Priority Stream"
        : heading.replace(/^[A-Za-z]+\s+\d{1,2}\s*:\s*/, "").trim());

    const invMatch = firstParaText.match(
      /issued\s+([\d,]+)\s+invitations?\s+to\s+apply/i
    );
    const totalInvitations = invMatch?.[1]
      ? invMatch[1].replace(/,/g, "")
      : null;

    const categoryKey = inferCategoryKey(heading);

    // Walk outer <p>, <ul>, <ol>, and <table> blocks in document order
    const blocks = [
      ...sectionHtml.matchAll(
        /<(p|ul|ol|table)\b[^>]*>([\s\S]*?)<\/\1>/gi
      ),
    ].map((b) => ({
      tag: b[1]!.toLowerCase(),
      full: b[0],
      inner: b[2]!,
      text: stripTags(b[2]!),
    }));

    const eligibilityParts: string[] = [];
    let sawScoreBlock = false;
    let sawNocIntro = false;
    let stopCollecting = false;
    let currentTier: UpdatesSubTier | null = null;
    const sectionTiers: UpdatesSubTier[] = [];

    for (const block of blocks) {
      if (stopCollecting) break;

      if (block.tag === "p") {
        if (/^to apply\s*:?$/i.test(block.text)) {
          stopCollecting = true;
          continue;
        }

        const scoreMatch =
          block.text.match(/minimum\s+score\s+of\s+(\d+)/i) ??
          block.text.match(/scores?\s+(?:of|between|from|range(?:\s+of)?)\s+(\d+)/i) ??
          block.text.match(/\b(\d+)\s+and\s+above\b/i);
        const mentionsNocOrTier =
          /TEER\s*[0-5]/i.test(block.text) ||
          /National Occupational Classification/i.test(block.text) ||
          /\bNOC\b/i.test(block.text);

        if (mentionsNocOrTier) sawNocIntro = true;

        if (scoreMatch && mentionsNocOrTier) {
          sawScoreBlock = true;
          const teerTier = inferTeerTier(block.text);
          const scoreCutoff = scoreMatch[1]!;
          const scoreRangeText = `${scoreCutoff} and above`;

          currentTier = {
            drawDate,
            streamTitle,
            heading,
            categoryKey,
            teerTier,
            scoreCutoff,
            scoreRangeText,
            totalInvitations,
            eligibilitySummary: eligibilityParts.join("\n\n"),
            link: sectionUrl,
            nocs: [],
          };
          sectionTiers.push(currentTier);
          continue;
        }

        if (/eligible profiles must/i.test(block.text)) {
          if (block.text) eligibilityParts.push(block.text);
          continue;
        }

        if (!sawScoreBlock && block.text) {
          eligibilityParts.push(block.text);
        }
      } else if ((block.tag === "ul" || block.tag === "ol") && currentTier) {
        const liMatches = [
          ...block.inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi),
        ];
        for (const li of liMatches) {
          const itemText = stripTags(li[1]!);
          const nocMatch =
            itemText.match(/^NOC\s+(\d{5})\s*(?:[—–:-]+|\s)\s*(.+?)$/i) ??
            (sawNocIntro
              ? itemText.match(/^(\d{5})\s*(?:[—–:-]+|\s)\s*(.+?)$/i)
              : null);
          if (!nocMatch) continue;
          const nocCode = nocMatch[1]!;
          const occupation = nocMatch[2]!.trim();
          if (!currentTier.nocs.some((n) => n.nocCode === nocCode)) {
            currentTier.nocs.push({ nocCode, occupation });
          }
        }
      } else if (block.tag === "table") {
        const tableNocs = extractNocsFromTable(block.full);
        if (tableNocs.length > 0) {
          const targetTier =
            currentTier ?? sectionTiers[sectionTiers.length - 1] ?? null;
          if (targetTier) {
            for (const n of tableNocs) {
              if (!targetTier.nocs.some((e) => e.nocCode === n.nocCode)) {
                targetTier.nocs.push(n);
              }
            }
          } else {
            const firstScore =
              firstParaText.match(/minimum\s+score\s+of\s+(\d+)/i) ??
              firstParaText.match(/scores?\s+(?:of|between|from|range(?:\s+of)?)\s+(\d+)/i) ??
              firstParaText.match(/\b(\d+)\s+and\s+above\b/i);
            const fallbackTier: UpdatesSubTier = {
              drawDate,
              streamTitle,
              heading,
              categoryKey,
              teerTier: inferTeerTier(heading + " " + firstParaText),
              scoreCutoff: firstScore ? firstScore[1]! : null,
              scoreRangeText: firstScore
                ? `${firstScore[1]} and above`
                : "Not applicable",
              totalInvitations,
              eligibilitySummary: eligibilityParts.join("\n\n"),
              link: sectionUrl,
              nocs: tableNocs,
            };
            sectionTiers.push(fallbackTier);
            currentTier = fallbackTier;
          }
        }
      }
    }

    const fullEligibility = eligibilityParts.join("\n\n");
    for (const tier of sectionTiers) {
      tier.eligibilitySummary = fullEligibility;
    }

    let fallbackEmitted = false;
    if (sectionTiers.length === 0 && totalInvitations) {
      const scoreMatch =
        firstParaText.match(/minimum\s+score\s+of\s+(\d+)/i) ??
        firstParaText.match(/scores?\s+(?:of|between|from|range(?:\s+of)?)\s+(\d+)/i) ??
        firstParaText.match(/\b(\d+)\s+and\s+above\b/i);
      if (scoreMatch || /not applicable|all candidates|no minimum score/i.test(firstParaText)) {
        fallbackEmitted = true;
        subTiers.push({
          drawDate,
          streamTitle,
          heading,
          categoryKey,
          teerTier: inferTeerTier(heading + " " + firstParaText),
          scoreCutoff: scoreMatch ? scoreMatch[1]! : null,
          scoreRangeText: scoreMatch
            ? `${scoreMatch[1]} and above`
            : "Not applicable",
          totalInvitations,
          eligibilitySummary: fullEligibility,
          link: sectionUrl,
          nocs: [],
        });
      }
    } else {
      subTiers.push(...sectionTiers);
    }

    const totalExtractedNocs = sectionTiers.reduce(
      (sum, t) => sum + t.nocs.length,
      0
    );
    const hasNocMentions = /\bNOC\s*\d{5}\b/i.test(stripTags(sectionHtml));
    if (
      (sectionTiers.length === 0 && !fallbackEmitted) ||
      (hasNocMentions && totalExtractedNocs === 0)
    ) {
      unparsedSections.push({
        heading,
        sectionUrl,
        year,
        readableText: htmlToCompactReadableText(`<h3>${heading}</h3>\n${sectionHtml}`),
      });
    }
  }

  return { subTiers, expiredSkipped, unparsedSections };
}

async function extractOinpDrawSubTiersWithAi(
  section: UnparsedOinpSection
): Promise<{
  subTiers: UpdatesSubTier[];
  provider: "anthropic" | "openai";
} | null> {
  const systemPrompt = [
    "You extract structured Ontario Immigrant Nominee Program (OINP) draw details from official Ontario.ca text.",
    "Only extract exact values present in the text. Never invent scores, invitation counts, or NOC codes.",
    "Return STRICT JSON ONLY matching this shape:",
    '{"streamTitle":"...","drawDate":"YYYY-MM-DD","eligibilitySummary":"...","tiers":[{"categoryKey":"healthcare|francophone|general|northern_ontario|eastern_ontario|southwestern_ontario|central_ontario|gta|redi|physicians|...","teerTier":"teer_0_3|teer_4_5|all","scoreCutoff":"89 or null","scoreRangeText":"89 and above","invitations":"1019 or null","nocs":[{"nocCode":"31301","occupation":"Registered nurses and registered psychiatric nurses"}]}]}',
  ].join("\n");

  const userPrompt = JSON.stringify({
    heading: section.heading,
    yearHint: section.year,
    sourceUrl: section.sectionUrl,
    text: section.readableText,
  });

  const tryParse = (
    rawText: string,
    provider: "anthropic" | "openai"
  ): { subTiers: UpdatesSubTier[]; provider: "anthropic" | "openai" } | null => {
    const json = parseJsonObject<unknown>(rawText);
    const parsed = AiExtractedOinpSectionSchema.safeParse(json);
    if (!parsed.success) return null;

    const data = parsed.data;
    const subTiers: UpdatesSubTier[] = data.tiers.map((t) => ({
      drawDate: data.drawDate,
      streamTitle: data.streamTitle.trim(),
      heading: section.heading,
      categoryKey: inferCategoryKey(t.categoryKey),
      teerTier: t.teerTier,
      scoreCutoff: t.scoreCutoff,
      scoreRangeText:
        t.scoreRangeText.trim() ||
        (t.scoreCutoff ? `${t.scoreCutoff} and above` : "Not applicable"),
      totalInvitations: t.invitations,
      eligibilitySummary: data.eligibilitySummary.trim(),
      link: section.sectionUrl,
      nocs: t.nocs.map((n) => ({
        nocCode: n.nocCode,
        occupation: n.occupation.trim(),
      })),
      aiExtracted: true,
    }));

    return { subTiers, provider };
  };

  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    try {
      const rawText = await callAnthropic({
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
        maxTokens: 4096,
      });
      const result = tryParse(rawText, "anthropic");
      if (result) return result;
    } catch (err) {
      console.warn(
        `[oinp-draw-agent] Anthropic extraction fallback failed for "${section.heading}":`,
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
      const result = tryParse(rawText, "openai");
      if (result) return result;
    } catch (err) {
      console.warn(
        `[oinp-draw-agent] OpenAI extraction fallback failed for "${section.heading}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  return null;
}

function formatTierLabel(teerTier: OinpTeerTier): string {
  if (teerTier === "teer_0_3") return "TEER 0–3";
  if (teerTier === "teer_4_5") return "TEER 4–5";
  return "";
}

function buildOtherDetailsMarkdown(draw: {
  heading: string;
  scoreRangeText: string;
  invitations: string;
  teerTier: OinpTeerTier;
  profilesCreated: string | null;
  eligibilitySummary: string;
  nocCount: number;
  link: string;
}): string {
  const lines: string[] = [];
  const tierLabel = formatTierLabel(draw.teerTier);
  lines.push(
    `**${draw.heading}${tierLabel ? ` (${tierLabel})` : ""}**`
  );
  lines.push("");
  lines.push(
    `- **Score cutoff:** ${draw.scoreRangeText}`
  );
  lines.push(
    `- **Invitations issued:** ${Number(draw.invitations).toLocaleString("en-US")}`
  );
  if (draw.profilesCreated) {
    lines.push(`- **Profiles created:** ${draw.profilesCreated}`);
  }
  if (draw.nocCount > 0) {
    lines.push(
      `- **Targeted NOC occupations:** ${draw.nocCount}`
    );
  }
  if (draw.eligibilitySummary) {
    lines.push("");
    lines.push(draw.eligibilitySummary);
  }
  lines.push("");
  lines.push(`[Official Ontario.ca source](${draw.link})`);
  return lines.join("\n");
}

async function fetchTextPage(
  url: string
): Promise<{ status: number; text: string | null }> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) {
    return { status: res.status, text: null };
  }
  return { status: res.status, text: await res.text() };
}

export async function fetchActiveOinpDraws(now: Date = new Date()): Promise<{
  draws: ParsedOinpDraw[];
  pagesChecked: string[];
  expiredStreamsSkipped: string[];
  warnings: string[];
}> {
  const pagesChecked: string[] = [];
  const expiredSet = new Set<string>();
  const warnings: string[] = [];

  // 1. Fetch Invitations summary table page
  pagesChecked.push(OINP_INVITATIONS_URL);
  const invRes = await fetchTextPage(OINP_INVITATIONS_URL);
  if (!invRes.text) {
    throw new Error(
      `Failed to fetch OINP invitations page (${OINP_INVITATIONS_URL}): HTTP ${invRes.status}`
    );
  }
  const { rows: invRows, expiredStreamsSkipped: invExpired } =
    parseInvitationsPage(invRes.text);
  for (const label of invExpired) expiredSet.add(label);

  // 2. Collect updates page URLs to check (2026 + current Toronto year + linked active URLs)
  const updatesUrlSet = new Set<string>();
  const currentYear = getTorontoCurrentYear(now);
  updatesUrlSet.add(
    `${OINP_UPDATES_BASE_URL}/2026-ontario-immigrant-nominee-program-updates`
  );
  if (currentYear >= 2026) {
    updatesUrlSet.add(
      `${OINP_UPDATES_BASE_URL}/${currentYear}-ontario-immigrant-nominee-program-updates`
    );
  }
  for (const row of invRows) {
    for (const u of row.linkedUpdatesUrls) {
      updatesUrlSet.add(u);
    }
  }

  const allSubTiers: UpdatesSubTier[] = [];
  for (const updatesUrl of updatesUrlSet) {
    pagesChecked.push(updatesUrl);
    const yearMatch = updatesUrl.match(/(20\d{2})-ontario-immigrant-nominee/);
    const year = yearMatch ? parseInt(yearMatch[1]!, 10) : currentYear;

    try {
      const updRes = await fetchTextPage(updatesUrl);
      if (updRes.status === 404) {
        // Expected early in a new calendar year before Ontario publishes the page.
        continue;
      }
      if (!updRes.text) {
        warnings.push(
          `OINP updates page returned HTTP ${updRes.status}: ${updatesUrl}`
        );
        continue;
      }
      const { subTiers, expiredSkipped, unparsedSections } = parseUpdatesPage(
        updRes.text,
        year,
        updatesUrl
      );
      for (const label of expiredSkipped) expiredSet.add(label);
      allSubTiers.push(...subTiers);

      // AI extraction fallback ONLY for active draw sections that deterministic parsing could not extract
      for (const section of unparsedSections) {
        const extracted = await extractOinpDrawSubTiersWithAi(section);
        if (extracted) {
          warnings.push(
            `Used AI extraction fallback (${extracted.provider}) for unfamiliar OINP draw section: "${section.heading}".`
          );
          allSubTiers.push(...extracted.subTiers);
        } else {
          warnings.push(
            `Could not deterministically or via AI parse OINP draw section: "${section.heading}" (${section.sectionUrl}).`
          );
        }
      }
    } catch (err) {
      warnings.push(
        `Failed to fetch OINP updates page (${updatesUrl}): ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  // 3. Merge Invitations rows with matching Updates sub-tiers
  const matchedSubTierIndices = new Set<number>();
  const draws: ParsedOinpDraw[] = [];

  for (const inv of invRows) {
    let matchedIdx = allSubTiers.findIndex(
      (st) =>
        st.drawDate === inv.drawDate &&
        st.categoryKey === inv.categoryKey &&
        st.teerTier === inv.teerTier
    );

    // Handle General draw where Invitations Notes omits "TEER 0-3"
    if (matchedIdx < 0 && inv.teerTier === "all") {
      matchedIdx = allSubTiers.findIndex(
        (st) =>
          st.drawDate === inv.drawDate &&
          st.categoryKey === inv.categoryKey &&
          st.scoreCutoff === inv.scoreCutoff
      );
    }

    // Fallback: match by date + score cutoff if wording changed slightly
    if (matchedIdx < 0) {
      matchedIdx = allSubTiers.findIndex(
        (st) =>
          st.drawDate === inv.drawDate && st.scoreCutoff === inv.scoreCutoff
      );
    }

    const matched = matchedIdx >= 0 ? allSubTiers[matchedIdx]! : null;
    if (matchedIdx >= 0) matchedSubTierIndices.add(matchedIdx);

    const teerTier: OinpTeerTier =
      inv.teerTier !== "all" ? inv.teerTier : matched?.teerTier ?? "all";
    const heading =
      matched?.heading ?? `${inv.streamTitle}: ${inv.notesText.split(".")[0]!.trim()}`;
    const link =
      matched?.link ?? inv.linkedUpdatesUrls[0] ?? OINP_INVITATIONS_URL;
    const eligibilitySummary = matched?.eligibilitySummary ?? inv.notesText;
    const nocs = matched?.nocs ?? [];

    const scoreRangeText =
      inv.scoreRangeText ||
      (inv.scoreCutoff ? `${inv.scoreCutoff} and above` : "Not applicable");

    draws.push({
      drawDate: inv.drawDate,
      streamTitle: inv.streamTitle,
      categoryKey: inv.categoryKey,
      teerTier,
      heading,
      scoreCutoff: inv.scoreCutoff,
      scoreRangeText,
      invitations: inv.invitations,
      profilesCreated: inv.profilesCreated,
      eligibilitySummary,
      otherDetails: buildOtherDetailsMarkdown({
        heading,
        scoreRangeText,
        invitations: inv.invitations,
        teerTier,
        profilesCreated: inv.profilesCreated,
        eligibilitySummary,
        nocCount: nocs.length,
        link,
      }),
      link,
      nocs,
      source: matched
        ? matched.aiExtracted
          ? "ai_extracted"
          : "merged"
        : "invitations_only",
    });
  }

  // 4. Append active Updates-page draws not yet reflected in the Invitations table
  for (let i = 0; i < allSubTiers.length; i++) {
    if (matchedSubTierIndices.has(i)) continue;
    const st = allSubTiers[i]!;
    if (!st.totalInvitations) {
      warnings.push(
        `Skipped unmatched Updates-page sub-tier without split invitation count: ${st.drawDate} ${st.heading} (${st.teerTier})`
      );
      continue;
    }
    draws.push({
      drawDate: st.drawDate,
      streamTitle: st.streamTitle,
      categoryKey: st.categoryKey,
      teerTier: st.teerTier,
      heading: st.heading,
      scoreCutoff: st.scoreCutoff,
      scoreRangeText: st.scoreRangeText,
      invitations: st.totalInvitations,
      profilesCreated: null,
      eligibilitySummary: st.eligibilitySummary,
      otherDetails: buildOtherDetailsMarkdown({
        heading: st.heading,
        scoreRangeText: st.scoreRangeText,
        invitations: st.totalInvitations,
        teerTier: st.teerTier,
        profilesCreated: null,
        eligibilitySummary: st.eligibilitySummary,
        nocCount: st.nocs.length,
        link: st.link,
      }),
      link: st.link,
      nocs: st.nocs,
      source: st.aiExtracted ? "ai_extracted" : "updates_only",
    });
  }

  draws.sort((a, b) => {
    if (a.drawDate !== b.drawDate) return a.drawDate.localeCompare(b.drawDate);
    if (a.categoryKey !== b.categoryKey) {
      return a.categoryKey.localeCompare(b.categoryKey);
    }
    return a.teerTier.localeCompare(b.teerTier);
  });

  return {
    draws,
    pagesChecked,
    expiredStreamsSkipped: Array.from(expiredSet),
    warnings,
  };
}

async function classifyUnknownOinpStreamWithAi(
  draw: ParsedOinpDraw,
  existingStreams: OinpStreamRow[]
): Promise<{
  decision: z.infer<typeof AiOinpStreamDecisionSchema>;
  source: "ai_anthropic" | "ai_openai" | "fallback";
}> {
  const catalog = existingStreams.map((s) => ({
    stream_id: s.stream_id,
    stream_name: s.stream_name ?? "",
  }));

  const systemPrompt = [
    "You classify active Ontario Immigrant Nominee Program (OINP) draw streams for a Supabase database.",
    "Given an unrecognized OINP draw and existing active OINP streams:",
    "- If it matches an existing stream, return action='match' with that exact stream_id.",
    "- If Ontario introduced a new active stream/sub-draw category, return action='create' with a snake_case stream_id prefixed by 'oinp_' (5-60 chars), a clean stream_name, and a concise program_requirement.",
    "Respond with STRICT JSON ONLY:",
    'Match:  {"action":"match","stream_id":"oinp_...","reason":"..."}',
    'Create: {"action":"create","stream_id":"oinp_...","stream_name":"...","program_requirement":"...","reason":"..."}',
  ].join("\n");

  const userPrompt = JSON.stringify({
    streamTitle: draw.streamTitle,
    heading: draw.heading,
    categoryKey: draw.categoryKey,
    teerTier: draw.teerTier,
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
      const validated = AiOinpStreamDecisionSchema.safeParse(parsedJson);
      if (validated.success) {
        return { decision: validated.data, source: "ai_anthropic" };
      }
    } catch (err) {
      console.warn(
        `[oinp-draw-agent] Anthropic stream classification failed for "${draw.heading}":`,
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
      const validated = AiOinpStreamDecisionSchema.safeParse(parsedJson);
      if (validated.success) {
        return { decision: validated.data, source: "ai_openai" };
      }
    } catch (err) {
      console.warn(
        `[oinp-draw-agent] OpenAI stream classification failed for "${draw.heading}":`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const tierSuffix = draw.teerTier !== "all" ? `_${draw.teerTier}` : "";
  const tierLabel = formatTierLabel(draw.teerTier);
  const shortStream = /ontario workforce priority/i.test(draw.streamTitle)
    ? "owps"
    : draw.streamTitle;
  const synthesizedId = sanitizeOinpStreamId(
    `oinp_${shortStream}_${draw.categoryKey}${tierSuffix}`
  );
  const categoryTitle =
    draw.categoryKey.charAt(0).toUpperCase() +
    draw.categoryKey.slice(1).replace(/_/g, " ");
  const streamName = `${draw.streamTitle.replace(/\s+stream$/i, "")} — ${categoryTitle}${tierLabel ? ` (${tierLabel})` : ""}`;

  return {
    source: "fallback",
    decision: {
      action: "create",
      stream_id: synthesizedId,
      stream_name: streamName,
      program_requirement: `${draw.streamTitle} — ${categoryTitle}${tierLabel ? ` (${tierLabel})` : ""}`,
      reason:
        "No AI provider returned a valid classification; synthesized active OINP stream.",
    },
  };
}

async function insertOinpStream(
  supabase: SupabaseClient,
  payload: {
    stream_id: string;
    stream_name: string;
    program_requirement: string;
    trigger: string;
    source: CreatedOinpStreamSummary["source"];
    reason: string;
  },
  dryRun: boolean,
  streamById: Map<string, OinpStreamRow>,
  createdStreams: CreatedOinpStreamSummary[],
  warnings: string[]
): Promise<OinpStreamRow> {
  const rowBase: OinpStreamRow = {
    stream_id: payload.stream_id,
    program_id: OINP_PROGRAM_ID,
    program_name: OINP_PROGRAM_NAME,
    stream_name: payload.stream_name,
    type: "fixed",
    status: "active",
    program_requirement: payload.program_requirement,
  };

  if (dryRun) {
    streamById.set(payload.stream_id, rowBase);
    createdStreams.push({
      streamId: payload.stream_id,
      streamName: payload.stream_name,
      trigger: payload.trigger,
      source: payload.source,
      reason: payload.reason,
    });
    return rowBase;
  }

  const firstAttempt = await supabase
    .from("stream")
    .insert(rowBase)
    .select()
    .maybeSingle();

  if (!firstAttempt.error) {
    const inserted = (firstAttempt.data ?? rowBase) as OinpStreamRow;
    streamById.set(payload.stream_id, inserted);
    createdStreams.push({
      streamId: payload.stream_id,
      streamName: payload.stream_name,
      trigger: payload.trigger,
      source: payload.source,
      reason: payload.reason,
    });
    return inserted;
  }

  if (firstAttempt.error.code === "23505") {
    const { data: existing } = await supabase
      .from("stream")
      .select(
        "id, stream_id, program_id, program_name, stream_name, type, status, program_requirement"
      )
      .eq("stream_id", payload.stream_id)
      .maybeSingle();
    if (existing) {
      streamById.set(payload.stream_id, existing as OinpStreamRow);
      return existing as OinpStreamRow;
    }
  }

  if (firstAttempt.error.code === "23502") {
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
    const retry = await supabase
      .from("stream")
      .insert({ id: nextId, ...rowBase })
      .select()
      .maybeSingle();
    if (!retry.error) {
      warnings.push(
        `public.stream.id lacked a default; inserted "${payload.stream_id}" with explicit id=${nextId}.`
      );
      const inserted = (retry.data ?? {
        id: nextId,
        ...rowBase,
      }) as OinpStreamRow;
      streamById.set(payload.stream_id, inserted);
      createdStreams.push({
        streamId: payload.stream_id,
        streamName: payload.stream_name,
        trigger: payload.trigger,
        source: payload.source,
        reason: payload.reason,
      });
      return inserted;
    }
    throw new Error(
      `Failed to insert OINP stream "${payload.stream_id}" (explicit id=${nextId}): ${retry.error.message}`
    );
  }

  throw new Error(
    `Failed to insert OINP stream "${payload.stream_id}": ${firstAttempt.error.message} (code ${firstAttempt.error.code ?? "unknown"})`
  );
}

async function resolveOrCreateOinpStream(params: {
  supabase: SupabaseClient;
  draw: ParsedOinpDraw;
  streamById: Map<string, OinpStreamRow>;
  createdStreams: CreatedOinpStreamSummary[];
  warnings: string[];
  dryRun: boolean;
}): Promise<OinpStreamRow> {
  const { supabase, draw, streamById, createdStreams, warnings, dryRun } =
    params;

  // 1. Canonical rules
  for (const rule of CANONICAL_OINP_STREAM_RULES) {
    if (!rule.streamTitleMatch.test(draw.streamTitle)) continue;
    if (rule.categoryKey !== draw.categoryKey) continue;
    if (rule.teerTier && rule.teerTier !== draw.teerTier) continue;

    const existing = streamById.get(rule.stream_id);
    if (existing) return existing;

    return insertOinpStream(
      supabase,
      {
        stream_id: rule.stream_id,
        stream_name: rule.stream_name,
        program_requirement: rule.program_requirement,
        trigger: `${draw.heading} (${draw.teerTier})`,
        source: "canonical",
        reason: `Matched canonical active OINP stream rule "${rule.stream_id}".`,
      },
      dryRun,
      streamById,
      createdStreams,
      warnings
    );
  }

  // 2. AI fallback for future new active OINP streams/categories
  const { decision, source } = await classifyUnknownOinpStreamWithAi(
    draw,
    Array.from(streamById.values())
  );

  if (decision.action === "match" && streamById.has(decision.stream_id)) {
    warnings.push(
      `AI (${source}) mapped "${draw.heading}" (${draw.teerTier}) -> existing stream "${decision.stream_id}" (${decision.reason}).`
    );
    return streamById.get(decision.stream_id)!;
  }

  const streamId =
    decision.action === "create"
      ? sanitizeOinpStreamId(decision.stream_id)
      : sanitizeOinpStreamId(`${draw.streamTitle}_${draw.categoryKey}_${draw.teerTier}`);
  const existing = streamById.get(streamId);
  if (existing) return existing;

  return insertOinpStream(
    supabase,
    {
      stream_id: streamId,
      stream_name:
        decision.action === "create"
          ? decision.stream_name.trim()
          : draw.heading,
      program_requirement:
        decision.action === "create"
          ? decision.program_requirement.trim()
          : draw.heading,
      trigger: `${draw.heading} (${draw.teerTier})`,
      source,
      reason: decision.reason,
    },
    dryRun,
    streamById,
    createdStreams,
    warnings
  );
}

async function loadNocLookupMap(
  supabase: SupabaseClient
): Promise<Map<string, { jobTitle: string; teer: string }>> {
  const map = new Map<string, { jobTitle: string; teer: string }>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("noc_data")
      .select("noc_code, job_title, teer")
      .order("noc_code", { ascending: true })
      .range(offset, offset + NOC_SCAN_PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to load public.noc_data lookup: ${error.message}`);
    }

    const batch = (data ?? []) as Array<{
      noc_code: string | null;
      job_title: string | null;
      teer: string | null;
    }>;

    for (const row of batch) {
      const code = (row.noc_code ?? "").trim();
      if (!code) continue;
      map.set(code, {
        jobTitle: (row.job_title ?? "").trim(),
        teer: (row.teer ?? "").trim(),
      });
    }

    if (batch.length < NOC_SCAN_PAGE_SIZE) break;
    offset += NOC_SCAN_PAGE_SIZE;
  }

  return map;
}

async function syncOinpDrawOccupations(params: {
  supabase: SupabaseClient;
  streamId: string;
  streamName: string;
  drawDate: string;
  nocs: OinpDrawNocEntry[];
  nocLookup: Map<string, { jobTitle: string; teer: string }>;
  dryRun: boolean;
  warnings: string[];
}): Promise<{ inserted: number; existing: number }> {
  const {
    supabase,
    streamId,
    streamName,
    drawDate,
    nocs,
    nocLookup,
    dryRun,
    warnings,
  } = params;

  if (nocs.length === 0) return { inserted: 0, existing: 0 };

  const { data: existingRows, error: exErr } = await supabase
    .from("category_occupations")
    .select("noc_code")
    .eq("category_id", streamId)
    .eq("effective_from", drawDate)
    .eq("effective_to", drawDate);

  if (exErr) {
    throw new Error(
      `Failed to read existing category_occupations for ${streamId} (${drawDate}): ${exErr.message}`
    );
  }

  const existingSet = new Set<string>(
    ((existingRows ?? []) as Array<{ noc_code: string | null }>)
      .map((r) => (r.noc_code ?? "").trim())
      .filter(Boolean)
  );

  const toInsert = nocs
    .filter((n) => !existingSet.has(n.nocCode))
    .map((n) => {
      const lookup = nocLookup.get(n.nocCode);
      const teerCategory = lookup?.teer || n.nocCode[1] || "";
      const occupation = n.occupation || lookup?.jobTitle || `NOC ${n.nocCode}`;
      return {
        category_id: streamId,
        category_name: streamName,
        noc_code: n.nocCode,
        occupation,
        teer_category: teerCategory,
        effective_from: drawDate,
        effective_to: drawDate,
      };
    });

  const existingCount = nocs.length - toInsert.length;
  if (toInsert.length === 0 || dryRun) {
    return { inserted: toInsert.length, existing: existingCount };
  }

  let insertedCount = 0;

  for (let i = 0; i < toInsert.length; i += OCCUPATION_BATCH_SIZE) {
    const batch = toInsert.slice(i, i + OCCUPATION_BATCH_SIZE);
    const res = await supabase.from("category_occupations").insert(batch);

    if (!res.error) {
      insertedCount += batch.length;
      continue;
    }

    if (res.error.code === "23502") {
      const { data: maxRow, error: maxErr } = await supabase
        .from("category_occupations")
        .select("id")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (maxErr) {
        throw new Error(
          `Failed to compute next category_occupations.id: ${maxErr.message}`
        );
      }

      let nextId = Number((maxRow as { id?: number } | null)?.id ?? 0) + 1;
      const withIds = batch.map((row) => ({ id: nextId++, ...row }));
      const retry = await supabase.from("category_occupations").insert(withIds);
      if (retry.error) {
        throw new Error(
          `Failed to insert category_occupations batch for ${streamId} (${drawDate}): ${retry.error.message}`
        );
      }
      warnings.push(
        `public.category_occupations.id lacked a default; assigned explicit ids for ${batch.length} row(s).`
      );
      insertedCount += batch.length;
      continue;
    }

    throw new Error(
      `Failed to insert category_occupations batch for ${streamId} (${drawDate}): ${res.error.message} (code ${res.error.code ?? "unknown"})`
    );
  }

  return { inserted: insertedCount, existing: existingCount };
}

type ExistingOinpDrawRow = {
  draw_id: string;
  draw_date: string | null;
  stream_id: string | null;
  score_cutoff: string | null;
  invitations: string | null;
  tie_breaking_time: string | null;
  other_details: string | null;
  Link: string | null;
};

export async function syncOinpDraws(
  options: SyncOinpOptions = {}
): Promise<SyncOinpResult> {
  const dryRun = Boolean(options.dryRun);
  const repairExisting = Boolean(options.repairExisting);
  const now = options.now ?? new Date();
  const torontoWindow = isWithinTorontoScheduleWindow(now);

  const result: SyncOinpResult = {
    ok: true,
    checkedAt: now.toISOString(),
    dryRun,
    torontoWindow,
    pagesChecked: [],
    expiredStreamsSkipped: [],
    totalParsedDraws: 0,
    alreadyExisting: 0,
    insertedCount: 0,
    repairedCount: 0,
    insertedOccupationsCount: 0,
    existingOccupationsCount: 0,
    createdStreams: [],
    syncedDraws: [],
    warnings: [],
    errors: [],
  };

  if (options.respectTorontoWindow && !torontoWindow.inWindow) {
    return {
      ...result,
      skippedReason: "outside_toronto_window",
    };
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    return { ...result, ok: false, errors: [configError] };
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      ...result,
      ok: false,
      errors: ["Supabase server client could not be initialized."],
    };
  }

  try {
    // 1. Fetch and parse active OINP draws (expired legacy streams excluded)
    const fetched = await fetchActiveOinpDraws(now);
    result.pagesChecked = fetched.pagesChecked;
    result.expiredStreamsSkipped = fetched.expiredStreamsSkipped;
    result.totalParsedDraws = fetched.draws.length;
    result.warnings.push(...fetched.warnings);

    // 2. Load existing OINP streams (program_id = program_2)
    const { data: streamRows, error: streamErr } = await supabase
      .from("stream")
      .select(
        "id, stream_id, program_id, program_name, stream_name, type, status, program_requirement"
      )
      .eq("program_id", OINP_PROGRAM_ID);

    if (streamErr) {
      throw new Error(`Failed to read public.stream rows: ${streamErr.message}`);
    }

    const streamById = new Map<string, OinpStreamRow>();
    for (const row of (streamRows ?? []) as OinpStreamRow[]) {
      if (row.stream_id) streamById.set(row.stream_id, row);
    }

    // 3. Load existing OINP rows in draw_table
    const existingDrawIdsQuery = await supabase
      .from("draw_table")
      .select(
        'draw_id, draw_date, stream_id, score_cutoff, invitations, tie_breaking_time, other_details, Link'
      )
      .like("stream_id", "oinp_%");

    if (existingDrawIdsQuery.error) {
      throw new Error(
        `Failed to read existing OINP draw_table rows: ${existingDrawIdsQuery.error.message}`
      );
    }

    const existingByExactKey = new Map<string, ExistingOinpDrawRow>();
    const existingListByDateStream = new Map<string, ExistingOinpDrawRow[]>();
    for (const row of (existingDrawIdsQuery.data ??
      []) as ExistingOinpDrawRow[]) {
      if (row.draw_date && row.stream_id) {
        const scoreKey = row.score_cutoff?.trim() || "none";
        existingByExactKey.set(
          `${row.draw_date}|${row.stream_id}|${scoreKey}`,
          row
        );
        const dsKey = `${row.draw_date}|${row.stream_id}`;
        const list = existingListByDateStream.get(dsKey) ?? [];
        list.push(row);
        existingListByDateStream.set(dsKey, list);
      }
    }

    // 4. Load NOC 2021 lookup table for exact TEER categories and fallback titles
    const nocLookup = await loadNocLookupMap(supabase);

    // 5. Sync each active draw + its targeted NOC occupations
    for (const draw of fetched.draws) {
      const streamRow = await resolveOrCreateOinpStream({
        supabase,
        draw,
        streamById,
        createdStreams: result.createdStreams,
        warnings: result.warnings,
        dryRun,
      });

      const streamId = streamRow.stream_id;
      const streamName = streamRow.stream_name || draw.streamTitle;
      const scoreKey = draw.scoreCutoff?.trim() || "none";
      const exactKey = `${draw.drawDate}|${streamId}|${scoreKey}`;
      const dateStreamKey = `${draw.drawDate}|${streamId}`;
      const dateStreamRows = existingListByDateStream.get(dateStreamKey) ?? [];
      const existing =
        existingByExactKey.get(exactKey) ??
        (repairExisting && dateStreamRows.length === 1
          ? dateStreamRows[0]
          : undefined);
      const key = exactKey;

      if (existing) {
        result.alreadyExisting++;

        if (repairExisting) {
          const patch: Record<string, string | null> = {};
          if ((existing.score_cutoff ?? null) !== draw.scoreCutoff) {
            patch.score_cutoff = draw.scoreCutoff;
          }
          if ((existing.invitations ?? null) !== draw.invitations) {
            patch.invitations = draw.invitations;
          }
          if ((existing.tie_breaking_time ?? null) !== draw.profilesCreated) {
            patch.tie_breaking_time = draw.profilesCreated;
          }
          if ((existing.other_details ?? null) !== draw.otherDetails) {
            patch.other_details = draw.otherDetails;
          }
          if ((existing.Link ?? null) !== draw.link) {
            patch.Link = draw.link;
          }

          if (Object.keys(patch).length > 0) {
            if (dryRun) {
              result.repairedCount++;
            } else {
              const { error: updErr } = await supabase
                .from("draw_table")
                .update(patch)
                .eq("draw_id", existing.draw_id);
              if (updErr) {
                result.errors.push(
                  `Failed to repair OINP draw ${key} (${existing.draw_id}): ${updErr.message}`
                );
              } else {
                result.repairedCount++;
              }
            }
          }
        }
      } else {
        const insertPayload = {
          draw_date: draw.drawDate,
          stream_id: streamId,
          score_cutoff: draw.scoreCutoff,
          invitations: draw.invitations,
          tie_breaking_time: draw.profilesCreated,
          rank_needed: null,
          other_details: draw.otherDetails,
          ircc_draw_n: null,
          Link: draw.link,
        };

        if (dryRun) {
          result.insertedCount++;
        } else {
          const { error: insErr } = await supabase
            .from("draw_table")
            .insert(insertPayload);
          if (insErr) {
            result.errors.push(
              `Failed to insert OINP draw ${key}: ${insErr.message} (code ${insErr.code ?? "unknown"})`
            );
            continue;
          }
          result.insertedCount++;
        }
      }

      // Always sync targeted NOC occupations idempotently
      try {
        const occRes = await syncOinpDrawOccupations({
          supabase,
          streamId,
          streamName,
          drawDate: draw.drawDate,
          nocs: draw.nocs,
          nocLookup,
          dryRun,
          warnings: result.warnings,
        });
        result.insertedOccupationsCount += occRes.inserted;
        result.existingOccupationsCount += occRes.existing;
      } catch (err) {
        result.errors.push(
          err instanceof Error ? err.message : String(err)
        );
      }

      result.syncedDraws.push({
        drawDate: draw.drawDate,
        streamId,
        scoreCutoff: draw.scoreCutoff,
        invitations: draw.invitations,
        nocCount: draw.nocs.length,
        link: draw.link,
        source: draw.source,
      });
    }

    result.ok = result.errors.length === 0;
    return result;
  } catch (err) {
    return {
      ...result,
      ok: false,
      errors: [
        ...result.errors,
        err instanceof Error ? err.message : String(err),
      ],
    };
  }
}
