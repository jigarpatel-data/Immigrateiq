-- Example: flatten draws + related rows into one view for `getSupabaseDraws`.
-- 1) Replace table names / join keys with yours.
-- 2) Run in Supabase SQL Editor, then set env SUPABASE_DRAWS_TABLE=draw_tracker_flat (default).

-- Example normalized schema (adjust to match your project):
--   draws(id, draw_date, province_id, category_id, score, total_invitations, url, notes, ...)
--   provinces(id, name)
--   categories(id, name)
--   draw_nocs(draw_id, noc_code, occupation_label)  -- many rows per draw

create or replace view public.draw_tracker_flat as
select
  d.id::text as id,
  d.draw_date::text as draw_date,
  p.name as province,
  c.name as category,
  d.score::text as score,
  d.total_invitations::text as total_draw_invitations,
  coalesce(noc_agg.txt, '') as noc_other,
  d.url::text as url,
  coalesce(d.details_html, '') as details,
  coalesce(d.notes, '') as notes
from public.draws d
left join public.provinces p on p.id = d.province_id
left join public.categories c on c.id = d.category_id
left join lateral (
  select string_agg(n.occupation_label, ', ' order by n.occupation_label) as txt
  from public.draw_nocs n
  where n.draw_id = d.id
) noc_agg on true;

-- RLS: if the app uses SUPABASE_ANON_KEY, allow anonymous SELECT on this view:
-- alter view public.draw_tracker_flat set (security_invoker = true);
-- (Then enable RLS on underlying tables or grant select on the view to anon.)

comment on view public.draw_tracker_flat is 'Immigrateiq draw-tracker-2: one row per draw, columns match src/lib/supabase-draws.ts DbDrawRow.';
