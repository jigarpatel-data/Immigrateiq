import { z } from "zod";

/** Validated at import (build + runtime). Required for Next.js client bundle. */
const clientEnvSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1, "NEXT_PUBLIC_FIREBASE_API_KEY is required"),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1, "NEXT_PUBLIC_FIREBASE_PROJECT_ID is required"),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1, "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is required"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_STRIPE_PRICE_ID: z.string().min(1, "NEXT_PUBLIC_STRIPE_PRICE_ID is required"),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),
  NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC: z.string().optional(),
  NEXT_PUBLIC_STRIPE_CHECKOUT_ORIGIN: z.string().optional(),
});

/** Validated on first access at runtime (API routes, server actions). Not required during `next build`. */
const serverEnvSchema = z.object({
  STRIPE_SECRET_KEY: z.string().min(1, "STRIPE_SECRET_KEY is required"),
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  ANTHROPIC_API_KEY: z.string().min(1, "ANTHROPIC_API_KEY is required"),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_DRAWS_TABLE: z.string().optional(),
  PINECONE_API_KEY: z.string().optional(),
  PINECONE_INDEX_NAME: z.string().optional(),
  PINECONE_HOST_URL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  ANTHROPIC_NOC_MODEL: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_KEY: z.string().optional(),
});

function formatEnvError(label: string, error: z.ZodError): string {
  const missing = error.issues
    .map((issue) => `  • ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  return `\n\nMissing or invalid ${label}:\n${missing}\n\nSet them in .env.local (dev) or Firebase App Hosting secrets (deploy).\n`;
}

const clientParsed = clientEnvSchema.safeParse(process.env);
if (!clientParsed.success) {
  throw new Error(formatEnvError("environment variables (client)", clientParsed.error));
}

export const env = clientParsed.data;

let serverEnvCache: z.infer<typeof serverEnvSchema> | null = null;

/** Server-only secrets; call from API routes / server code instead of reading process.env ad hoc. */
export function getServerEnv(): z.infer<typeof serverEnvSchema> {
  if (serverEnvCache) return serverEnvCache;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(formatEnvError("environment variables (server)", parsed.error));
  }
  serverEnvCache = parsed.data;
  return serverEnvCache;
}
