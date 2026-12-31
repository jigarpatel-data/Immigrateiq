import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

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

if (!process.env.OPENAI_API_KEY) {
  console.error("Missing env: OPENAI_API_KEY is not set");
  process.exit(1);
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ─── Row type ─────────────────────────────────────────────────────────────────

type NocRow = {
  noc_code: string;
  job_title: string;
  example_titles: string | null;
  job_description: string | null;
  class_definition: string | null;
};

// ─── Embedding text builders ──────────────────────────────────────────────────

/**
 * TITLE EMBEDDING
 * Short + title-focused — designed to match short user queries
 * like "personal support worker" or "registered nurse"
 *
 * Includes: job_title + example_titles + class_definition
 * Max: 2000 chars — keeps it concise for better cosine similarity
 */
function buildTitleEmbeddingText(row: NocRow): string {
  // Parse example titles — split on newlines and commas, take top 20
  const titles = (row.example_titles ?? "")
    .split(/[\n,]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 2)
    .slice(0, 20)
    .join(", ");

  // Short class definition — first 200 chars only
  const shortDef = (row.class_definition ?? "")
    .trim()
    .slice(0, 200);

  const text = [
    row.job_title,
    titles,
    shortDef,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);

  return text;
}

/**
 * DESCRIPTION EMBEDDING
 * Duty-focused — designed to match long user queries
 * like pasted job descriptions (>= 50 words)
 *
 * Includes: job_description only
 * Max: 4000 chars — enough to capture all duties
 */
function buildDescEmbeddingText(row: NocRow): string {
  return (row.job_description ?? "").trim().slice(0, 4000);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function generateEmbeddings() {
  console.log("Fetching NOC rows missing embedding_title or embedding_desc...")

  // Fetch rows where EITHER embedding is missing
  const { data: rows, error } = await supabase
    .from("noc_data")
    .select("noc_code, job_title, example_titles, job_description, class_definition")
    .or("embedding_title.is.null,embedding_desc.is.null")

  if (error) {
    console.error("Error fetching rows:", error.message);
    return;
  }

  if (!rows || rows.length === 0) {
    console.log("All rows already have embeddings — nothing to do.");
    return;
  }

  console.log(`Found ${rows.length} rows to process\n`);

  const batchSize = 20;
  let processed = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = (rows as NocRow[]).slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (row) => {
        try {
          const titleText = buildTitleEmbeddingText(row);
          const descText = buildDescEmbeddingText(row);

          // Skip if both texts are empty
          if (!titleText.trim() && !descText.trim()) {
            console.warn(`⚠ ${row.noc_code} — skipped (no text to embed)`);
            return;
          }

          // Generate both embeddings in parallel
          const [titleRes, descRes] = await Promise.all([
            openai.embeddings.create({
              model: "text-embedding-3-small",
              input: titleText || row.job_title, // fallback to job_title if empty
            }),
            openai.embeddings.create({
              model: "text-embedding-3-small",
              input: descText || row.job_title, // fallback to job_title if empty
            }),
          ]);

          const embeddingTitle = titleRes.data[0].embedding;
          const embeddingDesc = descRes.data[0].embedding;

          // Save both in one update
          const { error: updateError } = await supabase
            .from("noc_data")
            .update({
              embedding_title: embeddingTitle,
              embedding_desc: embeddingDesc,
            })
            .eq("noc_code", row.noc_code);

          if (updateError) {
            console.error(
              `✗ ${row.noc_code} — update error: ${updateError.message}`
            );
            failed++;
          } else {
            processed++;
            console.log(
              `✓ ${row.noc_code} — ${row.job_title} ` +
              `(title: ${titleText.length} chars, desc: ${descText.length} chars)`
            );
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`✗ ${row.noc_code} — exception: ${msg}`);
          failed++;
        }
      })
    );

    // Delay between batches to avoid rate limits
    if (i + batchSize < rows.length) {
      console.log(
        `\nBatch ${Math.floor(i / batchSize) + 1} done. ` +
        `Progress: ${processed}/${rows.length}. Waiting 1s...\n`
      );
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  console.log("\n─────────────────────────────────");
  console.log(`Done!`);
  console.log(`  ✓ Processed: ${processed}`);
  console.log(`  ✗ Failed:    ${failed}`);
  console.log(`  Total:       ${rows.length}`);
  console.log("─────────────────────────────────");

  if (failed > 0) {
    console.log("\nRe-run the script to retry failed rows.");
  }
}

generateEmbeddings();