/**
 * BC PNP Entrepreneur Immigration – Base Stream Registration Scoring Calculator
 * Source: British Columbia Provincial Nominee Program Entrepreneur Immigration – Base Program Guide
 * (Effective May 27, 2024 — Part 5: pages 59–83, with requirements from Parts 1–2)
 */

export const BC_EI_BASE_MAX_SCORE = 200;
export const BC_EI_BASE_MAX_SELF_DECLARED = 120;
export const BC_EI_BASE_MAX_BUSINESS_CONCEPT = 80;
export const BC_EI_BASE_MIN_TOTAL = 115;
export const BC_EI_BASE_MIN_BUSINESS_CONCEPT = 40;

export const BC_EI_BASE_SECTION_MAX = {
  // 5.1 Self-declared (120)
  experience: 20,
  ownership: 4,
  experienceAndOwnership: 24,
  currentAssets: 4,
  personalNetWorth: 8,
  netWorth: 12,
  totalPersonalInvestment: 20,
  jobs: 12,
  developmentRegion: 12,
  adaptability: 40,
  language: 6,
  education: 10,
  age: 8,
  exploratoryVisits: 8,
  canadianExperience: 8,

  // 5.2 Business concept (80)
  commercialViability: 30,
  businessModel: 10,
  marketProduct: 4,
  eligibleInvestment: 4,
  investmentAssessment: 6,
  ownershipPercentage: 4,
  riskFactors: 2,
  transferabilityOfSkills: 15,
  economicBenefits: 35,
  keySectorBenefits: 23,
  jobsAssessment: 6,
  highSkilledJobs: 6,
} as const;

export const BC_EI_BASE_SECTION_MIN = {
  experience: 8,
  netWorth: 5,
  totalPersonalInvestment: 8,
  jobs: 4,
  eligibleInvestment: 1,
  jobsAssessment: 1,
  businessConcept: 40,
  total: 115,
} as const;

// ─── 5.1 (A) Experience & Business Ownership (max 24; min 8 for Experience) ──

export type BcEiOwnerManagerExp =
  | "less_than_12"
  | "12_to_24"
  | "25_to_36"
  | "37_to_48"
  | "49_to_59"
  | "60_plus";

export const BC_EI_OWNER_MANAGER_EXP_OPTIONS: {
  value: BcEiOwnerManagerExp;
  label: string;
  points: number;
}[] = [
  { value: "less_than_12", label: "Less than 12 months", points: 0 },
  { value: "12_to_24", label: "12 to 24 months", points: 4 },
  { value: "25_to_36", label: "25 to 36 months", points: 6 },
  { value: "37_to_48", label: "37 to 48 months", points: 12 },
  { value: "49_to_59", label: "49 to 59 months", points: 15 },
  { value: "60_plus", label: "60 months or more", points: 20 },
];

const OWNER_MANAGER_EXP_POINTS: Record<BcEiOwnerManagerExp, number> = {
  less_than_12: 0,
  "12_to_24": 4,
  "25_to_36": 6,
  "37_to_48": 12,
  "49_to_59": 15,
  "60_plus": 20,
};

export type BcEiSeniorManagerExp =
  | "less_than_24"
  | "25_to_48"
  | "49_to_59"
  | "60_plus";

export const BC_EI_SENIOR_MANAGER_EXP_OPTIONS: {
  value: BcEiSeniorManagerExp;
  label: string;
  points: number;
}[] = [
  { value: "less_than_24", label: "Less than 24 months", points: 0 },
  { value: "25_to_48", label: "25 to 48 months", points: 4 },
  { value: "49_to_59", label: "49 to 59 months", points: 8 },
  { value: "60_plus", label: "60 months or more", points: 12 },
];

const SENIOR_MANAGER_EXP_POINTS: Record<BcEiSeniorManagerExp, number> = {
  less_than_24: 0,
  "25_to_48": 4,
  "49_to_59": 8,
  "60_plus": 12,
};

// ─── 5.1 (B) Net Worth (max 12; min 5) ───────────────────────────────────────

export type BcEiCurrentAssets =
  | "under_50k"
  | "50k_to_199k"
  | "200k_to_399k"
  | "400k_plus";

export const BC_EI_CURRENT_ASSETS_OPTIONS: {
  value: BcEiCurrentAssets;
  label: string;
  points: number;
}[] = [
  { value: "under_50k", label: "Less than $50,000", points: 0 },
  { value: "50k_to_199k", label: "$50,000 to $199,999", points: 2 },
  { value: "200k_to_399k", label: "$200,000 to $399,999", points: 3 },
  { value: "400k_plus", label: "$400,000 or more", points: 4 },
];

const CURRENT_ASSETS_POINTS: Record<BcEiCurrentAssets, number> = {
  under_50k: 0,
  "50k_to_199k": 2,
  "200k_to_399k": 3,
  "400k_plus": 4,
};

export type BcEiPersonalNetWorth =
  | "under_600k"
  | "600k_to_799k"
  | "800k_to_1999k"
  | "2000k_to_4999k"
  | "5000k_plus";

export const BC_EI_PERSONAL_NET_WORTH_OPTIONS: {
  value: BcEiPersonalNetWorth;
  label: string;
  points: number;
}[] = [
  { value: "under_600k", label: "Less than $600,000", points: 0 },
  { value: "600k_to_799k", label: "$600,000 to $799,999", points: 5 },
  { value: "800k_to_1999k", label: "$800,000 to $1,999,999", points: 6 },
  { value: "2000k_to_4999k", label: "$2,000,000 to $4,999,999", points: 7 },
  { value: "5000k_plus", label: "$5,000,000 or more", points: 8 },
];

const PERSONAL_NET_WORTH_POINTS: Record<BcEiPersonalNetWorth, number> = {
  under_600k: 0,
  "600k_to_799k": 5,
  "800k_to_1999k": 6,
  "2000k_to_4999k": 7,
  "5000k_plus": 8,
};

// ─── 5.1 (C) Total Personal Investment (max 20; min 8) ───────────────────────

export type BcEiTotalPersonalInvestment =
  | "under_200k"
  | "200k_to_399k"
  | "400k_to_599k"
  | "600k_to_999k"
  | "1000k_to_1999k"
  | "2000k_to_3999k"
  | "4000k_to_7999k"
  | "8000k_plus";

export const BC_EI_TOTAL_INVESTMENT_OPTIONS: {
  value: BcEiTotalPersonalInvestment;
  label: string;
  points: number;
}[] = [
  { value: "under_200k", label: "Less than $200,000", points: 0 },
  { value: "200k_to_399k", label: "$200,000 to $399,999", points: 8 },
  { value: "400k_to_599k", label: "$400,000 to $599,999", points: 10 },
  { value: "600k_to_999k", label: "$600,000 to $999,999", points: 11 },
  { value: "1000k_to_1999k", label: "$1,000,000 to $1,999,999", points: 12 },
  { value: "2000k_to_3999k", label: "$2,000,000 to $3,999,999", points: 14 },
  { value: "4000k_to_7999k", label: "$4,000,000 to $7,999,999", points: 16 },
  { value: "8000k_plus", label: "$8,000,000 or more", points: 20 },
];

const TOTAL_INVESTMENT_POINTS: Record<BcEiTotalPersonalInvestment, number> = {
  under_200k: 0,
  "200k_to_399k": 8,
  "400k_to_599k": 10,
  "600k_to_999k": 11,
  "1000k_to_1999k": 12,
  "2000k_to_3999k": 14,
  "4000k_to_7999k": 16,
  "8000k_plus": 20,
};

// ─── 5.1 (D) Jobs Created / Maintained (max 12; min 4) ───────────────────────

export type BcEiFteJobs =
  | "less_than_1"
  | "1_to_under_2"
  | "2_to_under_3"
  | "3_to_under_4"
  | "4_to_under_5"
  | "5_to_under_6"
  | "6_to_under_7"
  | "7_to_under_10"
  | "10_to_under_20"
  | "20_plus";

export const BC_EI_FTE_JOBS_OPTIONS: {
  value: BcEiFteJobs;
  label: string;
  points: number;
}[] = [
  { value: "less_than_1", label: "Less than 1 job", points: 0 },
  { value: "1_to_under_2", label: "At least 1 job but less than 2", points: 4 },
  { value: "2_to_under_3", label: "At least 2 jobs but less than 3", points: 5 },
  { value: "3_to_under_4", label: "At least 3 jobs but less than 4", points: 6 },
  { value: "4_to_under_5", label: "At least 4 jobs but less than 5", points: 7 },
  { value: "5_to_under_6", label: "At least 5 jobs but less than 6", points: 8 },
  { value: "6_to_under_7", label: "At least 6 jobs but less than 7", points: 9 },
  { value: "7_to_under_10", label: "At least 7 jobs but less than 10", points: 10 },
  { value: "10_to_under_20", label: "At least 10 jobs but less than 20", points: 11 },
  { value: "20_plus", label: "At least 20 jobs", points: 12 },
];

const FTE_JOBS_POINTS: Record<BcEiFteJobs, number> = {
  less_than_1: 0,
  "1_to_under_2": 4,
  "2_to_under_3": 5,
  "3_to_under_4": 6,
  "4_to_under_5": 7,
  "5_to_under_6": 8,
  "6_to_under_7": 9,
  "7_to_under_10": 10,
  "10_to_under_20": 11,
  "20_plus": 12,
};

// ─── 5.1 (E) B.C. Development Region (max 12; no min) ────────────────────────

export type BcEiDevelopmentRegion =
  | "mainland_southwest"
  | "vancouver_island_thompson_okanagan"
  | "cariboo"
  | "northeast_kootenay_nechako_north_coast";

export const BC_EI_DEVELOPMENT_REGION_OPTIONS: {
  value: BcEiDevelopmentRegion;
  label: string;
  subtitle: string;
  points: number;
}[] = [
  {
    value: "mainland_southwest",
    label: "Mainland / Southwest",
    subtitle: "Greater Vancouver, Chilliwack, Squamish, Whistler, Sechelt, Powell River",
    points: 0,
  },
  {
    value: "vancouver_island_thompson_okanagan",
    label: "Vancouver Island & Coast, Thompson / Okanagan",
    subtitle:
      "Greater Victoria, Nanaimo, Courtenay, Campbell River, Kelowna, Kamloops, Vernon, Penticton",
    points: 6,
  },
  {
    value: "cariboo",
    label: "Cariboo",
    subtitle: "Prince George, Williams Lake, Quesnel",
    points: 10,
  },
  {
    value: "northeast_kootenay_nechako_north_coast",
    label: "Northeast, Kootenay, Nechako, North Coast",
    subtitle:
      "Fort St. John, Dawson Creek, Cranbrook, Nelson, Trail, Terrace, Kitimat, Prince Rupert",
    points: 12,
  },
];

const DEVELOPMENT_REGION_POINTS: Record<BcEiDevelopmentRegion, number> = {
  mainland_southwest: 0,
  vancouver_island_thompson_okanagan: 6,
  cariboo: 10,
  northeast_kootenay_nechako_north_coast: 12,
};

// ─── 5.1 (F) Adaptability Factors (max 40; no min) ───────────────────────────

export type BcEiLanguageProficiency = "none_or_clb3" | "clb4" | "clb5_plus";

export const BC_EI_LANGUAGE_OPTIONS: {
  value: BcEiLanguageProficiency;
  label: string;
  shortLabel: string;
  points: number;
}[] = [
  {
    value: "none_or_clb3",
    label: "None or minimal, similar to CLB 3 and below",
    shortLabel: "CLB 3 or below / None",
    points: 0,
  },
  {
    value: "clb4",
    label: "Basic understanding, similar to CLB 4",
    shortLabel: "CLB 4 (Basic)",
    points: 4,
  },
  {
    value: "clb5_plus",
    label: "Intermediate and advanced, similar to CLB 5 and above",
    shortLabel: "CLB 5+ (Int./Adv.)",
    points: 6,
  },
];

const LANGUAGE_POINTS: Record<BcEiLanguageProficiency, number> = {
  none_or_clb3: 0,
  clb4: 4,
  clb5_plus: 6,
};

export type BcEiEducationLevel =
  | "secondary_or_less"
  | "associate"
  | "diploma_non_trades"
  | "diploma_trades"
  | "bachelors"
  | "post_grad_diploma_cert"
  | "masters"
  | "doctorate";

export const BC_EI_EDUCATION_OPTIONS: {
  value: BcEiEducationLevel;
  label: string;
  points: number;
}[] = [
  { value: "secondary_or_less", label: "Secondary school or less", points: 0 },
  { value: "associate", label: "Associate degree", points: 4 },
  { value: "diploma_non_trades", label: "Diploma / certificate (non-trades)", points: 4 },
  { value: "diploma_trades", label: "Diploma / certificate (trades)", points: 4 },
  { value: "bachelors", label: "Bachelor's degree", points: 7 },
  {
    value: "post_grad_diploma_cert",
    label: "Post-graduate diploma / certificate",
    points: 7,
  },
  { value: "masters", label: "Master's degree", points: 10 },
  { value: "doctorate", label: "Doctorate / PhD", points: 10 },
];

const EDUCATION_POINTS: Record<BcEiEducationLevel, number> = {
  secondary_or_less: 0,
  associate: 4,
  diploma_non_trades: 4,
  diploma_trades: 4,
  bachelors: 7,
  post_grad_diploma_cert: 7,
  masters: 10,
  doctorate: 10,
};

export type BcEiAgeBand =
  | "under_25"
  | "25_to_34"
  | "35_to_44"
  | "45_to_54"
  | "55_to_64"
  | "65_plus";

export const BC_EI_AGE_OPTIONS: {
  value: BcEiAgeBand;
  label: string;
  points: number;
}[] = [
  { value: "under_25", label: "Less than 25", points: 0 },
  { value: "25_to_34", label: "25 – 34", points: 4 },
  { value: "35_to_44", label: "35 – 44", points: 8 },
  { value: "45_to_54", label: "45 – 54", points: 6 },
  { value: "55_to_64", label: "55 – 64", points: 4 },
  { value: "65_plus", label: "65 or older", points: 0 },
];

const AGE_POINTS: Record<BcEiAgeBand, number> = {
  under_25: 0,
  "25_to_34": 4,
  "35_to_44": 8,
  "45_to_54": 6,
  "55_to_64": 4,
  "65_plus": 0,
};

export type BcEiExploratoryVisit =
  | "none_or_over_3_years"
  | "1_to_3_years"
  | "under_1_year_other_region"
  | "under_1_year_proposed_region";

export const BC_EI_EXPLORATORY_VISIT_OPTIONS: {
  value: BcEiExploratoryVisit;
  label: string;
  points: number;
}[] = [
  {
    value: "none_or_over_3_years",
    label: "No, or visited B.C. more than 3 years ago",
    points: 0,
  },
  {
    value: "1_to_3_years",
    label: "Yes, visited B.C. 1 – 3 years ago",
    points: 3,
  },
  {
    value: "under_1_year_other_region",
    label:
      "Yes, visited B.C. less than 1 year ago, but did not visit the Regional District of the proposed business",
    points: 5,
  },
  {
    value: "under_1_year_proposed_region",
    label:
      "Yes, visited the Regional District of the proposed business less than 1 year ago",
    points: 8,
  },
];

const EXPLORATORY_VISIT_POINTS: Record<BcEiExploratoryVisit, number> = {
  none_or_over_3_years: 0,
  "1_to_3_years": 3,
  under_1_year_other_region: 5,
  under_1_year_proposed_region: 8,
};

// ─── 5.2 (B) Commercial Viability (max 30) ───────────────────────────────────

export type BcEiBusinessModel = "unsatisfactory" | "fair_good" | "excellent";

export const BC_EI_BUSINESS_MODEL_OPTIONS: {
  value: BcEiBusinessModel;
  label: string;
  summary: string;
  points: number;
}[] = [
  {
    value: "unsatisfactory",
    label: "Unsatisfactory / Unclear",
    summary: "Missing core operational, product, scale, role, or expansion plan details",
    points: 1,
  },
  {
    value: "fair_good",
    label: "Fair / Good",
    summary:
      "Clearly describes operations, products/services, industry-consistent scale, and partners",
    points: 5,
  },
  {
    value: "excellent",
    label: "Excellent",
    summary: "Meets all Fair/Good criteria plus at least 3 of 4 excellence factors",
    points: 10,
  },
];

const BUSINESS_MODEL_POINTS: Record<BcEiBusinessModel, number> = {
  unsatisfactory: 1,
  fair_good: 5,
  excellent: 10,
};

export type BcEiMarketProduct = "not_addressed" | "addressed";

export const BC_EI_MARKET_PRODUCT_OPTIONS: {
  value: BcEiMarketProduct;
  label: string;
  points: number;
}[] = [
  {
    value: "not_addressed",
    label: "Does not satisfactorily address any of the Market/Product factors",
    points: 1,
  },
  {
    value: "addressed",
    label:
      "Addresses at least one of the Market/Product factors, and is consistent with Business Model",
    points: 4,
  },
];

const MARKET_PRODUCT_POINTS: Record<BcEiMarketProduct, number> = {
  not_addressed: 1,
  addressed: 4,
};

export type BcEiEligibleInvestment =
  | "under_200k_or_under_50k_expansion"
  | "200k_to_399k"
  | "400k_to_599k"
  | "600k_to_799k"
  | "800k_plus";

export const BC_EI_ELIGIBLE_INVESTMENT_OPTIONS: {
  value: BcEiEligibleInvestment;
  label: string;
  points: number;
}[] = [
  {
    value: "under_200k_or_under_50k_expansion",
    label: "Less than $200,000 or less than $50,000 of eligible expansion investments",
    points: 0,
  },
  { value: "200k_to_399k", label: "$200,000 to $399,999", points: 1 },
  { value: "400k_to_599k", label: "$400,000 to $599,999", points: 2 },
  { value: "600k_to_799k", label: "$600,000 to $799,999", points: 3 },
  { value: "800k_plus", label: "$800,000 or more", points: 4 },
];

const ELIGIBLE_INVESTMENT_POINTS: Record<BcEiEligibleInvestment, number> = {
  under_200k_or_under_50k_expansion: 0,
  "200k_to_399k": 1,
  "400k_to_599k": 2,
  "600k_to_799k": 3,
  "800k_plus": 4,
};

export type BcEiInvestmentAssessment =
  | "unsubstantiated"
  | "substantiated"
  | "well_substantiated";

export const BC_EI_INVESTMENT_ASSESSMENT_OPTIONS: {
  value: BcEiInvestmentAssessment;
  label: string;
  points: number;
}[] = [
  {
    value: "unsubstantiated",
    label:
      "Unsubstantiated — does not correspond to the type or scale of the business",
    points: 0,
  },
  {
    value: "substantiated",
    label: "Substantiated — corresponds to the type and scale of the business",
    points: 4,
  },
  {
    value: "well_substantiated",
    label:
      "Well-substantiated — corresponds to type, scale, market, products/services, business model, and industry standard",
    points: 6,
  },
];

const INVESTMENT_ASSESSMENT_POINTS: Record<BcEiInvestmentAssessment, number> = {
  unsubstantiated: 0,
  substantiated: 4,
  well_substantiated: 6,
};

export type BcEiOwnershipPercentage =
  | "100"
  | "over_50_under_100"
  | "33_to_50"
  | "under_33_with_1m_equity"
  | "under_33_without_1m_equity";

export const BC_EI_OWNERSHIP_PERCENTAGE_OPTIONS: {
  value: BcEiOwnershipPercentage;
  label: string;
  points: number;
}[] = [
  { value: "100", label: "100% ownership", points: 4 },
  {
    value: "over_50_under_100",
    label: "More than 50% and less than 100%",
    points: 3,
  },
  {
    value: "33_to_50",
    label: "33.33% to 50% ownership (eligible, 0 pts)",
    points: 0,
  },
  {
    value: "under_33_with_1m_equity",
    label: "Less than 33.33% ownership with $1M+ equity investment (eligible, 0 pts)",
    points: 0,
  },
  {
    value: "under_33_without_1m_equity",
    label: "Less than 33.33% ownership with under $1M equity investment (disqualified)",
    points: 0,
  },
];

const OWNERSHIP_PERCENTAGE_POINTS: Record<BcEiOwnershipPercentage, number> = {
  "100": 4,
  over_50_under_100: 3,
  "33_to_50": 0,
  under_33_with_1m_equity: 0,
  under_33_without_1m_equity: 0,
};

// ─── 5.2 (C) Transferability of Skills (max 15) ──────────────────────────────

export type BcEiTransferOwnerExp =
  | "none"
  | "unrelated_12_plus"
  | "direct_12_or_less_or_related_12_to_36"
  | "direct_13_to_24_or_related_37_plus"
  | "direct_13_to_24_and_related_37_plus"
  | "direct_25_to_36"
  | "direct_25_to_36_and_related_37_plus"
  | "direct_37_to_60"
  | "direct_37_to_60_and_related_37_plus"
  | "direct_over_60";

export const BC_EI_TRANSFER_OWNER_OPTIONS: {
  value: BcEiTransferOwnerExp;
  label: string;
  points: number;
}[] = [
  { value: "none", label: "No applicable business owner-manager experience", points: 0 },
  { value: "unrelated_12_plus", label: "12+ months of experience in an unrelated industry", points: 5 },
  {
    value: "direct_12_or_less_or_related_12_to_36",
    label: "12 months or less of direct experience or 12 to 36 months of related experience",
    points: 7,
  },
  {
    value: "direct_13_to_24_or_related_37_plus",
    label: "13 to 24 months of direct experience or 37+ months of related experience",
    points: 9,
  },
  {
    value: "direct_13_to_24_and_related_37_plus",
    label: "13 to 24 months of direct experience and 37+ months of related experience",
    points: 10,
  },
  { value: "direct_25_to_36", label: "25 to 36 months of direct experience", points: 11 },
  {
    value: "direct_25_to_36_and_related_37_plus",
    label: "25 to 36 months of direct experience and 37+ months of related experience",
    points: 12,
  },
  { value: "direct_37_to_60", label: "37 to 60 months of direct experience", points: 13 },
  {
    value: "direct_37_to_60_and_related_37_plus",
    label: "37 to 60 months of direct experience and 37+ months of related experience",
    points: 14,
  },
  { value: "direct_over_60", label: "More than 60 months of direct experience", points: 15 },
];

const TRANSFER_OWNER_POINTS: Record<BcEiTransferOwnerExp, number> = {
  none: 0,
  unrelated_12_plus: 5,
  direct_12_or_less_or_related_12_to_36: 7,
  direct_13_to_24_or_related_37_plus: 9,
  direct_13_to_24_and_related_37_plus: 10,
  direct_25_to_36: 11,
  direct_25_to_36_and_related_37_plus: 12,
  direct_37_to_60: 13,
  direct_37_to_60_and_related_37_plus: 14,
  direct_over_60: 15,
};

export type BcEiTransferSeniorExp =
  | "none_or_unrelated"
  | "direct_12_or_less_or_related_12_to_36"
  | "direct_13_to_36_or_related_37_plus"
  | "direct_13_to_36_and_related_37_plus"
  | "direct_37_to_60"
  | "direct_37_to_60_and_related_37_plus"
  | "direct_over_60";

export const BC_EI_TRANSFER_SENIOR_OPTIONS: {
  value: BcEiTransferSeniorExp;
  label: string;
  points: number;
}[] = [
  {
    value: "none_or_unrelated",
    label: "None / Not applicable, or 12+ months in an unrelated industry",
    points: 0,
  },
  {
    value: "direct_12_or_less_or_related_12_to_36",
    label: "12 months or less of direct experience or 12 to 36 months of related experience",
    points: 2,
  },
  {
    value: "direct_13_to_36_or_related_37_plus",
    label: "13 to 36 months of direct experience or 37+ months of related experience",
    points: 4,
  },
  {
    value: "direct_13_to_36_and_related_37_plus",
    label: "13 to 36 months of direct experience and 37+ months of related experience",
    points: 6,
  },
  { value: "direct_37_to_60", label: "37 to 60 months of direct experience", points: 8 },
  {
    value: "direct_37_to_60_and_related_37_plus",
    label: "37 to 60 months of direct experience and 37+ months of related experience",
    points: 9,
  },
  { value: "direct_over_60", label: "More than 60 months of direct experience", points: 10 },
];

const TRANSFER_SENIOR_POINTS: Record<BcEiTransferSeniorExp, number> = {
  none_or_unrelated: 0,
  direct_12_or_less_or_related_12_to_36: 2,
  direct_13_to_36_or_related_37_plus: 4,
  direct_13_to_36_and_related_37_plus: 6,
  direct_37_to_60: 8,
  direct_37_to_60_and_related_37_plus: 9,
  direct_over_60: 10,
};

/**
 * Guide p.78 combined formula:
 * (Total business experience only points) + (50% of work experience only points),
 * unless work experience only points are greater than the combined total.
 * Capped at 15.
 */
export function calculateTransferabilityPoints(
  ownerPoints: number,
  seniorPoints: number
): {
  ownerPoints: number;
  seniorPoints: number;
  seniorHalfPoints: number;
  combinedRaw: number;
  usedWorkOnlyOverride: boolean;
  total: number;
} {
  const seniorHalfPoints = seniorPoints * 0.5;
  const combinedRaw = ownerPoints + seniorHalfPoints;
  const usedWorkOnlyOverride = seniorPoints > combinedRaw;
  const total = Math.min(
    BC_EI_BASE_SECTION_MAX.transferabilityOfSkills,
    usedWorkOnlyOverride ? seniorPoints : combinedRaw
  );
  return {
    ownerPoints,
    seniorPoints,
    seniorHalfPoints,
    combinedRaw,
    usedWorkOnlyOverride,
    total,
  };
}

// ─── 5.2 (D) Economic Benefits (max 35) ──────────────────────────────────────

export type BcEiKeySectorOption = {
  id: string;
  label: string;
};

/** Exact 9 key sectors from Guide p.80. */
export const BC_EI_KEY_SECTORS: BcEiKeySectorOption[] = [
  { id: "aerospace", label: "Aerospace" },
  {
    id: "agriculture_food_beverage",
    label: "Agriculture, Food & Beverage (food production & processing)",
  },
  { id: "clean_technology", label: "Clean Technology" },
  { id: "digital_media_entertainment", label: "Digital Media and Entertainment" },
  {
    id: "forestry",
    label: "Forestry (includes manufacturing of wood products)",
  },
  {
    id: "ict",
    label: "Information and Communications Technology",
  },
  { id: "life_sciences", label: "Life Sciences" },
  { id: "mining", label: "Mining" },
  { id: "natural_gas", label: "Natural Gas" },
];

export type BcEiSignificantBenefitOption = {
  id: string;
  label: string;
};

/** Exact 8 significant economic benefits from Guide pp.80–81. */
export const BC_EI_SIGNIFICANT_ECONOMIC_BENEFITS: BcEiSignificantBenefitOption[] = [
  {
    id: "succession_outside_metro_van",
    label:
      "Purchase 100% of an existing B.C. business outside Metro Vancouver for succession planning",
  },
  {
    id: "adopting_new_tech",
    label: "Adopting new technology not already in regular use in similar B.C. businesses",
  },
  {
    id: "innovative_approaches",
    label:
      "Employing innovative approaches to traditional businesses (e.g., more efficient processes)",
  },
  {
    id: "increasing_exports",
    label:
      "Increasing exports (manufacturing businesses only; excludes trading companies/agencies)",
  },
  {
    id: "commercialize_proprietary_tech",
    label: "Readiness to commercialize a proprietary new technology on which R&D is complete",
  },
  {
    id: "indigenous_partnership",
    label:
      "Partnering with Indigenous Peoples / First Nations communities (with MOU or significant interaction)",
  },
  {
    id: "underserved_market",
    label:
      "Providing products/services to an under-served local or regional market with demonstrated demand",
  },
  {
    id: "tech_training_support",
    label:
      "Providing training and support services that facilitate the growth of B.C.'s technology sector",
  },
];

/** Exact table from Guide p.81. */
export function calculateKeySectorBenefitPoints(
  keySectorCount: number,
  benefitCount: number
): number {
  if (keySectorCount >= 1 && benefitCount >= 2) return 23;
  if (keySectorCount >= 1 && benefitCount === 1) return 16;
  if (keySectorCount >= 1 || benefitCount >= 1) return 10;
  return 3;
}

export type BcEiJobsAssessment = "no_fte_support" | "unsubstantiated" | "substantiated";

export const BC_EI_JOBS_ASSESSMENT_OPTIONS: {
  value: BcEiJobsAssessment;
  label: string;
  points: number;
}[] = [
  {
    value: "no_fte_support",
    label: "The business concept does not support the creation of at least 1 FTE position",
    points: 0,
  },
  {
    value: "unsubstantiated",
    label:
      "Unsubstantiated — jobs plan does not correspond to the type and scale of the business",
    points: 1,
  },
  {
    value: "substantiated",
    label: "Substantiated — jobs plan corresponds to the type and scale of the business",
    points: 6,
  },
];

const JOBS_ASSESSMENT_POINTS: Record<BcEiJobsAssessment, number> = {
  no_fte_support: 0,
  unsubstantiated: 1,
  substantiated: 6,
};

export type BcEiHighSkilledJobs = "none" | "one" | "two_or_more";

export const BC_EI_HIGH_SKILLED_JOBS_OPTIONS: {
  value: BcEiHighSkilledJobs;
  label: string;
  points: number;
}[] = [
  {
    value: "none",
    label: "Does not propose or substantiate hiring any high-skilled positions",
    points: 0,
  },
  {
    value: "one",
    label: "Substantiates creation/maintenance of one high-skilled position (TEER 0 or 1)",
    points: 4,
  },
  {
    value: "two_or_more",
    label:
      "Substantiates creation/maintenance of two or more high-skilled positions (TEER 0 or 1)",
    points: 6,
  },
];

const HIGH_SKILLED_JOBS_POINTS: Record<BcEiHighSkilledJobs, number> = {
  none: 0,
  one: 4,
  two_or_more: 6,
};

// ─── Reference Data: Ineligible Businesses (2.3(B), pp.18–19) & CLB 4 (p.12) ─

export const BC_EI_INELIGIBLE_BUSINESSES: string[] = [
  "An immigration-linked investment scheme (Provincial Immigration Programs Regulation s.6(e) & IRPR s.87(5)(b), s.87(9))",
  "Any business where the terms of investment include a redemption option (IRPR s.87(6)(d))",
  "Any business that may be a passive investment (IRPR s.87(6)(c))",
  "Bed and breakfasts, hobby farms, and home-based businesses",
  "Payday loan, cheque cashing, money changing, and cash machine businesses",
  "Pawnbrokers",
  "Tanning salons",
  "DVD rental stores",
  "Coin-operated laundries",
  "Automated car wash operations",
  "Scrap metal recycling",
  "Businesses selling used goods (excluding those providing value-added services such as repairs, refurbishing, or recycling)",
  "Real estate brokerage, insurance brokerage, or business brokerage",
  "Real estate development activities",
  "Goods trading businesses (e.g., import/export), unless value add is demonstrated",
  "Businesses involved in producing, distributing, or selling pornography or sexually explicit products/services, or providing sexually oriented services",
  "Any other type of business that by association would tend to bring the BC PNP or the Government of British Columbia into disrepute",
];

export const BC_EI_MINIMUM_LANGUAGE_SCORES: {
  test: string;
  listening: string;
  reading: string;
  writing: string;
  speaking: string;
}[] = [
  { test: "IELTS", listening: "4.5", reading: "3.5", writing: "4.0", speaking: "4.0" },
  { test: "CELPIP", listening: "4", reading: "4", writing: "4", speaking: "4" },
  { test: "TEF", listening: "145", reading: "121", writing: "181", speaking: "181" },
  {
    test: "TCF Canada",
    listening: "342-374",
    reading: "4-5",
    writing: "331-368",
    speaking: "4-5",
  },
];

// ─── Formatting Helper ───────────────────────────────────────────────────────

export function formatBcEiScore(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// ─── Input / Output Types & Main Calculation ─────────────────────────────────

export type BcEntrepreneurBaseInput = {
  // 5.1 (A) Experience & Business Ownership
  ownerManagerExp: BcEiOwnerManagerExp | "";
  seniorManagerExp: BcEiSeniorManagerExp | "";
  has100PercentOwnership36Of60Months: boolean;

  // 5.1 (B) Net Worth
  currentAssets: BcEiCurrentAssets | "";
  personalNetWorth: BcEiPersonalNetWorth | "";

  // 5.1 (C) Total Personal Investment
  totalPersonalInvestment: BcEiTotalPersonalInvestment | "";

  // 5.1 (D) Jobs Created / Maintained
  fteJobs: BcEiFteJobs | "";

  // 5.1 (E) B.C. Development Region
  developmentRegion: BcEiDevelopmentRegion | "";

  // 5.1 (F) Adaptability Factors
  languageProficiency: BcEiLanguageProficiency | "";
  educationLevel: BcEiEducationLevel | "";
  ageBand: BcEiAgeBand | "";
  exploratoryVisit: BcEiExploratoryVisit | "";
  hasCanadianExperience12Months: boolean;

  // 5.2 (B) Commercial Viability
  businessModel: BcEiBusinessModel | "";
  marketProduct: BcEiMarketProduct | "";
  eligibleInvestment: BcEiEligibleInvestment | "";
  investmentAssessment: BcEiInvestmentAssessment | "";
  ownershipPercentage: BcEiOwnershipPercentage | "";
  riskExternalFinancing: boolean;
  riskOver50PercentPnw: boolean;
  riskCoRegistrant: boolean;

  // 5.2 (C) Transferability of Skills
  transferOwnerExp: BcEiTransferOwnerExp | "";
  transferSeniorExp: BcEiTransferSeniorExp | "";

  // 5.2 (D) Economic Benefits
  keySectors: string[];
  significantBenefits: string[];
  jobsAssessment: BcEiJobsAssessment | "";
  highSkilledJobs: BcEiHighSkilledJobs | "";
};

export type BcEiDisqualificationReason = {
  section: string;
  message: string;
};

export type BcEntrepreneurBaseBreakdown = {
  // 5.1 Self-declared
  experienceOwnerPoints: number;
  experienceSeniorPoints: number;
  experienceCombinedPoints: number;
  ownershipBonusPoints: number;
  experienceAndOwnershipTotal: number;

  currentAssetsPoints: number;
  personalNetWorthPoints: number;
  netWorthTotal: number;

  totalPersonalInvestmentTotal: number;
  jobsTotal: number;
  developmentRegionTotal: number;

  languagePoints: number;
  educationPoints: number;
  agePoints: number;
  exploratoryVisitPoints: number;
  canadianExperiencePoints: number;
  adaptabilityTotal: number;

  // 5.2 Business Concept
  businessModelPoints: number;
  marketProductPoints: number;
  eligibleInvestmentPoints: number;
  investmentAssessmentPoints: number;
  ownershipPercentagePoints: number;
  riskFactorsPoints: number;
  commercialViabilityTotal: number;

  transferOwnerPoints: number;
  transferSeniorPoints: number;
  transferUsedWorkOnlyOverride: boolean;
  transferabilityTotal: number;

  keySectorBenefitPoints: number;
  jobsAssessmentPoints: number;
  highSkilledJobsPoints: number;
  economicBenefitsTotal: number;
};

export type BcEntrepreneurBaseOutput = {
  totalScore: number;
  maxScore: number;
  selfDeclaredTotal: number;
  businessConceptTotal: number;
  qualifiesForPool: boolean;
  disqualificationReasons: BcEiDisqualificationReason[];
  advisories: string[];
  breakdown: BcEntrepreneurBaseBreakdown;
};

export function calculateBcEntrepreneurBase(
  input: BcEntrepreneurBaseInput
): BcEntrepreneurBaseOutput {
  // 5.1 (A) Experience & Business Ownership (max 24 = experience max 20 + ownership max 4)
  const experienceOwnerPoints =
    (input.ownerManagerExp && OWNER_MANAGER_EXP_POINTS[input.ownerManagerExp]) || 0;
  const experienceSeniorPoints =
    (input.seniorManagerExp && SENIOR_MANAGER_EXP_POINTS[input.seniorManagerExp]) || 0;
  const experienceCombinedPoints = Math.min(
    BC_EI_BASE_SECTION_MAX.experience,
    experienceOwnerPoints + experienceSeniorPoints
  );
  const ownershipBonusPoints = input.has100PercentOwnership36Of60Months ? 4 : 0;
  const experienceAndOwnershipTotal = Math.min(
    BC_EI_BASE_SECTION_MAX.experienceAndOwnership,
    experienceCombinedPoints + ownershipBonusPoints
  );

  // 5.1 (B) Net Worth (max 12; min 5)
  const currentAssetsPoints =
    (input.currentAssets && CURRENT_ASSETS_POINTS[input.currentAssets]) || 0;
  const personalNetWorthPoints =
    (input.personalNetWorth && PERSONAL_NET_WORTH_POINTS[input.personalNetWorth]) || 0;
  const netWorthTotal = Math.min(
    BC_EI_BASE_SECTION_MAX.netWorth,
    currentAssetsPoints + personalNetWorthPoints
  );

  // 5.1 (C) Total Personal Investment (max 20; min 8)
  const totalPersonalInvestmentTotal =
    (input.totalPersonalInvestment &&
      TOTAL_INVESTMENT_POINTS[input.totalPersonalInvestment]) ||
    0;

  // 5.1 (D) Jobs Created / Maintained (max 12; min 4)
  const jobsTotal = (input.fteJobs && FTE_JOBS_POINTS[input.fteJobs]) || 0;

  // 5.1 (E) B.C. Development Region (max 12; no min)
  const developmentRegionTotal =
    (input.developmentRegion && DEVELOPMENT_REGION_POINTS[input.developmentRegion]) || 0;

  // 5.1 (F) Adaptability Factors (max 40; no min)
  const languagePoints =
    (input.languageProficiency && LANGUAGE_POINTS[input.languageProficiency]) || 0;
  const educationPoints =
    (input.educationLevel && EDUCATION_POINTS[input.educationLevel]) || 0;
  const agePoints = (input.ageBand && AGE_POINTS[input.ageBand]) || 0;
  const exploratoryVisitPoints =
    (input.exploratoryVisit && EXPLORATORY_VISIT_POINTS[input.exploratoryVisit]) || 0;
  const canadianExperiencePoints = input.hasCanadianExperience12Months ? 8 : 0;
  const adaptabilityTotal = Math.min(
    BC_EI_BASE_SECTION_MAX.adaptability,
    languagePoints +
      educationPoints +
      agePoints +
      exploratoryVisitPoints +
      canadianExperiencePoints
  );

  const selfDeclaredTotal = Math.min(
    BC_EI_BASE_MAX_SELF_DECLARED,
    experienceAndOwnershipTotal +
      netWorthTotal +
      totalPersonalInvestmentTotal +
      jobsTotal +
      developmentRegionTotal +
      adaptabilityTotal
  );

  // 5.2 (B) Commercial Viability (max 30)
  const businessModelPoints =
    (input.businessModel && BUSINESS_MODEL_POINTS[input.businessModel]) || 0;
  const marketProductPoints =
    (input.marketProduct && MARKET_PRODUCT_POINTS[input.marketProduct]) || 0;
  const eligibleInvestmentPoints =
    (input.eligibleInvestment &&
      ELIGIBLE_INVESTMENT_POINTS[input.eligibleInvestment]) ||
    0;
  const investmentAssessmentPoints =
    (input.investmentAssessment &&
      INVESTMENT_ASSESSMENT_POINTS[input.investmentAssessment]) ||
    0;
  const ownershipPercentagePoints =
    (input.ownershipPercentage &&
      OWNERSHIP_PERCENTAGE_POINTS[input.ownershipPercentage]) ||
    0;
  const riskFactorsPoints =
    input.riskExternalFinancing || input.riskOver50PercentPnw || input.riskCoRegistrant
      ? 0
      : 2;
  const commercialViabilityTotal = Math.min(
    BC_EI_BASE_SECTION_MAX.commercialViability,
    businessModelPoints +
      marketProductPoints +
      eligibleInvestmentPoints +
      investmentAssessmentPoints +
      ownershipPercentagePoints +
      riskFactorsPoints
  );

  // 5.2 (C) Transferability of Skills (max 15)
  const rawTransferOwner =
    (input.transferOwnerExp && TRANSFER_OWNER_POINTS[input.transferOwnerExp]) || 0;
  const rawTransferSenior =
    (input.transferSeniorExp && TRANSFER_SENIOR_POINTS[input.transferSeniorExp]) || 0;
  const transferCalc = calculateTransferabilityPoints(rawTransferOwner, rawTransferSenior);

  // 5.2 (D) Economic Benefits (max 35)
  const keySectorBenefitPoints = calculateKeySectorBenefitPoints(
    input.keySectors.length,
    input.significantBenefits.length
  );
  const jobsAssessmentPoints =
    (input.jobsAssessment && JOBS_ASSESSMENT_POINTS[input.jobsAssessment]) || 0;
  const highSkilledJobsPoints =
    (input.highSkilledJobs && HIGH_SKILLED_JOBS_POINTS[input.highSkilledJobs]) || 0;
  const economicBenefitsTotal = Math.min(
    BC_EI_BASE_SECTION_MAX.economicBenefits,
    keySectorBenefitPoints + jobsAssessmentPoints + highSkilledJobsPoints
  );

  const businessConceptTotal = Math.min(
    BC_EI_BASE_MAX_BUSINESS_CONCEPT,
    commercialViabilityTotal + transferCalc.total + economicBenefitsTotal
  );

  const totalScore = Math.min(
    BC_EI_BASE_MAX_SCORE,
    selfDeclaredTotal + businessConceptTotal
  );

  // ─── Disqualification Checks (all 10 rules from Part 5 / Part 2) ───────────
  const disqualificationReasons: BcEiDisqualificationReason[] = [];

  if (experienceCombinedPoints < BC_EI_BASE_SECTION_MIN.experience) {
    disqualificationReasons.push({
      section: "5.1 (A) Experience",
      message: `Minimum 8 points required for Experience (currently ${experienceCombinedPoints}). Note: the 100% ownership bonus (+4) does not count toward this minimum.`,
    });
  }

  if (netWorthTotal < BC_EI_BASE_SECTION_MIN.netWorth) {
    disqualificationReasons.push({
      section: "5.1 (B) Net Worth",
      message: `Minimum 5 points required for Personal Net Worth (currently ${netWorthTotal}; minimum $600,000 net worth required).`,
    });
  }

  if (totalPersonalInvestmentTotal < BC_EI_BASE_SECTION_MIN.totalPersonalInvestment) {
    disqualificationReasons.push({
      section: "5.1 (C) Total Personal Investment",
      message: `Minimum 8 points required for Total Personal Investment (currently ${totalPersonalInvestmentTotal}; minimum $200,000 required).`,
    });
  }

  if (jobsTotal < BC_EI_BASE_SECTION_MIN.jobs) {
    disqualificationReasons.push({
      section: "5.1 (D) Jobs Created / Maintained",
      message: `Minimum 4 points required for FTE Jobs (currently ${jobsTotal}; must create at least 1 FTE job).`,
    });
  }

  if (
    input.educationLevel === "secondary_or_less" &&
    !input.has100PercentOwnership36Of60Months
  ) {
    disqualificationReasons.push({
      section: "5.1 (F)(ii) Education",
      message:
        "Education score of 0 (secondary school or less) is ineligible unless you have 36+ months of active management with 100% ownership in the past 60 months.",
    });
  }

  if (eligibleInvestmentPoints < BC_EI_BASE_SECTION_MIN.eligibleInvestment) {
    disqualificationReasons.push({
      section: "5.2 (B)(c) Eligible Personal Investment",
      message:
        "Minimum 1 point required (at least $200,000 eligible personal investment, plus $50,000+ eligible expansion investment if purchasing an existing business).",
    });
  }

  if (input.ownershipPercentage === "under_33_without_1m_equity") {
    disqualificationReasons.push({
      section: "5.2 (B)(e) Ownership Percentage",
      message:
        "Ownership under one-third (33.33%) requires an equity investment of at least $1 million to avoid disqualification.",
    });
  }

  if (jobsAssessmentPoints < BC_EI_BASE_SECTION_MIN.jobsAssessment) {
    disqualificationReasons.push({
      section: "5.2 (D)(b) Jobs Assessment",
      message:
        "Minimum 1 point required — the business concept must support the creation of at least 1 FTE position.",
    });
  }

  if (businessConceptTotal < BC_EI_BASE_MIN_BUSINESS_CONCEPT) {
    disqualificationReasons.push({
      section: "5.2 Business Concept Subtotal",
      message: `Minimum 40 points required in the Business Concept section (currently ${formatBcEiScore(businessConceptTotal)}).`,
    });
  }

  if (totalScore < BC_EI_BASE_MIN_TOTAL) {
    disqualificationReasons.push({
      section: "Total Registration Score",
      message: `Minimum 115 total points required to enter the qualified pool (currently ${formatBcEiScore(totalScore)}).`,
    });
  }

  // ─── Advisories ────────────────────────────────────────────────────────────
  const advisories: string[] = [];

  if (
    input.businessModel === "excellent" &&
    (input.investmentAssessment !== "well_substantiated" ||
      input.jobsAssessment !== "substantiated")
  ) {
    advisories.push(
      "Excellent Business Model (10 pts) requires meeting at least 3 of 4 excellence criteria — note that one criterion requires scoring 6 pts on Assessment of Investment AND 6 pts on Jobs Assessment (Guide p.74)."
    );
  }

  if (input.riskCoRegistrant) {
    advisories.push(
      "Co-registrant partnership: both co-registrants must individually meet all minimums (including 40 Business Concept and 115 total). Both registration scores are adjusted to match the lowest-scoring co-registrant (Section 2.6(E))."
    );
  }

  if (input.languageProficiency === "none_or_clb3") {
    advisories.push(
      "Language proof is not mandatory at registration if claiming 0 points, but CLB 4 in all four skills is mandatory at the Final Report (nomination) stage."
    );
  } else if (
    input.languageProficiency === "clb4" ||
    input.languageProficiency === "clb5_plus"
  ) {
    advisories.push(
      "Claiming language points at registration requires uploading a valid language test report (IELTS General, CELPIP-General, TEF, or TCF Canada — issued within 24 months)."
    );
  }

  return {
    totalScore,
    maxScore: BC_EI_BASE_MAX_SCORE,
    selfDeclaredTotal,
    businessConceptTotal,
    qualifiesForPool: disqualificationReasons.length === 0,
    disqualificationReasons,
    advisories,
    breakdown: {
      experienceOwnerPoints,
      experienceSeniorPoints,
      experienceCombinedPoints,
      ownershipBonusPoints,
      experienceAndOwnershipTotal,

      currentAssetsPoints,
      personalNetWorthPoints,
      netWorthTotal,

      totalPersonalInvestmentTotal,
      jobsTotal,
      developmentRegionTotal,

      languagePoints,
      educationPoints,
      agePoints,
      exploratoryVisitPoints,
      canadianExperiencePoints,
      adaptabilityTotal,

      businessModelPoints,
      marketProductPoints,
      eligibleInvestmentPoints,
      investmentAssessmentPoints,
      ownershipPercentagePoints,
      riskFactorsPoints,
      commercialViabilityTotal,

      transferOwnerPoints: transferCalc.ownerPoints,
      transferSeniorPoints: transferCalc.seniorPoints,
      transferUsedWorkOnlyOverride: transferCalc.usedWorkOnlyOverride,
      transferabilityTotal: transferCalc.total,

      keySectorBenefitPoints,
      jobsAssessmentPoints,
      highSkilledJobsPoints,
      economicBenefitsTotal,
    },
  };
}
