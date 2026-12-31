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
 * Server-only Supabase client (Server Components, server actions, route handlers, CLI scripts).
 *
 * Env (set in `.env.local` and hosting secrets):
 * - `SUPABASE_URL` (preferred, server-only) or `NEXT_PUBLIC_SUPABASE_URL` — Project URL from Supabase → Settings → API
 * - `SUPABASE_SERVICE_ROLE_KEY` — **Server only**; bypasses RLS. Required so all tables/views/RPCs can stay default-deny for `anon`/`authenticated`.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getSupabaseConfigError(): string | null {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    return (
      "Supabase is not configured. Set a valid SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL; project URL, not /rest/v1) and " +
      "SUPABASE_SERVICE_ROLE_KEY. Keys are under Supabase → Settings → API."
    );
  }
  return null;
}
