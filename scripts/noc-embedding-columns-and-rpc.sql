-- Run this in Supabase → SQL Editor (once) before `generate-noc-embeddings.ts`
--
-- Fixes: "column noc_data.embedding_title does not exist"
-- OpenAI `text-embedding-3-small` default output size is 1536 dimensions.

create extension if not exists vector with schema extensions;

-- Vector columns (pgvector). Adjust dimension if you use a non-default embedding size.
alter table public.noc_data
  add column if not exists embedding_title extensions.vector(1536),
  add column if not exists embedding_desc extensions.vector(1536);

-- Optional: speed up similarity search after you have enough rows (tune lists for your row count)
-- create index if not exists noc_data_embedding_title_ivfflat_idx
--   on public.noc_data using ivfflat (embedding_title extensions.vector_cosine_ops) with (lists = 100);
-- create index if not exists noc_data_embedding_desc_ivfflat_idx
--   on public.noc_data using ivfflat (embedding_desc extensions.vector_cosine_ops) with (lists = 100);

-- Title embedding match (used by `searchNocByTitleEmbedding` → RPC `match_noc_title`)
create or replace function public.match_noc_title(
  query_embedding extensions.vector(1536),
  match_threshold float default 0,
  match_count int default 8
)
returns table (
  noc_code text,
  job_title text,
  job_description text,
  example_titles text,
  employment_requirements text,
  class_definition text,
  broad_category text,
  major_group text,
  teer text,
  similarity double precision
)
language sql
stable
parallel safe
security invoker
set search_path = public, extensions
as $$
  select
    n.noc_code,
    n.job_title,
    n.job_description,
    n.example_titles,
    n.employment_requirements,
    n.class_definition,
    n.broad_category,
    n.major_group,
    n.teer::text,
    (1 - (n.embedding_title operator(extensions.<=>) query_embedding))::double precision as similarity
  from public.noc_data n
  where n.embedding_title is not null
    and (
      match_threshold <= 0
      or (1 - (n.embedding_title operator(extensions.<=>) query_embedding)) >= match_threshold
    )
  order by n.embedding_title operator(extensions.<=>) query_embedding
  limit greatest(1, least(match_count, 100));
$$;

-- Description embedding match (used by `searchNocByDescEmbedding` → RPC `match_noc_desc`)
create or replace function public.match_noc_desc(
  query_embedding extensions.vector(1536),
  match_threshold float default 0,
  match_count int default 8
)
returns table (
  noc_code text,
  job_title text,
  job_description text,
  example_titles text,
  employment_requirements text,
  class_definition text,
  broad_category text,
  major_group text,
  teer text,
  similarity double precision
)
language sql
stable
parallel safe
security invoker
set search_path = public, extensions
as $$
  select
    n.noc_code,
    n.job_title,
    n.job_description,
    n.example_titles,
    n.employment_requirements,
    n.class_definition,
    n.broad_category,
    n.major_group,
    n.teer::text,
    (1 - (n.embedding_desc operator(extensions.<=>) query_embedding))::double precision as similarity
  from public.noc_data n
  where n.embedding_desc is not null
    and (
      match_threshold <= 0
      or (1 - (n.embedding_desc operator(extensions.<=>) query_embedding)) >= match_threshold
    )
  order by n.embedding_desc operator(extensions.<=>) query_embedding
  limit greatest(1, least(match_count, 100));
$$;

revoke execute on function public.match_noc_title(extensions.vector(1536), float, int) from public, anon, authenticated;
revoke execute on function public.match_noc_desc(extensions.vector(1536), float, int) from public, anon, authenticated;
grant execute on function public.match_noc_title(extensions.vector(1536), float, int) to service_role;
grant execute on function public.match_noc_desc(extensions.vector(1536), float, int) to service_role;
