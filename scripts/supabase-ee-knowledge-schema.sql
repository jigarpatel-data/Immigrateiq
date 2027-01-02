-- =============================================================================
-- ImmigrateIQ — Express Entry AI Assistant Knowledge Layer (Phase 1)
-- =============================================================================
-- Hybrid structured + unstructured knowledge base in Supabase Postgres 17:
--   1. public.program_pathway_rules      (CEC, FSWP, FSTP structured rules)
--   2. public.stream_requirements        (per-stream/category structured rules)
--   3. public.immigration_knowledge_docs (versioned Markdown + tsvector + pgvector)
--   4. public.match_immigration_knowledge (hybrid semantic + keyword search RPC)
--
-- Security model:
--   - All Supabase access runs server-side with SUPABASE_SERVICE_ROLE_KEY.
--   - Default-deny RLS (enabled, zero policies) + revoked PUBLIC/anon/authenticated
--     grants; service_role gets full access to tables and EXECUTE on the RPC.
--
-- Non-breaking: Does NOT alter Programs, stream, category_occupations,
-- draw_table, noc_data, or any existing views.
-- =============================================================================

create extension if not exists vector;

-- -----------------------------------------------------------------------------
-- 1. Base program pathway rules (e.g., CEC, FSWP, FSTP for program_1)
-- -----------------------------------------------------------------------------
create table if not exists public.program_pathway_rules (
  id bigint generated always as identity primary key,
  program_id text not null,
  pathway_code text not null,
  pathway_name text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  min_work_months integer not null check (min_work_months >= 0),
  min_work_hours integer not null check (min_work_hours >= 0),
  work_lookback_years integer not null check (work_lookback_years > 0),
  continuous_required boolean not null default false,
  canadian_work_required boolean not null default false,
  eligible_teers text[] not null,
  language_rules jsonb not null,
  education_rule text not null,
  job_offer_rule text not null,
  proof_of_funds_rule text not null,
  selection_factor_rule text,
  exclusions text[] not null default '{}',
  extra_rules jsonb not null default '{}'::jsonb,
  summary_md text not null,
  source_url text not null,
  effective_from date not null,
  effective_to date,
  last_verified_at date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint program_pathway_rules_effective_dates_chk
    check (effective_to is null or effective_to >= effective_from),
  constraint program_pathway_rules_program_pathway_from_uq
    unique (program_id, pathway_code, effective_from)
);

create index if not exists idx_program_pathway_rules_active
  on public.program_pathway_rules (program_id, pathway_code)
  where effective_to is null;

comment on table public.program_pathway_rules is
  'Versioned structured eligibility rules for base Express Entry pathways (CEC, FSWP, FSTP).';

-- -----------------------------------------------------------------------------
-- 2. Stream / category-based selection requirements (keyed to stream.stream_id)
-- -----------------------------------------------------------------------------
create table if not exists public.stream_requirements (
  id bigint generated always as identity primary key,
  stream_id text not null,
  program_id text not null default 'program_1',
  stream_name text not null,
  selection_type text not null check (selection_type in ('program_specific', 'category_based', 'pnp_aligned', 'general')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  requires_base_ee_program boolean not null default true,
  eligible_base_pathways text[] not null default array['cec', 'fswp', 'fstp']::text[],
  min_work_months integer check (min_work_months is null or min_work_months >= 0),
  work_lookback_years integer check (work_lookback_years is null or work_lookback_years > 0),
  canadian_work_only boolean not null default false,
  continuous_required boolean not null default false,
  single_occupation_required boolean not null default false,
  uses_category_occupations_table boolean not null default true,
  language_override jsonb,
  extra_conditions jsonb not null default '{}'::jsonb,
  summary_md text not null,
  source_url text not null,
  effective_from date not null,
  effective_to date,
  last_verified_at date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stream_requirements_effective_dates_chk
    check (effective_to is null or effective_to >= effective_from),
  constraint stream_requirements_stream_from_uq
    unique (stream_id, effective_from)
);

create index if not exists idx_stream_requirements_active
  on public.stream_requirements (program_id, stream_id)
  where effective_to is null;

comment on table public.stream_requirements is
  'Versioned structured eligibility rules per Express Entry draw stream/category.';

-- -----------------------------------------------------------------------------
-- 3. Unstructured curated knowledge docs (Markdown + tsvector + pgvector)
-- -----------------------------------------------------------------------------
create table if not exists public.immigration_knowledge_docs (
  id bigint generated always as identity primary key,
  slug text not null,
  program_id text not null default 'program_1',
  stream_id text,
  topic text not null check (topic in (
    'overview',
    'eligibility',
    'category_based',
    'crs',
    'draws',
    'proof_of_funds',
    'language',
    'education_eca',
    'work_experience',
    'job_offer',
    'ita_process',
    'policy_change',
    'faq'
  )),
  title text not null,
  content_md text not null,
  source_url text not null,
  effective_from date not null default date '2026-01-01',
  effective_to date,
  last_verified_at date not null,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(content_md, '')), 'B')
  ) stored,
  embedding public.vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint immigration_knowledge_docs_effective_dates_chk
    check (effective_to is null or effective_to >= effective_from),
  constraint immigration_knowledge_docs_slug_from_uq
    unique (slug, effective_from)
);

create index if not exists idx_imm_knowledge_docs_active
  on public.immigration_knowledge_docs (program_id, topic)
  where effective_to is null;

create index if not exists idx_imm_knowledge_docs_search_vector
  on public.immigration_knowledge_docs using gin (search_vector);

create index if not exists idx_imm_knowledge_docs_embedding_hnsw
  on public.immigration_knowledge_docs using hnsw (embedding public.vector_cosine_ops);

comment on table public.immigration_knowledge_docs is
  'Curated, versioned Express Entry policy guides with full-text tsvector and 1536-dim Gemini embeddings.';

-- -----------------------------------------------------------------------------
-- 4. Hybrid semantic + keyword search RPC (supports keyword-only fallback)
-- -----------------------------------------------------------------------------
create or replace function public.match_immigration_knowledge(
  query_embedding public.vector(1536) default null,
  query_text text default '',
  filter_program_id text default 'program_1',
  filter_topic text default null,
  match_threshold double precision default 0.25,
  match_count int default 6
)
returns table (
  id bigint,
  slug text,
  program_id text,
  stream_id text,
  topic text,
  title text,
  content_md text,
  source_url text,
  effective_from date,
  last_verified_at date,
  semantic_similarity double precision,
  keyword_rank double precision,
  combined_score double precision
)
language sql
stable
parallel safe
security invoker
set search_path = public
as $$
  with q as (
    select
      case
        when nullif(btrim(query_text), '') is not null
          then websearch_to_tsquery('english', btrim(query_text))
        else null::tsquery
      end as tsq
  ),
  scored as (
    select
      d.id,
      d.slug,
      d.program_id,
      d.stream_id,
      d.topic,
      d.title,
      d.content_md,
      d.source_url,
      d.effective_from,
      d.last_verified_at,
      case
        when query_embedding is not null and d.embedding is not null
          then (1 - (d.embedding operator(public.<=>) query_embedding))::double precision
        else 0.0::double precision
      end as semantic_similarity,
      case
        when q.tsq is not null and d.search_vector @@ q.tsq
          then ts_rank_cd(d.search_vector, q.tsq)::double precision
        else 0.0::double precision
      end as keyword_rank,
      (q.tsq is not null) as has_query_text,
      (query_embedding is not null and d.embedding is not null) as has_semantic
    from public.immigration_knowledge_docs d
    cross join q
    where d.effective_to is null
      and (filter_program_id is null or d.program_id = filter_program_id)
      and (filter_topic is null or d.topic = filter_topic)
  )
  select
    s.id,
    s.slug,
    s.program_id,
    s.stream_id,
    s.topic,
    s.title,
    s.content_md,
    s.source_url,
    s.effective_from,
    s.last_verified_at,
    s.semantic_similarity,
    s.keyword_rank,
    case
      when s.has_semantic and s.has_query_text
        then (0.75 * s.semantic_similarity + 0.25 * least(1.0::double precision, s.keyword_rank))::double precision
      when s.has_semantic
        then s.semantic_similarity
      else s.keyword_rank
    end as combined_score
  from scored s
  where (s.has_semantic and s.semantic_similarity >= match_threshold)
     or s.keyword_rank > 0
  order by combined_score desc
  limit greatest(1, least(match_count, 25));
$$;

-- -----------------------------------------------------------------------------
-- 5. RLS & privilege lockdown (server-only service_role)
-- -----------------------------------------------------------------------------
alter table public.program_pathway_rules enable row level security;
alter table public.stream_requirements enable row level security;
alter table public.immigration_knowledge_docs enable row level security;

revoke all on table public.program_pathway_rules from public, anon, authenticated;
revoke all on table public.stream_requirements from public, anon, authenticated;
revoke all on table public.immigration_knowledge_docs from public, anon, authenticated;

grant all on table public.program_pathway_rules to service_role;
grant all on table public.stream_requirements to service_role;
grant all on table public.immigration_knowledge_docs to service_role;

grant usage, select on sequence public.program_pathway_rules_id_seq to service_role;
grant usage, select on sequence public.stream_requirements_id_seq to service_role;
grant usage, select on sequence public.immigration_knowledge_docs_id_seq to service_role;

revoke execute on function public.match_immigration_knowledge(
  public.vector(1536), text, text, text, double precision, int
) from public, anon, authenticated;

grant execute on function public.match_immigration_knowledge(
  public.vector(1536), text, text, text, double precision, int
) to service_role;
