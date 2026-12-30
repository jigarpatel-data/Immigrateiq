/**
 * Saskatchewan Immigrant Nominee Program (SINP)
 * International Skilled Worker — 110-Point Assessment Grid
 *
 * Single 110-point grid used across:
 *   - Saskatchewan Express Entry (EOI pool: 60+ to enter, same score ranks you)
 *   - Occupations In-Demand (EOI pool: 60+ to enter, same score ranks you)
 *   - Employment Offer (60+ with approved Saskatchewan job offer)
 */

import {
  scoreToClb,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export const SK_SINP_MAX_SCORE = 110;
export const SK_SINP_MIN_ELIGIBLE_SCORE = 60;
export const SK_SINP_FACTOR1_MAX = 80;
export const SK_SINP_FACTOR2_MAX = 30;

export const SK_SINP_SECTION_MAX = {
  education: 23,
  workExperience: 15,
  workExperienceRecent5: 10,
  workExperience6To10: 5,
  language: 30,
  languageFirst: 20,
  languageSecond: 10,
  age: 12,
  factor1: 80,
  factor2: 30,
  employmentOffer: 30,
  closeRelative: 20,
  pastWorkSk: 5,
  pastStudySk: 5,
} as const;

export const SK_SINP_OFFICIAL_URL =
  "https://www.saskatchewan.ca/residents/moving-to-saskatchewan/live-in-saskatchewan/by-immigrating/saskatchewan-immigrant-nominee-program/browse-sinp-programs/applicants-international-skilled-workers/assessing-your-application";

export const IRCC_LANGUAGE_EQUIVALENCY_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements/test-equivalency-charts.html";

// ─── Subcategory ─────────────────────────────────────────────────────────────

export type SkSinpSubcategory =
  | "express_entry"
  | "occupations_in_demand"
  | "employment_offer";

export const SK_SINP_SUBCATEGORY_OPTIONS: {
  value: SkSinpSubcategory;
  title: string;
  shortLabel: string;
  badge: string;
  summary: string;
  requirement: string;
}[] = [
  {
    value: "express_entry",
    title: "Saskatchewan Express Entry",
    shortLabel: "Express Entry",
    badge: "EOI Pool",
    summary:
      "For candidates with an active federal Express Entry profile and no Saskatchewan job offer.",
    requirement:
      "Needs 60/110 to enter EOI; the same score ranks you in draws. Uses close relative, past SK work, and past SK study points.",
  },
  {
    value: "occupations_in_demand",
    title: "Occupations In-Demand",
    shortLabel: "In-Demand",
    badge: "EOI Pool",
    summary:
      "For skilled workers without an Express Entry profile or job offer in an eligible occupation.",
    requirement:
      "Needs 60/110 to enter EOI; the same score ranks you in draws. Uses close relative, past SK work, and past SK study points.",
  },
  {
    value: "employment_offer",
    title: "Employment Offer",
    shortLabel: "Employment Offer",
    badge: "Job Offer",
    summary:
      "For skilled workers with a valid, full-time high-skilled job offer from a Saskatchewan employer.",
    requirement:
      "Needs 60/110 with an approved SK Job Approval Letter (+30 pts). EOI adaptability points do not apply.",
  },
];

export function isSkEoiSubcategory(sub: SkSinpSubcategory | ""): boolean {
  return sub === "express_entry" || sub === "occupations_in_demand";
}

export function getSkSubcategoryShortLabel(
  sub: SkSinpSubcategory | ""
): string {
  const found = SK_SINP_SUBCATEGORY_OPTIONS.find((o) => o.value === sub);
  return found?.shortLabel ?? "";
}

// ─── Factor I.A: Education and Training (max 23) ─────────────────────────────

export type SkSinpEducationLevel =
  | "masters_or_doctorate"
  | "bachelors_or_3_year"
  | "trade_certification"
  | "diploma_2_years"
  | "certificate_2_semesters"
  | "none";

export const SK_SINP_EDUCATION_OPTIONS: {
  value: SkSinpEducationLevel;
  label: string;
  points: number;
}[] = [
  {
    value: "masters_or_doctorate",
    label: "Master's or Doctorate degree (Canadian equivalency)",
    points: 23,
  },
  {
    value: "bachelors_or_3_year",
    label:
      "Bachelor's degree OR at least a three-year degree at a university or college",
    points: 20,
  },
  {
    value: "trade_certification",
    label:
      "Trade certification equivalent to journeyperson status in Saskatchewan",
    points: 20,
  },
  {
    value: "diploma_2_years",
    label:
      "Canadian equivalency diploma (2 to less than 3 years post-secondary)",
    points: 15,
  },
  {
    value: "certificate_2_semesters",
    label:
      "Canadian equivalency certificate or at least 2 semesters (less than 2 years post-secondary)",
    points: 12,
  },
  {
    value: "none",
    label: "None of the above (high school or less than 2 semesters)",
    points: 0,
  },
];

const SK_EDUCATION_POINTS: Record<SkSinpEducationLevel, number> = {
  masters_or_doctorate: 23,
  bachelors_or_3_year: 20,
  trade_certification: 20,
  diploma_2_years: 15,
  certificate_2_semesters: 12,
  none: 0,
};

// ─── Factor I.B: Skilled Work Experience (max 15 = 10 + 5) ───────────────────

export type SkSinpWorkRecent5 = "5" | "4" | "3" | "2" | "1" | "0";
export type SkSinpWork6To10 = "5" | "4" | "3" | "2" | "less_than_2";

export const SK_SINP_WORK_RECENT5_OPTIONS: {
  value: SkSinpWorkRecent5;
  label: string;
  points: number;
}[] = [
  { value: "5", label: "5 years", points: 10 },
  { value: "4", label: "4 years", points: 8 },
  { value: "3", label: "3 years", points: 6 },
  { value: "2", label: "2 years", points: 4 },
  { value: "1", label: "1 year", points: 2 },
  { value: "0", label: "Less than 1 year / None", points: 0 },
];

const SK_WORK_RECENT5_POINTS: Record<SkSinpWorkRecent5, number> = {
  "5": 10,
  "4": 8,
  "3": 6,
  "2": 4,
  "1": 2,
  "0": 0,
};

export const SK_SINP_WORK_6_TO_10_OPTIONS: {
  value: SkSinpWork6To10;
  label: string;
  points: number;
}[] = [
  { value: "5", label: "5 years", points: 5 },
  { value: "4", label: "4 years", points: 4 },
  { value: "3", label: "3 years", points: 3 },
  { value: "2", label: "2 years", points: 2 },
  { value: "less_than_2", label: "Less than 2 years / None", points: 0 },
];

const SK_WORK_6_TO_10_POINTS: Record<SkSinpWork6To10, number> = {
  "5": 5,
  "4": 4,
  "3": 3,
  "2": 2,
  less_than_2: 0,
};

// ─── Factor I.C: Language Ability (max 30 = 20 + 10) ─────────────────────────

/** Per-ability CLB/NCLC for SINP; 3 represents "CLB 3 or lower". */
export type SkSinpClbAbility = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SkSinpLanguageBand =
  | "8_plus"
  | "7"
  | "6"
  | "5"
  | "4"
  | "below_4_or_none";

export type SkSinpFirstLanguageMode = "clb" | "test_scores" | "no_test";
export type SkSinpSecondLanguageMode =
  | "not_applicable"
  | "clb"
  | "test_scores";

export const SK_CLB_ABILITY_OPTIONS: { value: string; label: string }[] = [
  { value: "3", label: "CLB 3 or lower" },
  { value: "4", label: "CLB 4" },
  { value: "5", label: "CLB 5" },
  { value: "6", label: "CLB 6" },
  { value: "7", label: "CLB 7" },
  { value: "8", label: "CLB 8" },
  { value: "9", label: "CLB 9" },
  { value: "10", label: "CLB 10+" },
];

export const SK_FIRST_LANGUAGE_BAND_POINTS: Record<SkSinpLanguageBand, number> =
  {
    "8_plus": 20,
    "7": 18,
    "6": 16,
    "5": 14,
    "4": 12,
    below_4_or_none: 0,
  };

export const SK_SECOND_LANGUAGE_BAND_POINTS: Record<
  SkSinpLanguageBand,
  number
> = {
  "8_plus": 10,
  "7": 8,
  "6": 6,
  "5": 4,
  "4": 2,
  below_4_or_none: 0,
};

/**
 * Exact CLB/NCLC 4 minimums for accepted IRCC/SINP tests.
 * Checked BEFORE delegating to shared clb-conversion.ts (which floors most tests at 4).
 */
const SK_CLB4_MINIMUMS: Record<
  LanguageTestType,
  Record<LanguageModule, number>
> = {
  celpip_g: { listening: 4, reading: 4, writing: 4, speaking: 4 },
  ielts: { listening: 4.5, reading: 3.5, writing: 4.0, speaking: 4.0 },
  pte_core: { listening: 28, reading: 33, writing: 41, speaking: 42 },
  tef_canada: { listening: 306, reading: 306, writing: 268, speaking: 328 },
  tcf_canada: { listening: 331, reading: 342, writing: 4, speaking: 4 },
};

export function isEnglishLanguageTest(test: LanguageTestType | ""): boolean {
  return test === "celpip_g" || test === "ielts" || test === "pte_core";
}

export function isFrenchLanguageTest(test: LanguageTestType | ""): boolean {
  return test === "tef_canada" || test === "tcf_canada";
}

export function scoreToSkClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): SkSinpClbAbility {
  if (!Number.isFinite(score)) return 3;
  const minClb4 = SK_CLB4_MINIMUMS[test][module];
  if (score < minClb4) return 3;
  const clb = scoreToClb(test, module, score);
  return Math.min(10, Math.max(4, Math.floor(clb))) as SkSinpClbAbility;
}

export function clbNumberToSkBand(lowest: number): SkSinpLanguageBand {
  if (lowest >= 8) return "8_plus";
  if (lowest === 7) return "7";
  if (lowest === 6) return "6";
  if (lowest === 5) return "5";
  if (lowest === 4) return "4";
  return "below_4_or_none";
}

export function convertSkModuleScoresToClb(
  test: LanguageTestType,
  scores: {
    reading: number;
    writing: number;
    listening: number;
    speaking: number;
  }
): {
  reading: SkSinpClbAbility;
  writing: SkSinpClbAbility;
  listening: SkSinpClbAbility;
  speaking: SkSinpClbAbility;
  lowest: SkSinpClbAbility;
  band: SkSinpLanguageBand;
} {
  const reading = scoreToSkClb(test, "reading", scores.reading);
  const writing = scoreToSkClb(test, "writing", scores.writing);
  const listening = scoreToSkClb(test, "listening", scores.listening);
  const speaking = scoreToSkClb(test, "speaking", scores.speaking);
  const lowest = Math.min(
    reading,
    writing,
    listening,
    speaking
  ) as SkSinpClbAbility;
  return {
    reading,
    writing,
    listening,
    speaking,
    lowest,
    band: clbNumberToSkBand(lowest),
  };
}

export function deriveSkLanguageBand(
  reading: number,
  writing: number,
  listening: number,
  speaking: number
): { band: SkSinpLanguageBand; lowest: SkSinpClbAbility } {
  const lowest = Math.min(
    reading,
    writing,
    listening,
    speaking
  ) as SkSinpClbAbility;
  return { band: clbNumberToSkBand(lowest), lowest };
}

export function skLanguageBandLabel(
  band: SkSinpLanguageBand | "" | null
): string {
  switch (band) {
    case "8_plus":
      return "CLB 8+";
    case "7":
      return "CLB 7";
    case "6":
      return "CLB 6";
    case "5":
      return "CLB 5";
    case "4":
      return "CLB 4";
    case "below_4_or_none":
      return "Below CLB 4 / None";
    default:
      return "—";
  }
}

// ─── Factor I.D: Age (max 12) ────────────────────────────────────────────────

export type SkSinpAgeBracket =
  | "under_18"
  | "18_to_21"
  | "22_to_34"
  | "35_to_45"
  | "46_to_50"
  | "over_50";

export const SK_SINP_AGE_OPTIONS: {
  value: SkSinpAgeBracket;
  label: string;
  points: number;
}[] = [
  { value: "under_18", label: "Less than 18 years", points: 0 },
  { value: "18_to_21", label: "18 – 21 years", points: 8 },
  { value: "22_to_34", label: "22 – 34 years", points: 12 },
  { value: "35_to_45", label: "35 – 45 years", points: 10 },
  { value: "46_to_50", label: "46 – 50 years", points: 8 },
  { value: "over_50", label: "More than 50 years", points: 0 },
];

const SK_AGE_POINTS: Record<SkSinpAgeBracket, number> = {
  under_18: 0,
  "18_to_21": 8,
  "22_to_34": 12,
  "35_to_45": 10,
  "46_to_50": 8,
  over_50: 0,
};

// ─── Input / Output Types ────────────────────────────────────────────────────

export type SaskatchewanSinpInput = {
  subcategory: SkSinpSubcategory | "";

  education: SkSinpEducationLevel | "";
  workRecent5: SkSinpWorkRecent5 | "";
  work6To10: SkSinpWork6To10 | "";

  firstLanguageMode: SkSinpFirstLanguageMode | "";
  firstLanguageTestType?: LanguageTestType | "";
  firstClbReading: SkSinpClbAbility | "";
  firstClbWriting: SkSinpClbAbility | "";
  firstClbListening: SkSinpClbAbility | "";
  firstClbSpeaking: SkSinpClbAbility | "";

  secondLanguageMode: SkSinpSecondLanguageMode | "";
  secondLanguageTestType?: LanguageTestType | "";
  secondClbReading: SkSinpClbAbility | "";
  secondClbWriting: SkSinpClbAbility | "";
  secondClbListening: SkSinpClbAbility | "";
  secondClbSpeaking: SkSinpClbAbility | "";

  age: SkSinpAgeBracket | "";

  // Factor II: Employment Offer subcategory only
  hasSkEmploymentOffer: boolean;

  // Factor II: Express Entry & Occupations In-Demand subcategories only
  hasCloseRelativeInSk: boolean;
  hasPastWorkInSk: boolean;
  hasPastStudyInSk: boolean;
};

export type SaskatchewanSinpBreakdown = {
  education: number;
  workExperienceRecent5: number;
  workExperience6To10: number;
  workExperienceTotal: number;
  languageFirst: number;
  languageSecond: number;
  languageTotal: number;
  age: number;
  factor1Total: number;

  employmentOffer: number;
  closeRelative: number;
  pastWorkSk: number;
  pastStudySk: number;
  factor2Total: number;
};

export type SaskatchewanSinpOutput = {
  subcategory: SkSinpSubcategory | "";
  totalScore: number;
  maxScore: number;
  meetsMinimumPoints: boolean;
  isEligible: boolean;
  derivedFirstLanguageBand: SkSinpLanguageBand | null;
  derivedSecondLanguageBand: SkSinpLanguageBand | null;
  warnings: string[];
  advisories: string[];
  breakdown: SaskatchewanSinpBreakdown;
};

export function resolveSkFirstLanguagePoints(
  input: Pick<
    SaskatchewanSinpInput,
    | "firstLanguageMode"
    | "firstClbReading"
    | "firstClbWriting"
    | "firstClbListening"
    | "firstClbSpeaking"
  >
): {
  band: SkSinpLanguageBand | null;
  points: number;
  hasAllBands: boolean;
} {
  if (input.firstLanguageMode === "no_test") {
    return { band: "below_4_or_none", points: 0, hasAllBands: true };
  }
  if (
    input.firstLanguageMode !== "clb" &&
    input.firstLanguageMode !== "test_scores"
  ) {
    return { band: null, points: 0, hasAllBands: false };
  }

  const {
    firstClbReading,
    firstClbWriting,
    firstClbListening,
    firstClbSpeaking,
  } = input;
  const hasAllBands =
    typeof firstClbReading === "number" &&
    typeof firstClbWriting === "number" &&
    typeof firstClbListening === "number" &&
    typeof firstClbSpeaking === "number";

  if (!hasAllBands) {
    return { band: null, points: 0, hasAllBands: false };
  }

  const { band } = deriveSkLanguageBand(
    firstClbReading,
    firstClbWriting,
    firstClbListening,
    firstClbSpeaking
  );
  return {
    band,
    points: SK_FIRST_LANGUAGE_BAND_POINTS[band],
    hasAllBands: true,
  };
}

export function resolveSkSecondLanguagePoints(
  input: Pick<
    SaskatchewanSinpInput,
    | "secondLanguageMode"
    | "secondClbReading"
    | "secondClbWriting"
    | "secondClbListening"
    | "secondClbSpeaking"
  >,
  firstLanguagePoints: number
): {
  band: SkSinpLanguageBand | null;
  points: number;
  hasAllBands: boolean;
} {
  if (input.secondLanguageMode === "not_applicable") {
    return { band: "below_4_or_none", points: 0, hasAllBands: true };
  }
  if (
    input.secondLanguageMode !== "clb" &&
    input.secondLanguageMode !== "test_scores"
  ) {
    return { band: null, points: 0, hasAllBands: true };
  }

  const {
    secondClbReading,
    secondClbWriting,
    secondClbListening,
    secondClbSpeaking,
  } = input;
  const hasAllBands =
    typeof secondClbReading === "number" &&
    typeof secondClbWriting === "number" &&
    typeof secondClbListening === "number" &&
    typeof secondClbSpeaking === "number";

  if (!hasAllBands) {
    return { band: null, points: 0, hasAllBands: false };
  }

  const { band } = deriveSkLanguageBand(
    secondClbReading,
    secondClbWriting,
    secondClbListening,
    secondClbSpeaking
  );

  // Second language points only count when the applicant has a valid first language score (CLB 4+).
  if (firstLanguagePoints <= 0) {
    return { band, points: 0, hasAllBands: true };
  }

  return {
    band,
    points: SK_SECOND_LANGUAGE_BAND_POINTS[band],
    hasAllBands: true,
  };
}

export function calculateSaskatchewanSinp(
  input: SaskatchewanSinpInput
): SaskatchewanSinpOutput {
  const warnings: string[] = [];
  const advisories: string[] = [];

  // Factor I: Labour Market Success (max 80)
  const education = input.education ? SK_EDUCATION_POINTS[input.education] : 0;

  const workExperienceRecent5 = input.workRecent5
    ? SK_WORK_RECENT5_POINTS[input.workRecent5]
    : 0;
  const workExperience6To10 = input.work6To10
    ? SK_WORK_6_TO_10_POINTS[input.work6To10]
    : 0;
  const workExperienceTotal = Math.min(
    SK_SINP_SECTION_MAX.workExperience,
    workExperienceRecent5 + workExperience6To10
  );

  const firstLang = resolveSkFirstLanguagePoints(input);
  const languageFirst = firstLang.points;

  const secondLang = resolveSkSecondLanguagePoints(input, languageFirst);
  const languageSecond = secondLang.points;

  const languageTotal = Math.min(
    SK_SINP_SECTION_MAX.language,
    languageFirst + languageSecond
  );

  const age = input.age ? SK_AGE_POINTS[input.age] : 0;

  const factor1Total = Math.min(
    SK_SINP_FACTOR1_MAX,
    education + workExperienceTotal + languageTotal + age
  );

  // Factor II: Connection to Saskatchewan Labour Market & Adaptability (max 30)
  let employmentOffer = 0;
  let closeRelative = 0;
  let pastWorkSk = 0;
  let pastStudySk = 0;
  let factor2Total = 0;

  if (input.subcategory === "employment_offer") {
    employmentOffer = input.hasSkEmploymentOffer
      ? SK_SINP_SECTION_MAX.employmentOffer
      : 0;
    factor2Total = employmentOffer;
  } else if (isSkEoiSubcategory(input.subcategory)) {
    closeRelative = input.hasCloseRelativeInSk
      ? SK_SINP_SECTION_MAX.closeRelative
      : 0;
    pastWorkSk = input.hasPastWorkInSk ? SK_SINP_SECTION_MAX.pastWorkSk : 0;
    pastStudySk = input.hasPastStudyInSk ? SK_SINP_SECTION_MAX.pastStudySk : 0;
    factor2Total = Math.min(
      SK_SINP_FACTOR2_MAX,
      closeRelative + pastWorkSk + pastStudySk
    );
  }

  const totalScore = factor1Total + factor2Total;
  const meetsMinimumPoints = totalScore >= SK_SINP_MIN_ELIGIBLE_SCORE;

  let isEligible = false;
  if (input.subcategory === "employment_offer") {
    isEligible = meetsMinimumPoints && input.hasSkEmploymentOffer;
  } else if (isSkEoiSubcategory(input.subcategory)) {
    isEligible = meetsMinimumPoints;
  }

  // Warnings
  if (input.subcategory && !meetsMinimumPoints) {
    warnings.push(
      `Your score is ${totalScore} / ${SK_SINP_MAX_SCORE}. A minimum of ${SK_SINP_MIN_ELIGIBLE_SCORE} points is required to be eligible for the SINP International Skilled Worker category.`
    );
  }

  if (
    input.subcategory === "employment_offer" &&
    !input.hasSkEmploymentOffer
  ) {
    warnings.push(
      "The Employment Offer subcategory requires a valid, high-skilled full-time job offer from a Saskatchewan employer (with SINP Job Approval Letter)."
    );
  }

  // Advisories
  if (isSkEoiSubcategory(input.subcategory) && isEligible) {
    advisories.push(
      "You meet the 60/110 minimum to enter the SINP Expression of Interest (EOI) pool. This same score ranks you in draws — actual invitation cutoffs vary by occupation and draw round."
    );
  }

  if (
    input.firstLanguageMode === "no_test" ||
    firstLang.band === "below_4_or_none"
  ) {
    advisories.push(
      "No qualifying language test (CLB 4+) is entered. Note that Occupations In-Demand and Employment Offer generally require at least CLB 4 (and Saskatchewan Express Entry requires federal Express Entry minimums, typically CLB 7 for FSWP)."
    );
  }

  if (
    input.firstLanguageMode === "test_scores" &&
    input.secondLanguageMode === "test_scores" &&
    input.firstLanguageTestType &&
    input.secondLanguageTestType
  ) {
    const bothEnglish =
      isEnglishLanguageTest(input.firstLanguageTestType) &&
      isEnglishLanguageTest(input.secondLanguageTestType);
    const bothFrench =
      isFrenchLanguageTest(input.firstLanguageTestType) &&
      isFrenchLanguageTest(input.secondLanguageTestType);
    if (bothEnglish || bothFrench) {
      advisories.push(
        "Your first and second language tests appear to be in the same official language. To claim second-language points, the second test must be in the other official language (French if English is first, or English if French is first)."
      );
    }
  }

  if (input.education === "none") {
    advisories.push(
      "Most SINP International Skilled Worker pathways require post-secondary education/training of at least 1 year (or trade certification) with an Educational Credential Assessment (ECA) for foreign credentials."
    );
  }

  if (input.workRecent5 === "0" && input.work6To10 === "less_than_2") {
    advisories.push(
      "SINP International Skilled Worker subcategories generally require at least 1 year of full-time paid skilled work experience related to your occupation within the past 10 years."
    );
  }

  if (isSkEoiSubcategory(input.subcategory) && input.hasCloseRelativeInSk) {
    advisories.push(
      "Your supporting close relative in Saskatchewan must be a Canadian citizen or permanent resident living in Saskatchewan and not currently supporting another family relative (or, if they supported someone previously, that nominee must have settled in Saskatchewan for at least 6 months)."
    );
  }

  return {
    subcategory: input.subcategory,
    totalScore,
    maxScore: SK_SINP_MAX_SCORE,
    meetsMinimumPoints,
    isEligible,
    derivedFirstLanguageBand: firstLang.band,
    derivedSecondLanguageBand:
      input.secondLanguageMode === "not_applicable" ? null : secondLang.band,
    warnings,
    advisories,
    breakdown: {
      education,
      workExperienceRecent5,
      workExperience6To10,
      workExperienceTotal,
      languageFirst,
      languageSecond,
      languageTotal,
      age,
      factor1Total,
      employmentOffer,
      closeRelative,
      pastWorkSk,
      pastStudySk,
      factor2Total,
    },
  };
}
