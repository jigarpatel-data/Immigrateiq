import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(rawUrl?: string): string | null {
  const value = rawUrl?.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    // Users often paste the REST endpoint. Supabase client expects project root URL.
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

/**
 * Server-only Supabase client (Server Components, server actions, route handlers).
 *
 * Env (set in `.env.local` and hosting secrets):
 * - `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` — Project URL from Supabase → Settings → API
 * - `SUPABASE_SERVICE_ROLE_KEY` — **Server only**; bypasses RLS. Prefer for trusted server reads.
 *   OR `SUPABASE_ANON_KEY` with RLS policies that allow the reads you need (no service role in repo).
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const key = serviceKey ?? anonKey;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getSupabaseConfigError(): string | null {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    return (
      "Supabase is not configured. Set a valid NEXT_PUBLIC_SUPABASE_URL (project URL, not /rest/v1) or SUPABASE_URL, and " +
      "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY. Keys are under Supabase → Settings → API."
    );
  }
  return null;
}
