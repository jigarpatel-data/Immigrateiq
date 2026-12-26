-- Program Finder: browse view joining stream + Programs for stable column names.
-- Run in Supabase SQL Editor. Override with SUPABASE_PROGRAM_BROWSE_TABLE / SUPABASE_PROGRAM_BROWSE_VIEW.
-- Default app fallback remains "stream" if this view is not created.

CREATE OR REPLACE VIEW public.program_browse_v AS
SELECT
  s.stream_id,
  s.program_id,
  s.stream_name,
  COALESCE(p.program_name, s.program_id::text) AS program_name,
  s.program_requirement
FROM public.stream s
LEFT JOIN public."Programs" p ON s.program_id = p.program_id;

-- Prefer authenticated + service_role; avoid broad anon SELECT in production.
-- GRANT SELECT ON public.program_browse_v TO authenticated, service_role;

COMMENT ON VIEW public.program_browse_v IS
  'Next Stop program-finder browse tab: one row per stream with program name.';
