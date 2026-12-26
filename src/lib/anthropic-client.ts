/** Shared Anthropic Messages API helper (NOC + CRS interview). */

const DEFAULT_MODEL = "claude-sonnet-4-6";

export function resolveAnthropicModel(): string {
  return process.env.ANTHROPIC_NOC_MODEL?.trim() || DEFAULT_MODEL;
}

export async function callAnthropic(params: {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set.");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: resolveAnthropicModel(),
      max_tokens: params.maxTokens ?? 1024,
      system: params.system,
      messages: params.messages,
    }),
  });

  const raw: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`.trim();
    const r = raw as { error?: { message?: unknown } };
    if (r?.error?.message) msg = String(r.error.message);
    throw new Error(`Anthropic API error: ${msg}`);
  }

  const content = (raw as { content?: Array<{ type?: string; text?: string }> }).content;
  if (!Array.isArray(content)) return "";
  return content.map((b) => (b.type === "text" ? b.text ?? "" : "")).join("").trim();
}

/** Parse JSON object from model output (strips optional markdown fences). */
export function parseJsonObject<T>(text: string): T | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
