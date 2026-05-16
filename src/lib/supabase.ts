import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(rawUrl?: string): string | null {
  const value = rawUrl?.trim()
  if (!value) return null
  try {
    const parsed = new URL(value)

    // ← add this check
    if (!parsed.hostname.includes('supabase')) {
      console.warn('[Supabase] URL does not look like a Supabase URL:', parsed.hostname)
      // still continue — don't block custom domains
    }

    if (parsed.pathname.startsWith("/rest/v1")) {
      parsed.pathname = ""
      parsed.search = ""
      parsed.hash = ""
    }
    return parsed.toString().replace(/\/$/, "")
  } catch {
    return null
  }
}

function getSupabaseCredentials() {
  const url = normalizeSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  )
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 
    process.env.SUPABASE_ANON_KEY
  )?.trim()
  return { url, key }
}

export function createNocSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseCredentials()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
