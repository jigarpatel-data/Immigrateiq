/**
 * Shared Google Gemini embedding helper (`gemini-embedding-001`, 1536 dims).
 *
 * Uses Matryoshka Representation Learning (MRL) truncation to 1536 dimensions
 * and L2-normalizes the resulting vector for cosine similarity in pgvector.
 */

export const GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
export const GEMINI_EMBEDDING_DIMENSIONS = 1536;

export type GeminiEmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

function l2Normalize(values: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    sumSq += values[i]! * values[i]!;
  }
  const norm = Math.sqrt(sumSq);
  if (!Number.isFinite(norm) || norm === 0) return values;
  return values.map((v) => v / norm);
}

export async function embedTextWithGemini(
  text: string,
  options?: {
    taskType?: GeminiEmbeddingTaskType;
    title?: string;
  }
): Promise<number[]> {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing env: GEMINI_API_KEY (or GOOGLE_GENAI_API_KEY) is not set.");
  }

  const trimmedText = text.trim();
  if (!trimmedText) {
    throw new Error("Cannot embed empty text.");
  }

  const taskType: GeminiEmbeddingTaskType = options?.taskType ?? "RETRIEVAL_QUERY";
  const body: Record<string, unknown> = {
    model: `models/${GEMINI_EMBEDDING_MODEL}`,
    taskType,
    outputDimensionality: GEMINI_EMBEDDING_DIMENSIONS,
    content: {
      parts: [{ text: trimmedText }],
    },
  };

  if (taskType === "RETRIEVAL_DOCUMENT" && options?.title?.trim()) {
    body.title = options.title.trim();
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_EMBEDDING_MODEL}:embedContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });

  const raw: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = raw as { error?: { message?: unknown; status?: unknown } };
    const detail = errObj?.error?.message
      ? String(errObj.error.message)
      : `${res.status} ${res.statusText}`.trim();
    throw new Error(`Gemini embedding API error (${res.status}): ${detail}`);
  }

  const values = (raw as { embedding?: { values?: unknown } })?.embedding?.values;
  if (!Array.isArray(values) || values.length !== GEMINI_EMBEDDING_DIMENSIONS) {
    const got = Array.isArray(values) ? values.length : typeof values;
    throw new Error(
      `Gemini embedding returned unexpected dimension (expected ${GEMINI_EMBEDDING_DIMENSIONS}, got ${got}).`
    );
  }

  return l2Normalize(values.map((v) => Number(v)));
}
