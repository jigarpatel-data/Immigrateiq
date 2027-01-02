-- Distinct filter values in one round-trip per column (replaces client-side full-table scans).
-- Run in Supabase SQL Editor. If your draws view is not `draw_table_enriched_v`, replace it below
-- or duplicate these functions for your view name (must match SUPABASE_DRAWS_TABLE without schema).

CREATE OR REPLACE FUNCTION public.get_draw_distinct_program_names()
RETURNS TABLE (program_name text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT DISTINCT btrim(program_name::text) AS program_name
  FROM public.draw_table_enriched_v
  WHERE program_name IS NOT NULL AND btrim(program_name::text) <> ''
  ORDER BY 1;
$$;

CREATE OR REPLACE FUNCTION public.get_draw_distinct_categories()
RETURNS TABLE (category text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT DISTINCT btrim(category::text) AS category
  FROM public.draw_table_enriched_v
  WHERE category IS NOT NULL AND btrim(category::text) <> ''
  ORDER BY 1;
$$;

CREATE OR REPLACE FUNCTION public.get_draw_program_categories()
RETURNS TABLE (program_name text, category text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT DISTINCT
    btrim(program_name::text) AS program_name,
    btrim(category::text) AS category
  FROM public.draw_table_enriched_v
  WHERE (program_name IS NOT NULL AND btrim(program_name::text) <> '')
     OR (category IS NOT NULL AND btrim(category::text) <> '')
  ORDER BY 1, 2;
$$;

REVOKE EXECUTE ON FUNCTION public.get_draw_distinct_program_names() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_draw_distinct_categories() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_draw_program_categories() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_draw_distinct_program_names() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_draw_distinct_categories() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_draw_program_categories() TO service_role;
