-- Draw Tracker: enriched view joining draw_table, active streams, category_occupations, and Programs.
-- Run in Supabase SQL Editor. Matches SUPABASE_DRAWS_TABLE (default: draw_table_enriched_v).

-- Drop first because draw_id changes from bigint (ircc_draw_n) to text (draw_table.draw_id)
-- so non-IRCC provincial draws (e.g. OINP) have a stable, non-null draw_id.
DROP VIEW IF EXISTS public.draw_table_enriched_v;

-- Deduplicate Programs by program_id before joining and remove redundant outer SELECT DISTINCT
-- (eliminates 3x row fan-out and external disk merge sort while preserving exact row set).
CREATE VIEW public.draw_table_enriched_v
WITH (security_invoker = true) AS
SELECT
  d.draw_id::text AS draw_id,
  d.ircc_draw_n,
  d.draw_date,
  d.stream_id,
  d.score_cutoff AS score,
  d.invitations AS total_draw_invitations,
  d.tie_breaking_time,
  d.rank_needed,
  d.other_details AS details,
  d."Link" AS link,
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
LEFT JOIN (
  SELECT DISTINCT ON (program_id)
    program_id,
    program_name
  FROM public."Programs"
  ORDER BY program_id, id
) p
  ON s.program_id::text = p.program_id::text
WHERE s.status = 'active';

-- Server-only access via service_role; deny anon/authenticated/PUBLIC.
REVOKE ALL ON public.draw_table_enriched_v FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.draw_table_enriched_v TO service_role;

COMMENT ON VIEW public.draw_table_enriched_v IS
  'Next Stop draw-tracker: enriched draws restricted to streams with status = active (Programs deduplicated by program_id).';

CREATE INDEX IF NOT EXISTS idx_draw_table_stream_date_draw_n
  ON public.draw_table (stream_id, draw_date DESC, ircc_draw_n DESC);

CREATE INDEX IF NOT EXISTS idx_draw_table_stream_date_draw_id
  ON public.draw_table (stream_id, draw_date DESC, draw_id DESC);
