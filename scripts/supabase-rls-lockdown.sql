-- =============================================================================
-- ImmigrateIQ — Supabase RLS & Privilege Lockdown (server-only service_role)
-- =============================================================================
-- Run this in Supabase -> SQL Editor AFTER deploying the app changes that use
-- SUPABASE_SERVICE_ROLE_KEY for all server queries and scripts.
--
-- Why this is safe for ImmigrateIQ:
--   - All Supabase calls run server-side (Next.js Server Actions, API routes,
--     and CLI scripts) using SUPABASE_SERVICE_ROLE_KEY.
--   - User authentication is handled by Firebase Auth, not Supabase Auth.
--   - `service_role` bypasses RLS, so default-deny RLS with no anon/authenticated
--     policies blocks all direct client/DevTools/curl access to Supabase while
--     keeping the app working normally.
--
-- This script is idempotent and guards each object with existence checks so
-- optional tables/views/functions that are not installed won't abort execution.
-- =============================================================================

-- 1. Base tables: enable RLS, drop existing policies, revoke anon/authenticated/PUBLIC
DO $$
DECLARE
  tbl text;
  pol record;
  target_tables text[] := ARRAY[
    'public.noc_data',
    'public.draw_table',
    'public.stream',
    'public."Programs"',
    'public.category_occupations',
    'public.program_pathway_rules',
    'public.stream_requirements',
    'public.immigration_knowledge_docs'
  ];
BEGIN
  FOREACH tbl IN ARRAY target_tables LOOP
    IF to_regclass(tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', tbl);

      -- Drop any existing policies on this table (default-deny for anon/authenticated)
      FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND format('%I.%I', schemaname, tablename) = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %s', pol.policyname, tbl);
      END LOOP;

      EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', tbl);
    ELSE
      RAISE NOTICE 'Skipping missing table: %', tbl;
    END IF;
  END LOOP;
END $$;

-- 2. Views: enforce security_invoker = true and restrict access to service_role
DO $$
DECLARE
  vw text;
  target_views text[] := ARRAY[
    'public.draw_table_enriched_v',
    'public.program_eligibility_v',
    'public.program_browse_v'
  ];
BEGIN
  FOREACH vw IN ARRAY target_views LOOP
    IF to_regclass(vw) IS NOT NULL THEN
      EXECUTE format('ALTER VIEW %s SET (security_invoker = true)', vw);
      EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', vw);
      EXECUTE format('GRANT SELECT ON TABLE %s TO service_role', vw);
    ELSE
      RAISE NOTICE 'Skipping missing view: %', vw;
    END IF;
  END LOOP;
END $$;

-- 3. RPC functions: revoke EXECUTE from PUBLIC/anon/authenticated, grant to service_role
DO $$
DECLARE
  fn text;
  target_funcs text[] := ARRAY[
    'public.match_noc_title(extensions.vector, double precision, integer)',
    'public.match_noc_desc(extensions.vector, double precision, integer)',
    'public.get_draw_distinct_program_names()',
    'public.get_draw_distinct_categories()',
    'public.get_draw_program_categories()',
    'public.match_immigration_knowledge(public.vector, text, text, text, double precision, integer)'
  ];
BEGIN
  FOREACH fn IN ARRAY target_funcs LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
    ELSE
      RAISE NOTICE 'Skipping missing function: %', fn;
    END IF;
  END LOOP;

  -- Harden search_path on vector similarity RPCs if present
  IF to_regprocedure('public.match_noc_title(extensions.vector, double precision, integer)') IS NOT NULL THEN
    ALTER FUNCTION public.match_noc_title(extensions.vector(1536), double precision, integer)
      SET search_path = public, extensions;
  END IF;
  IF to_regprocedure('public.match_noc_desc(extensions.vector, double precision, integer)') IS NOT NULL THEN
    ALTER FUNCTION public.match_noc_desc(extensions.vector(1536), double precision, integer)
      SET search_path = public, extensions;
  END IF;
END $$;

-- =============================================================================
-- 4. Read-only verification queries
--    Check every table/view in `public` so no extra table was left exposed.
-- =============================================================================

-- 4a. RLS status for all base tables in public (expect rowsecurity = true)
SELECT
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 4b. Remaining RLS policies in public (expect 0 rows for locked-down tables)
SELECT
  schemaname,
  tablename,
  policyname,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 4c. Remaining table/view grants for anon/authenticated (expect 0 rows)
SELECT
  table_schema,
  table_name,
  grantee,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- 4d. Remaining RPC EXECUTE grants for anon/authenticated/PUBLIC (expect 0 rows)
SELECT
  routine_schema,
  routine_name,
  grantee,
  privilege_type
FROM information_schema.role_routine_grants
WHERE routine_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY routine_name, grantee, privilege_type;
