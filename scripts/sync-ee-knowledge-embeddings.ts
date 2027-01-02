import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import {
  GEMINI_EMBEDDING_DIMENSIONS,
  GEMINI_EMBEDDING_MODEL,
  embedTextWithGemini,
} from "../src/lib/gemini-embeddings";

dotenv.config({ path: ".env.local" });

// ─── Supabase URL normalizer ──────────────────────────────────────────────────

function normalizeSupabaseUrl(raw?: string): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.pathname.startsWith("/rest/v1")) {
      parsed.pathname = "";
      parsed.search = "";
      parsed.hash = "";
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

// ─── Init clients ─────────────────────────────────────────────────────────────

const supabaseUrl = normalizeSupabaseUrl(
  process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
);
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Missing env: set SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY"
  );
  process.exit(1);
}

if (!process.env.GEMINI_API_KEY?.trim() && !process.env.GOOGLE_GENAI_API_KEY?.trim()) {
  console.error("Missing env: GEMINI_API_KEY (or GOOGLE_GENAI_API_KEY) is not set");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const FORCE_REEMBED = process.argv.includes("--force");
const BATCH_SIZE = 5;
const BATCH_DELAY_MS = 400;
const MAX_INPUT_CHARS = 6000;

type KnowledgeDocRow = {
  id: number;
  slug: string;
  topic: string;
  title: string;
  content_md: string;
};

function buildEmbeddingInput(row: KnowledgeDocRow): string {
  return `${row.title}\nTopic: ${row.topic}\n\n${row.content_md}`.trim().slice(0, MAX_INPUT_CHARS);
}

async function syncEmbeddings() {
  console.log(
    `Embedding model: ${GEMINI_EMBEDDING_MODEL} (${GEMINI_EMBEDDING_DIMENSIONS} dims)`
  );
  console.log(
    FORCE_REEMBED
      ? "Fetching all active immigration_knowledge_docs (--force)..."
      : "Fetching active immigration_knowledge_docs missing embeddings..."
  );

  let query = supabase
    .from("immigration_knowledge_docs")
    .select("id, slug, topic, title, content_md")
    .is("effective_to", null)
    .order("id", { ascending: true });

  if (!FORCE_REEMBED) {
    query = query.is("embedding", null);
  }

  const { data: rows, error } = await query;

  if (error) {
    console.error("Error fetching immigration_knowledge_docs:", error.message);
    process.exit(1);
  }

  if (!rows || rows.length === 0) {
    console.log("All active knowledge docs already have embeddings — nothing to do.");
    return;
  }

  console.log(`Found ${rows.length} doc(s) to embed\n`);

  let processed = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = (rows as KnowledgeDocRow[]).slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (row) => {
        try {
          const input = buildEmbeddingInput(row);
          if (!input) {
            console.warn(`⚠ ${row.slug} — skipped (empty text)`);
            return;
          }

          const embedding = await embedTextWithGemini(input, {
            taskType: "RETRIEVAL_DOCUMENT",
            title: row.title,
          });

          const { error: updateError } = await supabase
            .from("immigration_knowledge_docs")
            .update({ embedding, updated_at: new Date().toISOString() })
            .eq("id", row.id);

          if (updateError) {
            console.error(`✗ ${row.slug} — update error: ${updateError.message}`);
            failed++;
          } else {
            processed++;
            console.log(`✓ ${row.slug} (${input.length} chars)`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`✗ ${row.slug} — exception: ${msg}`);
          failed++;
        }
      })
    );

    if (i + BATCH_SIZE < rows.length) {
      await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  console.log("\n─────────────────────────────────");
  console.log("Done!");
  console.log(`  ✓ Processed: ${processed}`);
  console.log(`  ✗ Failed:    ${failed}`);
  console.log(`  Total:       ${rows.length}`);
  console.log("─────────────────────────────────");

  if (failed > 0) {
    process.exit(1);
  }
}

syncEmbeddings();
