-- Historical Express Entry category-based selection NOC lists (2023-2024 V1 and 2025 V2).
-- Sources:
--   2023-2024 V1 (2023-05-31 to 2025-02-26):
--     https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/report-parliament-cbs-2023-24.html (Annex A.1)
--   2025 V2 (2025-02-27 to 2026-02-17):
--     https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/report-parliament-cbs-2024-25.html (Annex B)

-- 1. Fix existing typo in ee_trade: "Concrete finishers" is NOC 73100 (was 72100, duplicating Machinists).
UPDATE public.category_occupations
SET noc_code = '73100'
WHERE id = 5
  AND category_id = 'ee_trade'
  AND noc_code = '72100'
  AND occupation = 'Concrete finishers';

-- 2. Extend existing 2026 rows back to 2025-02-27 where 2025 V2 and 2026 V3 NOC lists match.
UPDATE public.category_occupations
SET effective_from = DATE '2025-02-27'
WHERE category_id IN ('ee_healthcare', 'ee_stem')
  AND effective_from = DATE '2026-02-18'
  AND effective_to IS NULL;

UPDATE public.category_occupations
SET effective_from = DATE '2025-02-27'
WHERE category_id = 'ee_trade'
  AND noc_code <> '63201'
  AND effective_from = DATE '2026-02-18'
  AND effective_to IS NULL;

-- 3. Idempotent insert of 80 historical rows (24 STEM V1, 35 Healthcare V1, 10 Trade V1, 10 Transport V1, 1 Trade V2 Cooks).
INSERT INTO public.category_occupations (
  category_id,
  category_name,
  noc_code,
  occupation,
  teer_category,
  effective_from,
  effective_to
)
SELECT
  v.category_id,
  v.category_name,
  v.noc_code,
  v.occupation,
  v.teer_category,
  v.effective_from,
  v.effective_to
FROM (
  VALUES
    -- STEM V1 (2023-05-31 to 2025-02-26) — 24 occupations
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '20010', 'Engineering managers', '0', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '20011', 'Architecture and science managers', '0', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '20012', 'Computer and information systems managers', '0', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21200', 'Architects', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21201', 'Landscape Architects', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21202', 'Urban and land use planners', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21203', 'Land surveyors', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21210', 'Mathematicians, statisticians and actuaries', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21211', 'Data scientists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21220', 'Cybersecurity specialists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21221', 'Business systems specialists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21222', 'Information systems specialists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21223', 'Database analysts and data administrators', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21230', 'Computer systems developers and programmers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21231', 'Software engineers and designers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21232', 'Software developers and programmers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21233', 'Web designers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21234', 'Web developers and programmers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21300', 'Civil Engineers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21310', 'Electrical and electronics engineers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21311', 'Computer engineers (except software engineers and designers)', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21321', 'Industrial and manufacturing engineers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '21322', 'Metallurgical and materials engineers', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_stem', 'Science, technology, engineering and math (STEM)', '41400', 'Natural and applied science policy researchers, consultants and program officers', '1', DATE '2023-05-31', DATE '2025-02-26'),

    -- Healthcare V1 (2023-05-31 to 2025-02-26) — 35 occupations
    ('ee_healthcare', 'Healthcare and social services occupations', '31100', 'Specialists in clinical and laboratory medicine', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31101', 'Specialists in surgery', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31102', 'General practitioners and family physicians', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31103', 'Veterinarians', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31110', 'Dentists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31111', 'Optometrists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31112', 'Audiologists and speech language pathologists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31121', 'Dieticians and nutritionists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31200', 'Psychologists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31201', 'Chiropractors', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31202', 'Physiotherapists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31203', 'Occupational therapists', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31204', 'Kinesiologists and other professional occupations in therapy and assessment', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31209', 'Other professional occupations in health diagnosing and treating', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31300', 'Nursing coordinators and supervisors', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31301', 'Registered nurses and registered psychiatric nurses', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31302', 'Nurse practitioners', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '31303', 'Physician assistants, midwives and allied health professionals', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32101', 'Licensed practical nurses', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32102', 'Paramedical occupations', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32103', 'Respiratory therapists, clinical perfusionists and cardiopulmonary technologists', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32109', 'Other technical occupations in therapy and assessment', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32120', 'Medical laboratory technologists', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32121', 'Medical radiation technologists', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32122', 'Medical sonographers', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32200', 'Traditional Chinese medicine practitioners and acupuncturists', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32201', 'Massage therapists', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '32209', 'Other practitioners of natural healing', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '33101', 'Medical laboratory assistants and related technical occupations', '3', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '33102', 'Nurse aides, orderlies and patient service associates', '3', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '33103', 'Pharmacy technical assistants and pharmacy assistants', '3', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '33109', 'Other assisting occupations in support of health services', '3', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '41301', 'Therapists in counselling and related specialized therapies', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '41320', 'Education counsellors', '1', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_healthcare', 'Healthcare and social services occupations', '42203', 'Instructors of persons with disabilities', '2', DATE '2023-05-31', DATE '2025-02-26'),

    -- Trade V1 (2023-05-31 to 2025-02-26) — 10 occupations
    ('ee_trade', 'Trade', '72014', 'Contractors and supervisors, other construction trades, installers, repairers and servicers', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72106', 'Welders and related machine operators', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72200', 'Electricians (except industrial and power system)', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72300', 'Plumbers', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72310', 'Carpenters', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72400', 'Construction millwrights and industrial mechanics', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72402', 'Heating, refrigeration and air conditioning mechanics', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72405', 'Machine fitters', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '72406', 'Elevator constructors and mechanics', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_trade', 'Trade', '73200', 'Residential and commercial installers and servicers', '3', DATE '2023-05-31', DATE '2025-02-26'),

    -- Transport V1 (2023-05-31 to 2025-02-26) — 10 occupations
    ('ee_transport', 'Transport', '70020', 'Managers in transportation', '0', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72403', 'Railway carmen/women', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72404', 'Aircraft mechanics and aircraft inspectors', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72600', 'Air pilots, flight engineers and flying instructors', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72601', 'Air traffic controllers and related occupations', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72602', 'Deck officers, water transport', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72603', 'Engineer officers, water transport', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '72604', 'Railway traffic controllers and marine traffic regulators', '2', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '73300', 'Transport Truck Drivers', '3', DATE '2023-05-31', DATE '2025-02-26'),
    ('ee_transport', 'Transport', '93200', 'Aircraft assemblers and aircraft assembly inspectors', '3', DATE '2023-05-31', DATE '2025-02-26'),

    -- Trade V2 only (2025-02-27 to 2026-02-17) — 1 occupation (replaced by 63201 in 2026 V3)
    ('ee_trade', 'Trade', '63200', 'Cooks', '3', DATE '2025-02-27', DATE '2026-02-17')
) AS v(category_id, category_name, noc_code, occupation, teer_category, effective_from, effective_to)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.category_occupations ex
  WHERE ex.category_id = v.category_id
    AND ex.noc_code = v.noc_code
    AND ex.effective_from = v.effective_from
);
