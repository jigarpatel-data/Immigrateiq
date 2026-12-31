import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "@/lib/supabase/server-client";

/**
 * Server-only Supabase client wrapper for NOC lookups.
 * Always delegates to `getSupabaseServerClient()` (`SUPABASE_SERVICE_ROLE_KEY`)
 * so `noc_data` and embedding RPCs can remain locked down via RLS.
 */
export function createNocSupabaseClient(): SupabaseClient | null {
  return getSupabaseServerClient();
}
