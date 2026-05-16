export interface NocDbRow {
  noc_code: string;
  job_title: string;
  job_description: string;
  example_titles: string;
  employment_requirements: string;
  class_definition: string;
  broad_category: string;
  major_group: string;
  /** TEER 0–5 from database (`noc_data.teer`); PR eligibility derived from this (TEER ≤ 3). */
  teer: number | string | null;
}

export interface NocResult {
  noc_code: string;
  occupation_title: string;
  teer: number | string | null;
  broad_category: string;
  major_group: string;
  confidence: number;
  /** Title/desc embedding cosine similarity for this row (0–1), when retrieval used embeddings. */
  match_similarity?: number;
  example_duties: string[];
  pr_eligible: boolean;
  pr_note: string;
  alternate_codes: { code: string; title: string }[];
  explanation: string;
  follow_up: string;
  employment_requirements?: string;
  example_titles?: string;
  class_definition?: string;
  /** From `noc_data.job_description` when present (fallback if requirements row is empty). */
  job_description?: string;
  code_corrected?: boolean;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
}

/** One side of a side-by-side comparison — slimmed NocResult without fields irrelevant to comparisons. */
export interface NocComparisonItem {
  noc_code: string;
  occupation_title: string;
  teer: number | string | null;
  broad_category: string;
  major_group: string;
  education_typically_required: string;
  example_duties: string[];
  pr_eligible: boolean;
  pr_note: string;
  explanation: string;
}

export interface NocComparisonResult {
  items: NocComparisonItem[];
  summary: string;
}

/** Row in the AI-generated comparison table for the top 3 alternates. */
export interface NocAlternatesComparison {
  /** 3 key dimensions that differentiate the candidates (e.g. "Work setting", "License required"). */
  dimensions: string[];
  /** One entry per candidate — values align positionally with `dimensions`. */
  entries: { code: string; values: string[] }[];
}

/** P2: Candidates shown when similarity is below threshold — user picks one to explore. */
export interface NocAlternatesResult {
  candidates: { code: string; title: string; similarity: number }[];
  message: string;
  /** AI-generated side-by-side comparison of top 3 candidates — present when similarity < threshold. */
  comparison?: NocAlternatesComparison;
}

/** P6: Friendly redirect shown when no occupation is found or query is off-topic. */
export interface NocRedirectResult {
  message: string;
  suggestions: string[];
}

export type ConversationState = "idle" | "awaiting_clarification" | "confirmed";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  nocResult?: NocResult;
  nocComparison?: NocComparisonResult;
  /** P2: Set when the assistant is showing candidate chips and waiting for the user to pick one. */
  nocAlternates?: NocAlternatesResult;
  /** P6: Set when there is no match and the assistant is redirecting the user with tips. */
  nocRedirect?: NocRedirectResult;
  /** P4: Tracks whether this assistant turn is waiting for a clarifying answer. */
  conversationState?: ConversationState;
  timestamp: Date;
}
