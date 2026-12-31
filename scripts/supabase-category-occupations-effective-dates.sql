-- Add effective date range columns to public.category_occupations for versioned occupation lists.
-- Run in Supabase SQL Editor BEFORE applying the updated draw_table_enriched_v and program_eligibility_v views.

ALTER TABLE public.category_occupations
  ADD COLUMN IF NOT EXISTS effective_from date NOT NULL DEFAULT DATE '2015-01-01',
  ADD COLUMN IF NOT EXISTS effective_to date NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'category_occupations_effective_dates_chk'
      AND conrelid = 'public.category_occupations'::regclass
  ) THEN
    ALTER TABLE public.category_occupations
      ADD CONSTRAINT category_occupations_effective_dates_chk
      CHECK (effective_to IS NULL OR effective_to >= effective_from);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_category_occupations_cat_effective
  ON public.category_occupations (category_id, effective_from, effective_to);

-- Backfill effective dates for existing rows (only rows still at the initial default).
UPDATE public.category_occupations
SET effective_from = DATE '2026-02-18',
    effective_to = NULL
WHERE category_id IN (
  'ee_transport',
  'ee_healthcare',
  'ee_trade',
  'ee_stem',
  'ee_senior_manager',
  'ee_military'
)
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;

UPDATE public.category_occupations
SET effective_from = DATE '2025-12-08',
    effective_to = NULL
WHERE category_id = 'ee_physician'
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;

UPDATE public.category_occupations
SET effective_from = DATE '2025-02-27',
    effective_to = NULL
WHERE category_id = 'ee_education'
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;

UPDATE public.category_occupations
SET effective_from = DATE '2023-05-31',
    effective_to = NULL
WHERE category_id = 'ee_french'
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;

-- Researchers: NOC 41200 remains active from 2026-02-18; NOC 41201 was removed in Version 2 (2026-11-17).
UPDATE public.category_occupations
SET effective_from = DATE '2026-02-18',
    effective_to = NULL
WHERE category_id = 'ee_researcher'
  AND noc_code = '41200'
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;

UPDATE public.category_occupations
SET effective_from = DATE '2026-02-18',
    effective_to = DATE '2026-11-16'
WHERE category_id = 'ee_researcher'
  AND noc_code = '41201'
  AND effective_from = DATE '2015-01-01'
  AND effective_to IS NULL;
