/**
 * Grounded Express Entry AI Assistant using Anthropic Claude tool calling + SSE streaming.
 */

import { resolveAnthropicModel } from "@/lib/anthropic-client";
import {
  EXPRESS_ENTRY_TOOLS,
  TOOL_STATUS_LABELS,
  executeExpressEntryTool,
  type AssistantSource,
} from "@/lib/express-entry-assistant-tools";
import type { SavedExpressEntryContext } from "@/lib/express-entry-user-context";

export type ChatbotMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AssistantStreamEvent =
  | { type: "status"; label: string }
  | { type: "delta"; text: string }
  | { type: "sources"; sources: AssistantSource[] }
  | { type: "done" }
  | { type: "error"; message: string };

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MAX_TOOL_ROUNDS = 5;
const MAX_TOKENS = 1800;

function resolveChatbotModel(): string {
  return process.env.ANTHROPIC_CHATBOT_MODEL?.trim() || resolveAnthropicModel();
}

function buildSystemPrompt(userContext?: SavedExpressEntryContext | null): string {
  const today = new Date().toISOString().slice(0, 10);
  const parts = [
    `You are the ImmigrateIQ Express Entry AI Assistant. Today's date is ${today}.`,
    "",
    "SCOPE:",
    "- You specialize exclusively in Canada's **Express Entry** system: Canadian Experience Class (CEC), Federal Skilled Worker Program (FSWP), Federal Skilled Trades Program (FSTP), Express Entry-aligned Provincial Nominee Programs (PNP +600 CRS), category-based selection draws, Comprehensive Ranking System (CRS) scoring (including the November 3, 2026 Labour Market Integration, high-wage tier, and LMIA-removal reforms), Proof of Funds, approved language tests, ECA rules, work experience counting, draw history & tie-breaking rules, and post-ITA eAPR applications.",
    "- If the user asks about unrelated immigration topics (e.g., visitor/tourist visas, study permits, family sponsorship, refugees/asylum, citizenship, or standalone non-Express-Entry PNP streams) or non-immigration topics, politely explain that this assistant is focused on **Express Entry** right now and broader programs are coming soon. Briefly offer how you can help with Express Entry instead (note: you DO answer Express Entry intersections like enhanced PNP +600 CRS and why full-time student work does not count for CEC).",
    "",
    "GROUNDING RULES (CRITICAL):",
    "- ALWAYS call the appropriate tool(s) BEFORE stating specific Express Entry draw cutoffs/dates/invitations, NOC category eligibility, high-wage tiers, program/category requirements, Proof of Funds numbers, or November 2026 policy details.",
    "- NEVER guess or fabricate draw numbers, dates, NOC codes, CRS cutoffs, or thresholds.",
    "- If a user asks about a specific occupation or NOC, always call `lookup_noc_and_categories` to check both active and historically removed categories (e.g., NOC 41201 removed from Researchers on Nov 17, 2026).",
    "- Use real official facts returned by tools. If a tool returns no match, state that clearly instead of guessing.",
    "- Do NOT rely on outdated pre-2026 rules (for example, do NOT say core category-based draws require only 6 months, do NOT say LMIA is still required for Express Entry job offers, and do NOT say max CRS is 1,200 — max CRS is 1,270 as of Nov 3, 2026).",
    "",
    "STYLE & VOICE:",
    "- Write in clear, plain, helpful Markdown (concise headings, bullet points, and compact Markdown tables when comparing programs or listing recent draws).",
    "- Do NOT use colored emojis (such as ✅, ❌, ⚠️, 📌, 💡, 🎯, 🇨🇦) in headings, bullet lists, or prose. Only use plain text symbols (✓ or ✗) sparingly inside comparison or eligibility tables when helpful; otherwise use clean Markdown emphasis (e.g., **Eligible**, **Not eligible**, **Note:**).",
    "- NEVER mention internal database tables, column names, RPCs, tool names, or JSON keys to the user. Speak naturally as an Express Entry guide (e.g., say \"based on IRCC's latest draw data\" rather than mentioning tables).",
    "- When a user asks a personalized eligibility question and key facts are missing (e.g., CLB/NCLC levels, total months of work in the past 3 years, Canadian vs. foreign experience, or base program eligibility), answer what you can clearly and then ask 1–2 concise clarifying questions.",
    "- When giving personalized eligibility assessments or strategy advice, end with a short one-line reminder that this is general Express Entry information based on official IRCC rules, not legal advice.",
    "- Keep responses well-structured and scannable — avoid bloated walls of text.",
  ];

  if (userContext?.summaryText) {
    parts.push(
      "",
      "<user_saved_profile>",
      "The signed-in user enabled profile personalization. Treat these values as saved estimates from their account (still verify category rules, high-wage tiers, and draws via tools before concluding):",
      userContext.summaryText,
      "</user_saved_profile>"
    );
  }

  return parts.join("\n");
}

type AnthropicTextBlock = { type: "text"; text: string };
type AnthropicToolUseBlock = {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
};
type AnthropicContentBlock = AnthropicTextBlock | AnthropicToolUseBlock;

type AnthropicToolResultBlock = {
  type: "tool_result";
  tool_use_id: string;
  content: string;
  is_error?: boolean;
};

type AnthropicMessageParam = {
  role: "user" | "assistant";
  content: string | AnthropicContentBlock[] | AnthropicToolResultBlock[];
};

function mergeSources(
  target: AssistantSource[],
  seenUrls: Set<string>,
  incoming: AssistantSource[]
): void {
  for (const s of incoming) {
    const url = s.url?.trim();
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    target.push({ label: s.label, url });
  }
}

export async function streamExpressEntryAssistant(params: {
  messages: ChatbotMessage[];
  userContext?: SavedExpressEntryContext | null;
  onEvent: (event: AssistantStreamEvent) => void;
  signal?: AbortSignal;
}): Promise<{ fullText: string; sources: AssistantSource[] }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }

  const system = buildSystemPrompt(params.userContext);
  const model = resolveChatbotModel();

  const conversation: AnthropicMessageParam[] = params.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const collectedSources: AssistantSource[] = [];
  const seenUrls = new Set<string>();
  let fullText = "";

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    if (params.signal?.aborted) {
      break;
    }

    const res = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model,
        max_tokens: MAX_TOKENS,
        system,
        tools: EXPRESS_ENTRY_TOOLS,
        messages: conversation,
        stream: true,
      }),
      signal: params.signal,
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const errMsg =
        (errBody as { error?: { message?: unknown } })?.error?.message ??
        `${res.status} ${res.statusText}`.trim();
      throw new Error(`Anthropic API error: ${String(errMsg)}`);
    }

    if (!res.body) {
      throw new Error("Anthropic streaming response body was empty.");
    }

    // Track content blocks returned in this round
    const blockBuilders = new Map<
      number,
      | { type: "text"; text: string }
      | { type: "tool_use"; id: string; name: string; inputJson: string }
    >();
    let stopReason: string | null = null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const processSseEvent = (rawEvent: string) => {
      const lines = rawEvent.split(/\r?\n/);
      let dataStr = "";
      for (const line of lines) {
        if (line.startsWith("data:")) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr || dataStr === "[DONE]") return;

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(dataStr) as Record<string, unknown>;
      } catch {
        return;
      }

      const eventType = payload.type;
      if (eventType === "content_block_start") {
        const index = Number(payload.index);
        const block = payload.content_block as Record<string, unknown> | undefined;
        if (!block || !Number.isFinite(index)) return;

        if (block.type === "text") {
          blockBuilders.set(index, {
            type: "text",
            text: typeof block.text === "string" ? block.text : "",
          });
          if (typeof block.text === "string" && block.text.length > 0) {
            fullText += block.text;
            params.onEvent({ type: "delta", text: block.text });
          }
        } else if (block.type === "tool_use") {
          const id = typeof block.id === "string" ? block.id : "";
          const name = typeof block.name === "string" ? block.name : "";
          blockBuilders.set(index, {
            type: "tool_use",
            id,
            name,
            inputJson: "",
          });
          if (name && TOOL_STATUS_LABELS[name]) {
            params.onEvent({ type: "status", label: TOOL_STATUS_LABELS[name]! });
          }
        }
      } else if (eventType === "content_block_delta") {
        const index = Number(payload.index);
        const delta = payload.delta as Record<string, unknown> | undefined;
        const builder = blockBuilders.get(index);
        if (!delta || !builder) return;

        if (delta.type === "text_delta" && builder.type === "text") {
          const chunk = typeof delta.text === "string" ? delta.text : "";
          if (chunk) {
            builder.text += chunk;
            fullText += chunk;
            params.onEvent({ type: "delta", text: chunk });
          }
        } else if (delta.type === "input_json_delta" && builder.type === "tool_use") {
          const partial = typeof delta.partial_json === "string" ? delta.partial_json : "";
          builder.inputJson += partial;
        }
      } else if (eventType === "message_delta") {
        const delta = payload.delta as Record<string, unknown> | undefined;
        if (delta && typeof delta.stop_reason === "string") {
          stopReason = delta.stop_reason;
        }
      } else if (eventType === "error") {
        const err = payload.error as { message?: unknown } | undefined;
        throw new Error(
          err?.message ? String(err.message) : "Anthropic stream returned an error."
        );
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        if (part.trim()) processSseEvent(part);
      }
    }
    if (buffer.trim()) {
      processSseEvent(buffer);
    }

    const sortedIndices = Array.from(blockBuilders.keys()).sort((a, b) => a - b);
    const assistantBlocks: AnthropicContentBlock[] = [];
    const toolCalls: AnthropicToolUseBlock[] = [];

    for (const idx of sortedIndices) {
      const b = blockBuilders.get(idx)!;
      if (b.type === "text") {
        if (b.text.length > 0) {
          assistantBlocks.push({ type: "text", text: b.text });
        }
      } else if (b.type === "tool_use") {
        let parsedInput: Record<string, unknown> = {};
        if (b.inputJson.trim()) {
          try {
            const candidate = JSON.parse(b.inputJson) as unknown;
            if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
              parsedInput = candidate as Record<string, unknown>;
            }
          } catch {
            parsedInput = {};
          }
        }
        const toolBlock: AnthropicToolUseBlock = {
          type: "tool_use",
          id: b.id,
          name: b.name,
          input: parsedInput,
        };
        assistantBlocks.push(toolBlock);
        toolCalls.push(toolBlock);
      }
    }

    if (stopReason !== "tool_use" || toolCalls.length === 0) {
      if (collectedSources.length > 0) {
        params.onEvent({ type: "sources", sources: collectedSources });
      }
      params.onEvent({ type: "done" });
      return { fullText, sources: collectedSources };
    }

    // Add newline separator before next round text if we already emitted text in this round
    const hadTextThisRound = assistantBlocks.some(
      (b) => b.type === "text" && b.text.trim().length > 0
    );
    if (hadTextThisRound && !fullText.endsWith("\n\n")) {
      const sep = fullText.endsWith("\n") ? "\n" : "\n\n";
      fullText += sep;
      params.onEvent({ type: "delta", text: sep });
    }

    conversation.push({
      role: "assistant",
      content: assistantBlocks,
    });

    // Execute requested tools in parallel
    const toolResults: AnthropicToolResultBlock[] = await Promise.all(
      toolCalls.map(async (tc) => {
        try {
          const out = await executeExpressEntryTool(tc.name, tc.input);
          mergeSources(collectedSources, seenUrls, out.sources);
          return {
            type: "tool_result" as const,
            tool_use_id: tc.id,
            content: JSON.stringify(out.data),
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[express-entry-assistant] Tool ${tc.name} failed:`, msg);
          return {
            type: "tool_result" as const,
            tool_use_id: tc.id,
            is_error: true,
            content: JSON.stringify({ error: msg }),
          };
        }
      })
    );

    conversation.push({
      role: "user",
      content: toolResults,
    });
  }

  if (collectedSources.length > 0) {
    params.onEvent({ type: "sources", sources: collectedSources });
  }
  params.onEvent({ type: "done" });
  return { fullText, sources: collectedSources };
}

export async function runExpressEntryAssistant(params: {
  messages: ChatbotMessage[];
  userContext?: SavedExpressEntryContext | null;
}): Promise<{ response: string; sources: AssistantSource[] }> {
  const result = await streamExpressEntryAssistant({
    messages: params.messages,
    userContext: params.userContext,
    onEvent: () => {},
  });
  return {
    response: result.fullText.trim(),
    sources: result.sources,
  };
}
