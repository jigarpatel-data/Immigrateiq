-- Program Finder: flat view joining category_occupations, stream, and Programs.
-- Run in Supabase SQL Editor. Default view name matches SUPABASE_PROGRAM_FINDER_VIEW
-- or falls back to program_eligibility_v in the app.

CREATE OR REPLACE VIEW public.program_eligibility_v
WITH (security_invoker = true) AS
SELECT DISTINCT
  s.stream_id,
  s.program_id,
  s.stream_name,
  s.program_requirement AS program_requirements,
  co.category_id,
  co.category_name,
  co.noc_code,
  co.occupation AS occupation,
  co.teer_category,
  p.program_name,
  p.program_pathway,
  p.main_requirements,
  p.work_experience,
  p.language_requirement,
  p.job_offer_required,
  p.other
FROM public.category_occupations co
INNER JOIN public.stream s ON s.stream_id = co.category_id
INNER JOIN public."Programs" p ON s.program_id = p.program_id
WHERE co.effective_to IS NULL;

-- Server-only access via service_role; deny anon/authenticated/PUBLIC.
REVOKE ALL ON public.program_eligibility_v FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.program_eligibility_v TO service_role;

COMMENT ON VIEW public.program_eligibility_v IS
  'Next Stop program-finder: one row per eligible occupation with stream and program metadata.';
