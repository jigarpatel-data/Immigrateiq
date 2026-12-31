-- Draw Tracker: enriched view joining draw_table, active streams, category_occupations, and Programs.
-- Run in Supabase SQL Editor. Matches SUPABASE_DRAWS_TABLE (default: draw_table_enriched_v).

CREATE OR REPLACE VIEW public.draw_table_enriched_v
WITH (security_invoker = true) AS
SELECT DISTINCT
  d.ircc_draw_n AS draw_id,
  d.draw_date,
  d.stream_id,
  d.score_cutoff AS score,
  d.invitations AS total_draw_invitations,
  d.tie_breaking_time,
  d.rank_needed,
  d.other_details AS details,
  s.program_id,
  s.stream_name AS category,
  p.program_name,
  c.occupation,
  c.noc_code,
  c.teer_category
FROM public.draw_table d
INNER JOIN public.stream s
  ON d.stream_id::text = s.stream_id::text
LEFT JOIN public.category_occupations c
  ON d.stream_id::text = c.category_id::text
 AND d.draw_date >= c.effective_from
 AND (c.effective_to IS NULL OR d.draw_date <= c.effective_to)
LEFT JOIN public."Programs" p
  ON s.program_id::text = p.program_id::text
WHERE s.status = 'active';

-- Server-only access via service_role; deny anon/authenticated/PUBLIC.
REVOKE ALL ON public.draw_table_enriched_v FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.draw_table_enriched_v TO service_role;

COMMENT ON VIEW public.draw_table_enriched_v IS
  'Next Stop draw-tracker: enriched draws restricted to streams with status = active.';
