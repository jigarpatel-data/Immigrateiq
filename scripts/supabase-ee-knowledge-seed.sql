-- =============================================================================
-- ImmigrateIQ — Express Entry Knowledge Layer Seed Data (Verified 2026-12-31)
-- =============================================================================
-- Idempotent upsert script for:
--   1. public.program_pathway_rules      (3 base Express Entry pathways)
--   2. public.stream_requirements        (12 active Express Entry draw streams)
--   3. public.immigration_knowledge_docs (22 curated policy & FAQ guides)
--
-- Notes:
--   - Re-running updates content in place.
--   - If title or content_md changes on an existing knowledge doc, its embedding
--     is reset to NULL so `npm run sync:ee-knowledge` re-embeds only changed docs.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Base Express Entry Program Pathways (3 rows)
-- -----------------------------------------------------------------------------
insert into public.program_pathway_rules (
  program_id,
  pathway_code,
  pathway_name,
  status,
  min_work_months,
  min_work_hours,
  work_lookback_years,
  continuous_required,
  canadian_work_required,
  eligible_teers,
  language_rules,
  education_rule,
  job_offer_rule,
  proof_of_funds_rule,
  selection_factor_rule,
  exclusions,
  extra_rules,
  summary_md,
  source_url,
  effective_from,
  effective_to,
  last_verified_at
)
values
(
  'program_1',
  'cec',
  'Canadian Experience Class (CEC)',
  'active',
  12,
  1560,
  3,
  false,
  true,
  array['0', '1', '2', '3']::text[],
  jsonb_build_object(
    'teer_0_1_min_clb', 7,
    'teer_2_3_min_clb', 5,
    'abilities', array['reading', 'writing', 'speaking', 'listening'],
    'test_validity_years', 2,
    'accepted_tests', array['IELTS General Training', 'CELPIP General', 'PTE Core', 'TEF Canada', 'TCF Canada']
  ),
  'No minimum education requirement to qualify for CEC. Foreign credentials only earn CRS points if supported by an Educational Credential Assessment (ECA); Canadian credentials earn CRS points without an ECA.',
  'No job offer required.',
  'Exempt from proof of funds requirements. In the eAPR portal, upload a brief letter noting CEC eligibility.',
  null,
  array[
    'Self-employment work experience does not count.',
    'Work experience gained while a full-time student (including co-op work terms) does not count.',
    'Unauthorized work or work done without valid temporary resident status does not count.',
    'Must plan to live outside the province of Quebec.'
  ]::text[],
  jsonb_build_object(
    'max_hours_counted_per_week', 30,
    'part_time_equivalent_allowed', true,
    'multiple_nocs_allowed', true
  ),
  $md$The **Canadian Experience Class (CEC)** is for skilled workers with Canadian work experience gained while authorized to work under temporary resident status.

- **Work experience:** At least **12 months (1,560 hours)** of paid skilled work in **TEER 0, 1, 2, or 3** in Canada within the **past 3 years**. Can be full-time, equivalent part-time, non-continuous, and across multiple eligible NOCs (max 30 hours/week counted).
- **Language:** **CLB/NCLC 7** in all 4 abilities for TEER 0 or 1 occupations; **CLB/NCLC 5** in all 4 abilities for TEER 2 or 3 occupations.
- **Education:** No minimum required (needed only for CRS points).
- **Job offer:** Not required.
- **Proof of funds:** **Exempt.**
- **Exclusions:** Self-employment, work gained while studying full-time, unauthorized work, and intent to settle in Quebec.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/canadian-experience-class.html',
  date '2015-01-01',
  null,
  date '2026-12-31'
),
(
  'program_1',
  'fswp',
  'Federal Skilled Worker Program (FSWP)',
  'active',
  12,
  1560,
  10,
  true,
  false,
  array['0', '1', '2', '3']::text[],
  jsonb_build_object(
    'all_teers_min_clb', 7,
    'abilities', array['reading', 'writing', 'speaking', 'listening'],
    'test_validity_years', 2,
    'second_language_bonus_min_clb', 5,
    'accepted_tests', array['IELTS General Training', 'CELPIP General', 'PTE Core', 'TEF Canada', 'TCF Canada']
  ),
  'At least Canadian secondary (high school) credential, or a completed foreign credential with a valid Educational Credential Assessment (ECA) report (valid for 5 years).',
  'No job offer required. If using a valid full-time job offer for FSWP arranged employment points, LMIA is no longer required as of November 3, 2026 (any TEER 0-3 genuine job offer may satisfy program eligibility, though only high-wage NOCs earn CRS points).',
  'Required unless authorized to work in Canada AND holding a valid job offer. Amounts follow IRCC family-size LICO table.',
  'Must score at least 67 out of 100 points on the six FSWP selection factors: Language (max 28), Education (max 25), Work Experience (max 15), Age (max 12), Arranged Employment (max 10), Adaptability (max 10).',
  array[
    'Work experience must be continuous in a single primary NOC (TEER 0, 1, 2, or 3) to meet the 1-year minimum.',
    'Unpaid work and volunteer work do not count.',
    'Must plan to live outside the province of Quebec.'
  ]::text[],
  jsonb_build_object(
    'max_hours_counted_per_week', 30,
    'part_time_equivalent_allowed', true,
    'single_primary_noc_required', true,
    'selection_grid_pass_mark', 67,
    'selection_grid_max', 100,
    'student_work_note', 'Paid work while studying may count toward FSWP minimum if continuous, paid, and TEER 0-3 (separate from CRS Canadian work rules).'
  ),
  $md$The **Federal Skilled Worker Program (FSWP)** is for skilled workers with foreign and/or Canadian work experience who meet the 67-point selection grid.

- **Work experience:** At least **12 months (1,560 hours) of continuous, paid** skilled work in a **single primary NOC (TEER 0, 1, 2, or 3)** within the **past 10 years**. Full-time or continuous equivalent part-time.
- **Language:** Minimum **CLB/NCLC 7** in all 4 abilities on an approved test.
- **Education:** At least high school (ECA required for foreign credentials, valid 5 years).
- **Selection grid:** Must score at least **67/100 points** across Language (28), Education (25), Experience (15), Age (12), Arranged Employment (10), and Adaptability (10).
- **Proof of funds:** Required unless authorized to work in Canada and holding a valid job offer.
- **Job offer:** Not required. As of November 3, 2026, an LMIA is no longer required for arranged employment.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-workers.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'program_1',
  'fstp',
  'Federal Skilled Trades Program (FSTP)',
  'active',
  24,
  3120,
  5,
  false,
  false,
  array['2', '3']::text[],
  jsonb_build_object(
    'speaking_min_clb', 5,
    'listening_min_clb', 5,
    'reading_min_clb', 4,
    'writing_min_clb', 4,
    'test_validity_years', 2,
    'accepted_tests', array['IELTS General Training', 'CELPIP General', 'PTE Core', 'TEF Canada', 'TCF Canada']
  ),
  'No mandatory minimum education requirement for FSTP eligibility. Education earns CRS points only (ECA needed for foreign credentials).',
  'Required alternative: Must have EITHER a valid full-time job offer in Canada for at least 1 year (from up to 2 employers; no LMIA required as of November 3, 2026) OR a Canadian provincial, territorial, or federal certificate of qualification in that skilled trade.',
  'Required unless authorized to work in Canada AND holding a valid job offer.',
  null,
  array[
    'Only eligible skilled trade NOC groups in TEER 2 or 3 qualify (not general TEER 0/1/2/3 occupations).',
    'Must meet the employment requirements for the skilled trade as described in NOC 2021 (except needing a certificate of qualification if qualifying via job offer).',
    'Must plan to live outside the province of Quebec.'
  ]::text[],
  jsonb_build_object(
    'max_hours_counted_per_week', 30,
    'part_time_equivalent_allowed', true,
    'eligible_noc_major_groups', array['72 (excluding sub-major group 726)', '73', '82', '83', '92', '93 (excluding sub-major group 932)', '6320 (cooks, butchers, bakers)', '62200 (chefs)'],
    'job_offer_or_certificate_required', true
  ),
  $md$The **Federal Skilled Trades Program (FSTP)** is for qualified workers in eligible skilled trades occupations (TEER 2 and 3).

- **Work experience:** At least **24 months (3,120 hours)** of full-time (or equivalent part-time) work in an eligible skilled trade within the **past 5 years** (does not need to be continuous).
- **Eligible groups:** Selected NOC 2021 TEER 2 and 3 trade groups (major groups 72 excl. 726, 73, 82, 83, 92, 93 excl. 932, plus 6320 cooks/bakers/butchers and 62200 chefs).
- **Language:** **CLB/NCLC 5** in speaking and listening; **CLB/NCLC 4** in reading and writing.
- **Job offer or certificate:** Must hold **either** a valid full-time job offer lasting at least 1 year from up to 2 employers (no LMIA required as of Nov 3, 2026) **or** a Canadian certificate of qualification.
- **Education:** No minimum required.
- **Proof of funds:** Required unless authorized to work in Canada and holding a valid job offer.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-trades.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
)
on conflict (program_id, pathway_code, effective_from) do update set
  pathway_name = excluded.pathway_name,
  status = excluded.status,
  min_work_months = excluded.min_work_months,
  min_work_hours = excluded.min_work_hours,
  work_lookback_years = excluded.work_lookback_years,
  continuous_required = excluded.continuous_required,
  canadian_work_required = excluded.canadian_work_required,
  eligible_teers = excluded.eligible_teers,
  language_rules = excluded.language_rules,
  education_rule = excluded.education_rule,
  job_offer_rule = excluded.job_offer_rule,
  proof_of_funds_rule = excluded.proof_of_funds_rule,
  selection_factor_rule = excluded.selection_factor_rule,
  exclusions = excluded.exclusions,
  extra_rules = excluded.extra_rules,
  summary_md = excluded.summary_md,
  source_url = excluded.source_url,
  effective_to = excluded.effective_to,
  last_verified_at = excluded.last_verified_at,
  updated_at = now();

-- -----------------------------------------------------------------------------
-- 2. Stream / Category-Based Selection Requirements (12 active EE streams)
-- -----------------------------------------------------------------------------
insert into public.stream_requirements (
  stream_id,
  program_id,
  stream_name,
  selection_type,
  status,
  requires_base_ee_program,
  eligible_base_pathways,
  min_work_months,
  work_lookback_years,
  canadian_work_only,
  continuous_required,
  single_occupation_required,
  uses_category_occupations_table,
  language_override,
  extra_conditions,
  summary_md,
  source_url,
  effective_from,
  effective_to,
  last_verified_at
)
values
(
  'ee_cec',
  'program_1',
  'Canadian Experience Class',
  'program_specific',
  'active',
  true,
  array['cec']::text[],
  12,
  3,
  true,
  false,
  false,
  true,
  jsonb_build_object('teer_0_1_min_clb', 7, 'teer_2_3_min_clb', 5),
  jsonb_build_object(
    'proof_of_funds_exempt', true,
    'excludes_self_employment', true,
    'excludes_full_time_student_work', true
  ),
  $md$Program-specific Express Entry draws inviting candidates eligible under the **Canadian Experience Class (CEC)** only.

- Requires at least **12 months (1,560 hours)** of skilled Canadian work experience (TEER 0–3) within the **past 3 years** (non-continuous allowed; multiple NOCs allowed).
- Minimum language: **CLB/NCLC 7** for TEER 0/1, **CLB/NCLC 5** for TEER 2/3.
- Proof of funds: **Exempt**. Self-employment and full-time student work do not count.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/canadian-experience-class.html',
  date '2015-01-01',
  null,
  date '2026-12-31'
),
(
  'ee_pnp',
  'program_1',
  'Provincial Nominee Program',
  'pnp_aligned',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  null,
  null,
  false,
  false,
  false,
  false,
  null,
  jsonb_build_object(
    'requires_provincial_nomination', true,
    'crs_bonus_points', 600,
    'note', 'Enhanced (Express Entry-aligned) nomination required from a participating province or territory.'
  ),
  $md$Program-specific Express Entry draws inviting candidates who hold an **Express Entry-aligned provincial or territorial nomination**.

- Must qualify for at least one base Express Entry program (CEC, FSWP, or FSTP).
- Must accept the nomination in your Express Entry profile, adding **600 CRS points**.
- No separate category occupation list — occupation and eligibility rules are set by the nominating province/territory.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/provincial-nominees/express-entry.html',
  date '2015-01-01',
  null,
  date '2026-12-31'
),
(
  'ee_french',
  'program_1',
  'French-Language proficiency',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  null,
  null,
  false,
  false,
  false,
  false,
  jsonb_build_object(
    'french_min_nclc', 7,
    'abilities', array['reading', 'writing', 'speaking', 'listening'],
    'accepted_tests', array['TEF Canada', 'TCF Canada'],
    'applies_to_any_teer_0_3_occupation', true
  ),
  jsonb_build_object(
    'outside_quebec_required', true,
    'no_specific_occupation_restriction', true
  ),
  $md$Category-based Express Entry draws for candidates with strong **French-language proficiency** who plan to settle **outside Quebec**.

- Must qualify for at least one base Express Entry program (CEC, FSWP, or FSTP).
- Must score at least **NCLC 7** in all four abilities (reading, writing, listening, speaking) on **TEF Canada** or **TCF Canada**.
- **No occupation restriction:** Any eligible TEER 0–3 occupation qualifies.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2023-05-31',
  null,
  date '2026-12-31'
),
(
  'ee_healthcare',
  'program_1',
  'Healthcare and social services occupations',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  false,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'canada_or_abroad', true,
    'may_differ_from_primary_noc', true,
    'part_time_equivalent_allowed', true
  ),
  $md$Category-based Express Entry draws targeting **Healthcare and social services occupations**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years** in a **single eligible occupation** from the active Healthcare list in `category_occupations`.
- Experience does not need to be continuous, may be gained **in Canada or abroad**, and does not have to be your primary NOC in the pool.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee_stem',
  'program_1',
  'Science, Technology, Engineering and Math (STEM)',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  false,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'canada_or_abroad', true,
    'may_differ_from_primary_noc', true,
    'part_time_equivalent_allowed', true
  ),
  $md$Category-based Express Entry draws targeting **STEM occupations** (Science, Technology, Engineering and Math).

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years** in a **single eligible occupation** from the active STEM list in `category_occupations`.
- Experience does not need to be continuous, may be gained **in Canada or abroad**, and does not have to be your primary NOC.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee_trade',
  'program_1',
  'Trade',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  false,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'canada_or_abroad', true,
    'may_differ_from_primary_noc', true,
    'part_time_equivalent_allowed', true
  ),
  $md$Category-based Express Entry draws targeting **Trade occupations**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years** in a **single eligible occupation** from the active Trade list in `category_occupations`.
- Experience does not need to be continuous, may be gained **in Canada or abroad**, and does not have to be your primary NOC. (Note: Distinct from the FSTP base program, which requires 24 months in 5 years.)$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee_transport',
  'program_1',
  'Transport',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  false,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'canada_or_abroad', true,
    'may_differ_from_primary_noc', true,
    'part_time_equivalent_allowed', true
  ),
  $md$Category-based Express Entry draws targeting **Transport occupations**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years** in a **single eligible occupation** from the active Transport list in `category_occupations`.
- Experience does not need to be continuous, may be gained **in Canada or abroad**, and does not have to be your primary NOC.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee_education',
  'program_1',
  'Education',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  false,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'canada_or_abroad', true,
    'may_differ_from_primary_noc', true,
    'part_time_equivalent_allowed', true
  ),
  $md$Category-based Express Entry draws targeting **Education occupations**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years** in a **single eligible occupation** from the active Education list in `category_occupations`.
- Experience does not need to be continuous, may be gained **in Canada or abroad**, and does not have to be your primary NOC.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2025-02-27',
  null,
  date '2026-12-31'
),
(
  'ee_physician',
  'program_1',
  'Physicians with Canadian work experience',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  true,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'eligible_nocs', array['31100', '31101', '31102'],
    'job_offer_required', false,
    'licensure_note', 'Must be licensed to practice medicine by the relevant provincial/territorial College of Physicians and Surgeons to practice in Canada; foreign medical degrees require an ECA.'
  ),
  $md$Category-based Express Entry draws targeting **Physicians with Canadian work experience**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience **in Canada** within the **past 3 years** (non-continuous allowed) in a single eligible physician NOC (`31100`, `31101`, or `31102`).
- **No permanent job offer required** for this Express Entry draw category.
- Separate from Express Entry draw selection, practicing medicine in Canada requires provincial/territorial medical licensure and an ECA for foreign credentials.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2025-12-08',
  null,
  date '2026-12-31'
),
(
  'ee_researcher',
  'program_1',
  'Researchers with Canadian work experience',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  true,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'eligible_nocs', array['41200'],
    'removed_nocs', jsonb_build_array(
      jsonb_build_object('noc_code', '41201', 'title', 'Post-secondary teaching and research assistants', 'removed_effective', '2026-11-17')
    ),
    'funding_rule', 'As of November 17, 2026, NOC 41200 work paid by stipends, grants, bursaries, or scholarships from a Canadian entity can count toward Canadian work experience and job offers.'
  ),
  $md$Category-based Express Entry draws targeting **Researchers with Canadian work experience**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience **in Canada** within the **past 3 years** (non-continuous allowed) in **NOC 41200** (University professors and lecturers).
- **Nov 17, 2026 update:** NOC 41200 work paid through stipends, grants, bursaries, or scholarships from a Canadian entity counts. **NOC 41201** (Post-secondary teaching and research assistants) is **no longer eligible** as of November 17, 2026.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-11-17',
  null,
  date '2026-12-31'
),
(
  'ee_senior_manager',
  'program_1',
  'Senior managers with Canadian work experience',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  12,
  3,
  true,
  false,
  true,
  true,
  null,
  jsonb_build_object(
    'eligible_nocs', array['00012', '00013', '00014', '00015'],
    'authorized_temporary_status_required', true
  ),
  $md$Category-based Express Entry draws targeting **Senior managers with Canadian work experience**.

- Must qualify for a base Express Entry program (CEC, FSWP, or FSTP).
- Requires at least **12 months** of full-time (or equivalent part-time) work experience **in Canada** (while authorized to work under temporary resident status) within the **past 3 years** (non-continuous allowed).
- Must be in a single eligible senior management NOC: `00012`, `00013`, `00014`, or `00015`.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee_military',
  'program_1',
  'Skilled military recruits',
  'category_based',
  'active',
  true,
  array['cec', 'fswp', 'fstp']::text[],
  120,
  10,
  false,
  true,
  false,
  true,
  null,
  jsonb_build_object(
    'eligible_nocs', array['40042', '42102', '43204'],
    'foreign_service_required', 'Foreign Skilled Military Applicant (FSMA) currently serving in a recognized foreign military with at least 10 years of continuous service.',
    'job_offer_required', true,
    'job_offer_employer', 'Canadian Forces Recruiting Group',
    'job_offer_min_years', 3,
    'min_education', 'At least a 2-year post-secondary credential (with ECA if completed outside Canada).'
  ),
  $md$Category-based Express Entry draws targeting **Skilled military recruits** (Foreign Skilled Military Applicants).

- Must qualify for a base Express Entry program (usually FSWP) and maintain an active pool profile.
- **Military service:** Currently serving in a recognized foreign military with at least **10 years of continuous service**.
- **Eligible CAF NOCs:** `40042` (Commissioned officers), `42102` (Specialized members), or `43204` (Operations members).
- **Job offer:** Valid continuous full-time job offer lasting **at least 3 years** from the **Canadian Forces Recruiting Group** in one of the eligible NOCs.
- **Education:** At least a **2-year post-secondary credential** (with an ECA if foreign).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
)
on conflict (stream_id, effective_from) do update set
  program_id = excluded.program_id,
  stream_name = excluded.stream_name,
  selection_type = excluded.selection_type,
  status = excluded.status,
  requires_base_ee_program = excluded.requires_base_ee_program,
  eligible_base_pathways = excluded.eligible_base_pathways,
  min_work_months = excluded.min_work_months,
  work_lookback_years = excluded.work_lookback_years,
  canadian_work_only = excluded.canadian_work_only,
  continuous_required = excluded.continuous_required,
  single_occupation_required = excluded.single_occupation_required,
  uses_category_occupations_table = excluded.uses_category_occupations_table,
  language_override = excluded.language_override,
  extra_conditions = excluded.extra_conditions,
  summary_md = excluded.summary_md,
  source_url = excluded.source_url,
  effective_to = excluded.effective_to,
  last_verified_at = excluded.last_verified_at,
  updated_at = now();

-- -----------------------------------------------------------------------------
-- 3. Curated Unstructured Knowledge Docs (22 Express Entry policy guides)
-- -----------------------------------------------------------------------------
insert into public.immigration_knowledge_docs (
  slug,
  program_id,
  stream_id,
  topic,
  title,
  content_md,
  source_url,
  effective_from,
  effective_to,
  last_verified_at
)
values
(
  'ee-overview-how-it-works',
  'program_1',
  null,
  'overview',
  'How Express Entry Works',
  $md$Express Entry is Canada's online application management system for three federal economic immigration programs:
1. **Canadian Experience Class (CEC)** — for skilled workers with Canadian experience.
2. **Federal Skilled Worker Program (FSWP)** — for skilled workers with foreign or Canadian experience who score at least 67/100 on the FSWP selection grid.
3. **Federal Skilled Trades Program (FSTP)** — for qualified workers in eligible TEER 2–3 skilled trades.

Provincial Nominee Programs (PNPs) also run **Express Entry-aligned ("enhanced") streams** that add 600 CRS points to an active Express Entry profile.

### Step-by-Step Flow
1. **Check eligibility** for CEC, FSWP, or FSTP (you must meet minimum requirements for at least one).
2. **Complete prerequisites** before creating a profile: approved language test (valid 2 years) and ECA for foreign education if needed (valid 5 years).
3. **Submit your profile** to enter the Express Entry pool and receive a **Comprehensive Ranking System (CRS)** score (max **1,270 points** as of Nov 3, 2026).
4. **Invitation to Apply (ITA):** IRCC conducts rounds of invitations (program-specific, PNP, or category-based) and invites top-ranking eligible candidates.
5. **Apply for PR within 60 days** by submitting a complete electronic Application for Permanent Residence (eAPR) with supporting documents, biometrics, medicals, and police certificates.

Express Entry is intended only for candidates planning to live **outside Quebec**.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-cec-eligibility-deep-dive',
  'program_1',
  'ee_cec',
  'eligibility',
  'Canadian Experience Class (CEC) Eligibility Guide',
  $md$The **Canadian Experience Class (CEC)** is the main pathway for temporary foreign workers and international graduates with Canadian skilled work experience.

### Minimum Criteria
- **Work experience:** At least **12 months (1,560 hours)** of paid skilled work in Canada within the **3 years** before you apply.
  - Eligible NOC 2021 categories: **TEER 0, 1, 2, or 3**.
  - Full-time (30 hrs/wk for 12 months) or equal part-time (e.g., 15 hrs/wk for 24 months). Hours above 30 hrs/wk do not accelerate the 12-month requirement.
  - Does **not** need to be continuous and can combine multiple eligible NOCs.
- **Authorization:** Work must be performed while legally authorized under temporary resident status in Canada.
- **Language:** Must meet **CLB/NCLC 7** in all 4 abilities for TEER 0 or 1 jobs, or **CLB/NCLC 5** in all 4 abilities for TEER 2 or 3 jobs.
- **Education:** No minimum education required to qualify (though education earns CRS points).
- **Job offer:** Not required.
- **Proof of funds:** **Exempt.** You do not need to show settlement funds under CEC.

### Work That Does NOT Count for CEC
- Self-employment.
- Work experience gained while enrolled as a **full-time student** (including co-op terms).
- Unpaid work or unauthorized work.

You must plan to live outside Quebec.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/canadian-experience-class.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-fswp-eligibility-and-67-grid',
  'program_1',
  null,
  'eligibility',
  'Federal Skilled Worker Program (FSWP) & 67-Point Selection Grid',
  $md$The **Federal Skilled Worker Program (FSWP)** requires meeting both minimum entry criteria **and** scoring at least **67 out of 100 points** on the six selection factors (separate from your CRS score).

### Minimum Entry Criteria
- **Work experience:** At least **1 year (1,560 hours) of continuous**, paid skilled work in a **single primary NOC (TEER 0, 1, 2, or 3)** within the **past 10 years**.
- **Language:** At least **CLB/NCLC 7** in all 4 abilities (reading, writing, listening, speaking).
- **Education:** At least Canadian high school, or a foreign credential with an ECA report.
- **Proof of funds:** Required unless authorized to work in Canada and holding a valid job offer.

### FSWP 67-Point Selection Grid (Max 100)
1. **Language skills (max 28 pts):** First official language max 24 pts (CLB 9+ = 6 pts per ability; CLB 8 = 5; CLB 7 = 4). Second official language max 4 pts (CLB 5+ in all 4 abilities).
2. **Education (max 25 pts):** Ranges from 5 pts (high school) up to 25 pts (PhD).
3. **Work experience (max 15 pts):** 1 year = 9 pts; 2–3 years = 11 pts; 4–5 years = 13 pts; 6+ years = 15 pts.
4. **Age (max 12 pts):** Ages 18–35 earn 12 pts; declines by 1 pt per year starting at 36; 0 pts at age 47+.
5. **Arranged employment (max 10 pts):** Valid full-time Canadian job offer (LMIA no longer required as of Nov 3, 2026).
6. **Adaptability (max 10 pts):** Past Canadian study (5 pts), Canadian work (10 pts), spouse language (5 pts), arranged employment (5 pts), or qualifying Canadian citizen/PR relative (5 pts).

You must score 67+ both when entering the pool and when submitting your eAPR.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-workers.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-fstp-eligibility-deep-dive',
  'program_1',
  null,
  'eligibility',
  'Federal Skilled Trades Program (FSTP) Eligibility Guide',
  $md$The **Federal Skilled Trades Program (FSTP)** is for qualified workers in eligible **TEER 2 or 3 skilled trades**.

### Minimum Criteria
- **Work experience:** At least **2 years (3,120 hours)** of full-time (or equivalent part-time) work in a skilled trade within the **past 5 years**. Does not need to be continuous.
- **Eligible NOC 2021 groups:** Major groups 72 (excluding 726), 73, 82, 83, 92, 93 (excluding 932), plus unit group 6320 (cooks, butchers, bakers) and 62200 (chefs).
- **Job offer OR Certificate of Qualification:** You must have **either**:
  - A valid full-time job offer in Canada for **at least 1 year** (can be from up to 2 employers; no LMIA required as of Nov 3, 2026), **or**
  - A **certificate of qualification** issued by a Canadian provincial, territorial, or federal authority.
- **Language:** **CLB/NCLC 5** in speaking and listening; **CLB/NCLC 4** in reading and writing.
- **Education:** No mandatory minimum education.
- **Proof of funds:** Required unless authorized to work in Canada and holding a valid job offer.

You must demonstrate that you performed the main duties and meet the job requirements of the trade in the NOC, and intend to live outside Quebec.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-trades.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-category-based-selection-overview',
  'program_1',
  null,
  'category_based',
  'Express Entry Category-Based Selection Overview (2026)',
  $md$Category-based selection allows IRCC to invite Express Entry pool candidates with specific language skills or work experience aligned to Canada's economic priorities.

### How It Works
- You **do not apply separately** for a category. If your active Express Entry profile meets a category's criteria on the draw date, you are automatically considered.
- You must **first qualify for at least one base program** (CEC, FSWP, or FSTP).
- For occupational categories, qualifying experience does **not** need to be in your profile's primary NOC — it can be in a secondary eligible NOC listed in `category_occupations`.

### Standard Rules for Core Occupational Categories
For **Healthcare & social services, STEM, Trade, Transport, and Education**:
- At least **12 months** of full-time (or equivalent part-time) work experience within the **past 3 years**.
- Experience **does not need to be continuous**, but must be in a **single eligible occupation** for that category.
- May be gained **in Canada or abroad**.
*(Note: Earlier 2023 rules required only 6 months, which was updated to 12 months.)*

### Specialized Categories With Extra Rules
- **French-language proficiency:** NCLC 7+ in all 4 abilities (any TEER 0–3 occupation).
- **Physicians, Researchers, Senior Managers:** Require 12 months of **Canadian** work experience in the past 3 years in category NOCs.
- **Skilled Military Recruits:** Requires 10+ years continuous foreign military service, 3+ year CAF job offer, and 2-year post-secondary education.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee-french-category-rules',
  'program_1',
  'ee_french',
  'category_based',
  'French-Language Proficiency Category Rules',
  $md$The **French-language proficiency** category supports Francophone immigration outside Quebec and frequently sees lower CRS cutoffs than general or CEC draws.

### Eligibility Requirements
- Must be eligible for at least one base Express Entry program (CEC, FSWP, or FSTP).
- Must achieve at least **NCLC 7** in **all four abilities** (reading, writing, listening, speaking) on an approved French test (**TEF Canada** or **TCF Canada**).
- Must intend to live **outside Quebec**.
- **No specific occupation requirement:** Any eligible TEER 0–3 job qualifies.

### CRS Bonus Stacking
Strong French also boosts your **CRS Additional Points (Part D)**:
- **NCLC 7+ in all 4 French abilities** + English **CLB 4 or lower (or no English test):** **+25 CRS points**.
- **NCLC 7+ in all 4 French abilities** + English **CLB 5+ in all 4 abilities:** **+50 CRS points**.

French test results must be less than 2 years old both when creating your profile and when submitting your permanent residence application.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2023-05-31',
  null,
  date '2026-12-31'
),
(
  'ee-physicians-category-rules',
  'program_1',
  'ee_physician',
  'category_based',
  'Physicians with Canadian Work Experience Category',
  $md$The **Physicians with Canadian work experience** category targets practicing medical doctors already contributing to Canada's healthcare system.

### Eligibility Requirements
- Eligible for at least one base Express Entry program (CEC, FSWP, or FSTP).
- At least **12 months** of full-time (or equivalent part-time) work experience **in Canada** within the **past 3 years** (non-continuous allowed) in a single eligible NOC:
  - **NOC 31100:** Specialists in clinical and laboratory medicine
  - **NOC 31101:** Specialists in surgery
  - **NOC 31102:** General practitioners and family physicians
- **Job offer:** A permanent job offer is **not required** for Express Entry physician category draws.
- **Licensing & ECA:** Separate from draw selection, practicing medicine in Canada requires licensing through the relevant provincial/territorial College of Physicians and Surgeons, and foreign medical credentials require an ECA.

*Note:* All three physician NOCs (`31100`, `31101`, `31102`) are also on the IRCC **high-wage occupation list** (2x national median wage tier) for CRS Labour Market Integration points.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2025-12-08',
  null,
  date '2026-12-31'
),
(
  'ee-researchers-category-rules',
  'program_1',
  'ee_researcher',
  'category_based',
  'Researchers with Canadian Work Experience Category (Nov 2026 Update)',
  $md$The **Researchers with Canadian work experience** category targets academic and research talent with Canadian experience.

### Current Eligibility (Updated November 17, 2026)
- Eligible for at least one base Express Entry program (CEC, FSWP, or FSTP).
- At least **12 months** of full-time (or equivalent part-time) work experience **in Canada** within the **past 3 years** (non-continuous allowed).
- **Eligible occupation:** **NOC 41200** — University professors and lecturers.
- **Funding / stipends update:** Work in NOC 41200 paid by **stipends, grants, bursaries, or scholarships from a Canadian entity** can count toward Canadian work experience and job offers.

### Important Exclusion (Effective November 17, 2026)
- **NOC 41201** — *Post-secondary teaching and research assistants* was **removed** from the Researchers category on **November 17, 2026**. It is only eligible for historical draws dated on or before November 16, 2026.

*Note:* NOC 41200 is also in the 2x high-wage tier for CRS Labour Market Integration points.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-11-17',
  null,
  date '2026-12-31'
),
(
  'ee-senior-managers-category-rules',
  'program_1',
  'ee_senior_manager',
  'category_based',
  'Senior Managers with Canadian Work Experience Category',
  $md$The **Senior managers with Canadian work experience** category targets executive-level leaders who have verifiable Canadian management experience.

### Eligibility Requirements
- Eligible for at least one base Express Entry program (CEC, FSWP, or FSTP).
- At least **12 months** of full-time (or equivalent part-time) work experience **in Canada** within the **past 3 years** (non-continuous allowed), gained while authorized to work under temporary resident status.
- Must be in a single eligible senior management NOC:
  - **NOC 00012:** Senior managers — financial, communications and other business services
  - **NOC 00013:** Senior managers — health, education, social and community services and membership organizations
  - **NOC 00014:** Senior managers — trade, broadcasting and other services
  - **NOC 00015:** Senior managers — construction, transportation, production and utilities

Candidates must prove their duties match the NOC executive lead statement and main duties (not mid-level supervisory roles).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee-military-recruits-category-rules',
  'program_1',
  'ee_military',
  'category_based',
  'Skilled Military Recruits Category Rules',
  $md$The **Skilled military recruits** category targets Foreign Skilled Military Applicants (FSMAs) recruited by the Canadian Armed Forces (CAF).

### Eligibility Requirements
- Maintain an active Express Entry profile and qualify for a base Express Entry program (commonly FSWP).
- **Current foreign military service:** Must be a foreign national currently serving in a recognized foreign military with **at least 10 years of continuous service**.
- **Eligible CAF NOC codes:**
  - **NOC 40042:** Commissioned officers of the Canadian Armed Forces
  - **NOC 42102:** Specialized members of the Canadian Armed Forces
  - **NOC 43204:** Operations members of the Canadian Armed Forces
- **Job offer:** Must hold a valid continuous, full-time job offer lasting **at least 3 years** issued specifically by the **Canadian Forces Recruiting Group** in one of the eligible NOCs.
- **Education:** Must hold at least a **2-year post-secondary credential** (with an ECA if completed outside Canada).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations/category-based-selection.html',
  date '2026-02-18',
  null,
  date '2026-12-31'
),
(
  'ee-pnp-via-express-entry',
  'program_1',
  'ee_pnp',
  'eligibility',
  'Provincial Nominee Program (PNP) via Express Entry',
  $md$Provinces and territories (except Quebec and Nunavut) operate **enhanced PNP streams** linked to Express Entry.

### How Enhanced PNP Works
1. Create an active Express Entry profile (must qualify for CEC, FSWP, or FSTP).
2. Either receive a **Notification of Interest (NOI)** from a province in the pool or apply directly to an Express Entry-aligned provincial stream.
3. If approved, the province issues a nomination inside your Express Entry account.
4. Once you **accept** the nomination, you receive **+600 CRS points** under Additional Points (Part D), effectively guaranteeing an ITA in the next PNP or general Express Entry round.

### Important Reminders
- Each province sets its own eligibility rules (job offer, education, work experience, in-demand NOC, or connection to the province).
- You must genuinely intend to reside in the nominating province.
- Base (non-Express Entry) PNP streams exist outside Express Entry and do not award +600 CRS points.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/provincial-nominees/express-entry.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-crs-overview-and-max-points',
  'program_1',
  null,
  'crs',
  'Comprehensive Ranking System (CRS) Overview (Nov 2026 — Max 1,270)',
  $md$The **Comprehensive Ranking System (CRS)** ranks eligible profiles in the Express Entry pool. As of **November 3, 2026**, the maximum total score is **1,270 points** across four parts:

### A. Core / Human Capital (max 530 with spouse / 570 without)
- **Age:** Peaks at ages 20–29 (100 with spouse / 110 without); declines after 29; 0 at 17 or younger and 45+.
- **Education:** Up to PhD (140 with spouse / 150 without).
- **First official language:** Max per ability 32 (with spouse) / 34 (without); section max 128 / 136.
- **Second official language:** Combined max 22 (with spouse) / 24 (without).
- **Labour Market Integration (NEW Nov 3, 2026):** Max **140 with spouse / 150 without** (awards the **higher** of Canadian skilled work + high-wage extra OR qualifying high-wage job offer — never both).

### B. Spouse or Common-Law Partner Factors (max 40)
Applies only if your spouse/partner is accompanying you and is not a Canadian citizen/PR:
- Education (max 10), first official language (max 20), Canadian work experience (max 10).

### C. Skill Transferability (max 100)
Combinations of education, foreign work, and trade certificate with language and/or Canadian work (capped at 100 total).

### D. Additional Points (max 600)
- Sibling in Canada (citizen/PR, 18+): **15**
- French NCLC 7+ (+ English CLB ≤4 / ≥5): **25 / 50**
- Canadian post-secondary credential: **15** (1–2 yrs) / **30** (3+ yrs)
- Provincial nomination (PNP): **600**$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-nov-2026-labour-market-integration-high-wage',
  'program_1',
  null,
  'policy_change',
  'November 2026 CRS Reform: Labour Market Integration & High-Wage Tiers',
  $md$Effective **November 3, 2026**, IRCC introduced the **Labour Market Integration** factor inside Core / Human Capital (Part A), raising the CRS ceiling to **1,270 points**.

### How Labour Market Integration Is Scored (Max 140 with spouse / 150 without)
You receive the **HIGHER** of Option 1 or Option 2 — **never both combined**:

**Option 1 — Canadian Skilled Work Experience**
- Base points for 1–5+ years of Canadian skilled work (up to **70 with spouse / 80 without**), **PLUS**
- Extra high-wage bonus if you have **at least 12 months (1,560 hours)** in a high-wage occupation:
  - **1.3x to <1.5x** national median wage: **+20 points**
  - **1.5x to <2.0x** national median wage: **+40 points**
  - **2.0x or more** national median wage: **+70 points**

**Option 2 — Qualifying Job Offer in a High-Wage Occupation** (no LMIA required)
- **1.3x to <1.5x** national median wage: **50 points**
- **1.5x to <2.0x** national median wage: **70 points**
- **2.0x or more** national median wage: **100 points**
- Job offer NOT on IRCC's high-wage NOC list: **0 CRS points**

### Key Counting Rules
- The high-wage tier comes from the **occupation's NOC on IRCC's official high-wage list**, **not** your personal salary.
- The 12 months (1,560 hours) of high-wage Canadian work can be **non-continuous, part-time equivalent, and combined across multiple high-wage jobs** (counted up to 30 hrs/week).
- Skill transferability (Part C) still uses Canadian work **length only** — high-wage points do not affect Part C.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-nov-2026-job-offer-lmia-removal',
  'program_1',
  null,
  'job_offer',
  'November 2026 Job Offer Rules & Removal of LMIA Requirement',
  $md$As of **November 3, 2026**, IRCC **removed the LMIA and LMIA-exemption requirements** for Express Entry job offers.

### What Changed
- You **no longer need an LMIA** (or LMIA exemption) for a qualifying job offer to earn CRS high-wage job offer points **or** to meet job-offer eligibility rules under **FSWP** or **FSTP**.
- Having an LMIA gives **no extra CRS points**.
- The offer can be for an existing position or a new position/employer.
- An immigration officer still reviews the job offer for **genuineness** and confirms you are qualified to do the job.

### High-Wage vs. Non-High-Wage Job Offers
- **On IRCC's high-wage NOC list:** Worth **50 / 70 / 100 CRS points** under Labour Market Integration (only counted if higher than your Canadian work experience points).
- **NOT on IRCC's high-wage NOC list:** Worth **0 CRS points**, but any qualifying TEER 0–3 job offer meeting program rules can still satisfy **FSWP/FSTP** eligibility requirements.

### Temporary IRCC Portal Workaround
While IRCC updates its online Express Entry portal, candidates with a qualifying job offer (without an LMIA) should answer that an LMIA was issued and enter:
- **LMIA number:** `00000`
- **Issue date:** `2026-01-01`
- **Expiry date:** `2029-01-01`$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/offer-employment.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-crs-skill-transferability-and-additional-points',
  'program_1',
  null,
  'crs',
  'CRS Skill Transferability (Part C) & Additional Points (Part D)',
  $md$### Part C: Skill Transferability (Maximum 100 Points Total)
Even if individual subsections add up to more, Part C is **capped at 100 points**:
- **Education combinations (max 50):**
  - Post-secondary credential + strong first official language (CLB 7+ or CLB 9+ in all 4 abilities).
  - Post-secondary credential + 1 or 2+ years of Canadian skilled work experience.
- **Foreign work combinations (max 50):**
  - 1–2 or 3+ years of foreign skilled work + strong language (CLB 7+ or CLB 9+ all 4).
  - 1–2 or 3+ years of foreign skilled work + 1 or 2+ years of Canadian skilled work.
- **Certificate of qualification (trade) (max 50):**
  - Provincial/territorial trade certificate + CLB 5+ or CLB 7+ in all 4 abilities.

*(Reminder: Reaching **CLB 9 in all four abilities** is one of the biggest CRS jumps because it boosts both Core Language and Skill Transferability at the same time.)*

### Part D: Additional Points (Maximum 600 Points Total)
- **Provincial or territorial nomination (PNP):** 600 points.
- **French skills:**
  - NCLC 7+ in all 4 French abilities + English CLB 4 or lower (or no English): **25 points**.
  - NCLC 7+ in all 4 French abilities + English CLB 5+ in all 4: **50 points**.
- **Canadian post-secondary education:**
  - 1–2 year credential: **15 points**.
  - 3+ year credential (bachelor's, master's, PhD, etc.): **30 points**.
- **Sibling in Canada** (citizen or PR, 18+): **15 points**. (Applies to biological/adopted sibling sharing a parent, including spouse's sibling.)

*(Job offer points moved out of Part D into Core Labour Market Integration on Nov 3, 2026.)*$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html',
  date '2026-11-03',
  null,
  date '2026-12-31'
),
(
  'ee-proof-of-funds-2026',
  'program_1',
  null,
  'proof_of_funds',
  'Express Entry Proof of Funds (2026 Amounts & Exemptions)',
  $md$Settlement funds prove you can support yourself and your family when settling in Canada.

### 2026 Minimum Required Funds (CAD)
| Family Size | Funds Required (CAD) |
| --- | --- |
| 1 | $15,263 |
| 2 | $19,001 |
| 3 | $23,360 |
| 4 | $28,362 |
| 5 | $32,168 |
| 6 | $36,280 |
| 7 | $40,392 |
| Each additional member | +$4,112 |

### How to Count Family Size
You **must include**:
- Yourself
- Your spouse or common-law partner
- Your dependent children
- Your spouse/partner's dependent children

Count them **even if** they are Canadian citizens/PRs or are **not** accompanying you to Canada.

### Who Is Exempt from Proof of Funds?
You do **not** need to show proof of funds if **either**:
1. You are invited and applying under the **Canadian Experience Class (CEC)**, **OR**
2. You are authorized to work in Canada **and** have a valid job offer (even under FSWP or FSTP).

*Tip:* The eAPR portal still asks for a document upload. If exempt, upload a short signed letter stating why you are exempt (CEC invitation or authorized to work + valid job offer).

Funds must be readily available, unencumbered (not borrowed), and documented with official bank letters showing 6-month average balances.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/proof-funds.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-language-tests-clb-nclc',
  'program_1',
  null,
  'language',
  'Approved Language Tests & CLB/NCLC Minimums',
  $md$All Express Entry candidates must take an IRCC-approved language test and convert each of the four abilities (Reading, Writing, Listening, Speaking) to **CLB** (English) or **NCLC** (French).

### Approved Tests
- **English:** **CELPIP-General**, **IELTS General Training** (NOT Academic), **PTE Core** (NOT PTE Academic).
- **French:** **TEF Canada**, **TCF Canada**.

### Validity Rule
- Language test results must be **less than 2 years old** both when you create/maintain your Express Entry profile **and** on the day you submit your PR application (eAPR).

### Key Minimum Thresholds
- **CEC (TEER 0/1):** CLB/NCLC **7** in all 4 abilities.
- **CEC (TEER 2/3):** CLB/NCLC **5** in all 4 abilities.
- **FSWP:** CLB/NCLC **7** in all 4 abilities.
- **FSTP:** CLB/NCLC **5** in speaking & listening; CLB/NCLC **4** in reading & writing.
- **French Category Draw & French CRS Bonus:** NCLC **7+** in all 4 French abilities.
- **CRS Major Jump:** **CLB 9** in all 4 abilities unlocks top Skill Transferability bonuses.

Always check the official conversion table per module (CLB 9 IELTS = L:8.0, R:7.0, W:7.0, S:7.0).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-education-and-eca-rules',
  'program_1',
  null,
  'education_eca',
  'Education Requirements & Educational Credential Assessment (ECA)',
  $md$### When You Need an ECA
- **Foreign credentials:** An **Educational Credential Assessment (ECA)** is required to meet FSWP minimum education and to earn CRS points for any education completed outside Canada.
- **Canadian credentials:** You do **not** need an ECA for Canadian diplomas or degrees.
- **Validity:** An ECA report is valid for **5 years** from the date it is issued (must still be valid when you apply).

### IRCC-Designated ECA Organizations
Common designated bodies include **WES**, **IQAS**, **CES**, **ICAS**, and **ICES** (plus **MCC** for physicians and **PEBC** for pharmacists).

### Common CRS Education Nuance: "Two or More Credentials"
- You qualify for **"Two or more certificates, diplomas, or degrees (one must be for a program of 3 or more years)"** if you hold at least two completed post-secondary credentials (e.g., a 3-year bachelor's + a 1-year Canadian diploma or ECA-assessed post-graduate certificate) **and** at least one program was **3+ years long**.
- This scores higher than a single bachelor's degree in both Core Education and Skill Transferability.

### Canadian Education Additional Points (Part D)
Separate from your highest education level, an eligible completed Canadian credential awards:
- **+15 points** for a 1–2 year program
- **+30 points** for a 3+ year program (must have studied in Canada physically, full-time for at least 8 months, not ESL/FSL).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/education-assessment.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-work-experience-counting-rules',
  'program_1',
  null,
  'work_experience',
  'How Express Entry Counts Work Experience Hours & NOCs',
  $md$### Standard Hour Conversion
- **Full-time:** 30 hours/week for 12 months = **1,560 hours (1 year)**.
- **Hours cap:** Working more than 30 hours/week (e.g., 45 hrs/wk) **still counts as a maximum of 30 hours/week** — you cannot complete 1 year in fewer than 12 calendar months.
- **Part-time equivalent:** Less than 30 hrs/wk counts proportionally (e.g., 15 hrs/wk for 24 months = 1,560 hours).
- **2 years (FSTP):** 3,120 hours across at least 24 months.

### Continuous vs. Non-Continuous
- **FSWP minimum (1 year in 10 years):** **Must be continuous** (no gaps) in a **single primary NOC**.
- **CEC minimum (1 year in 3 years):** **Does NOT need to be continuous** and may combine multiple TEER 0–3 NOCs.
- **Category-based draws (e.g., Healthcare, STEM, Trade, Transport, Education, Physicians, Researchers, Senior Managers):** 12 months within the past 3 years in a **single eligible category NOC**; does **not** need to be continuous and does **not** have to be your primary NOC in the pool.

### Self-Employment & Student Work
- **CEC & Canadian CRS points:** Self-employment and work gained while a full-time student do **NOT** count.
- **Duties over job title:** IRCC matches your **lead statement and main duties** to NOC 2021 — not your job title alone. Reference letters must clearly list duties, hours/week, salary, dates, and employer contact info.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/proof-work-experience.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-draws-and-tie-breaking-rule',
  'program_1',
  null,
  'draws',
  'Express Entry Rounds of Invitations & Tie-Breaking Rule',
  $md$IRCC conducts Express Entry **rounds of invitations (draws)** throughout the year to invite top-ranking candidates in the pool.

### Types of Draws
1. **Program-specific draws:** Invite only candidates eligible for one program — most commonly **Canadian Experience Class (CEC)** or **Provincial Nominee Program (PNP)**.
2. **Category-based draws:** Invite candidates who meet a targeted category's criteria (e.g., French, Healthcare, STEM, Trade, Transport, Education, Physicians, Researchers, Senior Managers, Skilled Military Recruits).
3. **General ("All-program") draws:** Historical/occasional draws open to all FSWP, CEC, FSTP, and PNP candidates.

### How the Tie-Breaking Rule Works
If multiple candidates have the **exact minimum CRS cutoff score**, IRCC ranks them by the **date and time they submitted their Express Entry profile** (in UTC):
- Only profiles submitted **before** the published tie-breaking timestamp receive an ITA.
- Candidates who scored **strictly above** the minimum CRS cutoff receive an ITA regardless of their submission date (as long as they met all round criteria).
- Editing/updating a profile keeps your original submission timestamp; withdrawing and recreating a new profile resets it.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-post-ita-application-process',
  'program_1',
  null,
  'ita_process',
  'After Receiving an Invitation to Apply (ITA): 60-Day eAPR Guide',
  $md$Once you receive an **Invitation to Apply (ITA)** for permanent residence, you have **60 calendar days** to either:
1. Submit a complete **electronic Application for Permanent Residence (eAPR)** with fees and all required supporting documents, **OR**
2. **Decline** the invitation (your profile returns to the pool without penalty, provided it is still valid and eligible).

### Key Documents Typically Required
- Valid passport(s) and digital photos
- Official language test results (still valid on submission date)
- ECA report (if claiming foreign education)
- Employment reference letters (duties, hours/week, pay, dates) + supporting proof (pay stubs, T4/NOAs, tax docs)
- Proof of funds (bank letters with 6-month history) OR exemption letter
- Police certificates for every country where you lived 6+ months in a row since age 18
- Immigration Medical Exam (upfront or as instructed) and biometrics (after fee payment/BIL)
- Education transcripts/degrees and civil status documents (marriage/birth certificates)

### Critical Rule: Maintaining Eligibility
If your profile details change after ITA (e.g., job ends, language test expires, birthday lowers age points unless covered by IRCC's age-exemption policy), your **recalculated CRS must not drop below the draw cutoff** and you must still meet all program and category eligibility requirements — otherwise IRCC may refuse the application.$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/apply-permanent-residence.html',
  date '2026-01-01',
  null,
  date '2026-12-31'
),
(
  'ee-common-mistakes-and-misconceptions',
  'program_1',
  null,
  'faq',
  'Common Express Entry Mistakes & Misconceptions',
  $md$Frequent pitfalls that cause refused applications or lost ITAs:

1. **Matching NOC by job title instead of duties:** IRCC officers verify your **reference letter duties** against the NOC 2021 lead statement and main duties — job title alone is not enough.
2. **Counting overtime hours above 30 hrs/week:** Working 60 hours/week for 6 months does **not** equal 1 year of work experience. Max 30 hours/week counts.
3. **Confusing CEC with FSWP student/self-employment rules:** Self-employment and full-time student work do **not** count for CEC or Canadian CRS work points.
4. **Assuming category experience must be your primary NOC:** It can be a secondary NOC in your profile, as long as you have 12 months in that single eligible NOC within the past 3 years.
5. **Relying on outdated 6-month category rules or removed NOCs:** Most core categories require **12 months** (not 6 months). **NOC 41201** was removed from the Researchers category on **Nov 17, 2026**.
6. **Using IELTS Academic or PTE Academic:** Express Entry only accepts **IELTS General Training**, **CELPIP-General**, **PTE Core**, **TEF Canada**, and **TCF Canada**.
7. **Forgetting non-accompanying family members in Proof of Funds:** You must count your spouse and dependent children even if they are PRs/citizens or not moving with you.
8. **Assuming your salary determines high-wage CRS points:** Under the Nov 3, 2026 rules, high-wage tiers are determined strictly by your **NOC code on IRCC's official high-wage list**, not your personal wage.
9. **Assuming an LMIA is still required:** As of Nov 3, 2026, an LMIA is no longer required for Express Entry job offers (though officers still verify genuineness).$md$,
  'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry.html',
  date '2026-11-17',
  null,
  date '2026-12-31'
)
on conflict (slug, effective_from) do update set
  program_id = excluded.program_id,
  stream_id = excluded.stream_id,
  topic = excluded.topic,
  title = excluded.title,
  content_md = excluded.content_md,
  source_url = excluded.source_url,
  effective_to = excluded.effective_to,
  last_verified_at = excluded.last_verified_at,
  embedding = case
    when public.immigration_knowledge_docs.content_md is distinct from excluded.content_md
      or public.immigration_knowledge_docs.title is distinct from excluded.title
    then null
    else public.immigration_knowledge_docs.embedding
  end,
  updated_at = now();
