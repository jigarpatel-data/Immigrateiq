/**
 * Alberta Advantage Immigration Program (AAIP)
 * Worker Expression of Interest (EOI) — 100-Point Assessment Grid
 *
 * Source: Government of Alberta Worker EOI Points Grid PDF
 * (im-worker-stream-expression-of-interest-points-grid.pdf, December 9, 2026)
 */

import {
  scoreToClb,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export const AB_EOI_MAX_SCORE = 100;
export const AB_EOI_HUMAN_CAPITAL_MAX = 69;
export const AB_EOI_ECONOMIC_MAX = 31;

export const AB_EOI_SECTION_MAX = {
  education: 22,
  educationLevel: 12,
  educationLocation: 10,
  language: 13,
  generalLanguage: 10,
  englishLanguage: 10,
  frenchLanguage: 8,
  bilingual: 3,
  workExperience: 21,
  totalWork: 11,
  canadaWork: 10,
  age: 5,
  familyConnection: 8,
  humanCapital: 69,
  albertaJobOffer: 16,
  jobOfferBase: 10,
  jobOfferRuralOrSector: 6,
  jobOfferLocation: 5,
  regulatedOccupation: 10,
  economic: 31,
} as const;

// ─── Official URLs (from Government of Alberta PDF) ──────────────────────────

export const AB_EOI_PDF_URL =
  "https://www.alberta.ca/system/files/im-worker-stream-expression-of-interest-points-grid.pdf";

export const AB_AAIP_OFFICIAL_URL =
  "https://www.alberta.ca/alberta-advantage-immigration-program";

export const IRCC_LANGUAGE_EQUIVALENCY_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements/test-equivalency-charts.html";

export const AB_CALGARY_CMA_URL =
  "https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVD&TVD=1348193&CVD=1348199&CPV=825&CST=01012021&CLV=2&MLV=3";

export const AB_EDMONTON_CMA_URL =
  "https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVD&TVD=1348193&CVD=1348199&CPV=835&CST=01012021&CLV=2&MLV=3";

export const AB_RURAL_RENEWAL_COMMUNITIES_URL =
  "https://www.alberta.ca/aaip-rural-renewal-stream-community-designation#jumplinks-1";

export const AB_REGULATORY_BODIES_PDF_URL =
  "https://www.alberta.ca/system/files/jeti-aaip-regulatory-professional-bodies-weoi-points.pdf";

export const AB_DESIGNATED_TRADES_URL =
  "https://tradesecrets.alberta.ca/trades-in-alberta/";

export const NOC_2021_URL = "https://noc.esdc.gc.ca/";

export const NAICS_2022_URL =
  "https://www23.statcan.gc.ca/imdb/p3VD.pl?Function=getVD&TVD=1369825";

// ─── Education (Max 22 = 12 + 10) ────────────────────────────────────────────

export type AbEoiEducationLevel =
  | "doctorate"
  | "masters"
  | "bachelors"
  | "trades_certificate_diploma"
  | "diploma_certificate"
  | "secondary_or_lower";

export const AB_EOI_EDUCATION_LEVEL_OPTIONS: {
  value: AbEoiEducationLevel;
  label: string;
  points: number;
}[] = [
  { value: "doctorate", label: "Doctorate Degree", points: 12 },
  { value: "masters", label: "Master's Degree", points: 10 },
  { value: "bachelors", label: "Bachelor's Degree", points: 7 },
  {
    value: "trades_certificate_diploma",
    label: "Trades Certificate/Diploma",
    points: 7,
  },
  { value: "diploma_certificate", label: "Diploma/Certificate", points: 4 },
  {
    value: "secondary_or_lower",
    label: "Secondary School and lower",
    points: 0,
  },
];

const AB_EDUCATION_LEVEL_POINTS: Record<AbEoiEducationLevel, number> = {
  doctorate: 12,
  masters: 10,
  bachelors: 7,
  trades_certificate_diploma: 7,
  diploma_certificate: 4,
  secondary_or_lower: 0,
};

export type AbEoiEducationLocation =
  | "alberta"
  | "other_canada"
  | "outside_canada";

export const AB_EOI_EDUCATION_LOCATION_OPTIONS: {
  value: AbEoiEducationLocation;
  label: string;
  points: number;
}[] = [
  { value: "alberta", label: "Completed in Alberta", points: 10 },
  {
    value: "other_canada",
    label: "Other Canadian province or territory",
    points: 6,
  },
  {
    value: "outside_canada",
    label: "Outside Canada",
    points: 0,
  },
];

const AB_EDUCATION_LOCATION_POINTS: Record<AbEoiEducationLocation, number> = {
  alberta: 10,
  other_canada: 6,
  outside_canada: 0,
};

// ─── Language (Max 13 = 10 + 3) ──────────────────────────────────────────────

/** Per-ability CLB/NCLC for AAIP; 3 represents "CLB/NCLC 3 or lower". */
export type AbEoiClbAbility = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type AbEoiLanguageBand =
  | "6_plus"
  | "5"
  | "4"
  | "3_or_lower"
  | "no_test";

export type AbEoiLanguageMode = "clb" | "test_scores" | "no_test";

export type AbEoiLanguageSource = "english" | "french" | "tie" | "none";

export const AB_CLB_ABILITY_OPTIONS: { value: string; label: string }[] = [
  { value: "3", label: "CLB 3 or lower" },
  { value: "4", label: "CLB 4" },
  { value: "5", label: "CLB 5" },
  { value: "6", label: "CLB 6" },
  { value: "7", label: "CLB 7" },
  { value: "8", label: "CLB 8" },
  { value: "9", label: "CLB 9" },
  { value: "10", label: "CLB 10+" },
];

export const AB_NCLC_ABILITY_OPTIONS: { value: string; label: string }[] = [
  { value: "3", label: "NCLC 3 or lower" },
  { value: "4", label: "NCLC 4" },
  { value: "5", label: "NCLC 5" },
  { value: "6", label: "NCLC 6" },
  { value: "7", label: "NCLC 7" },
  { value: "8", label: "NCLC 8" },
  { value: "9", label: "NCLC 9" },
  { value: "10", label: "NCLC 10+" },
];

export const AB_ENGLISH_BAND_POINTS: Record<AbEoiLanguageBand, number> = {
  "6_plus": 10,
  "5": 8,
  "4": 5,
  "3_or_lower": 0,
  no_test: 0,
};

export const AB_FRENCH_BAND_POINTS: Record<AbEoiLanguageBand, number> = {
  "6_plus": 8,
  "5": 5,
  "4": 3,
  "3_or_lower": 0,
  no_test: 0,
};

/**
 * Exact CLB/NCLC 4 minimums for accepted IRCC/AAIP tests.
 * Checked BEFORE delegating to shared clb-conversion.ts (which floors most tests at 4).
 */
const AB_CLB4_MINIMUMS: Record<
  LanguageTestType,
  Record<LanguageModule, number>
> = {
  celpip_g: { listening: 4, reading: 4, writing: 4, speaking: 4 },
  ielts: { listening: 4.5, reading: 3.5, writing: 4.0, speaking: 4.0 },
  pte_core: { listening: 28, reading: 33, writing: 41, speaking: 42 },
  tef_canada: { listening: 306, reading: 306, writing: 268, speaking: 328 },
  tcf_canada: { listening: 331, reading: 342, writing: 4, speaking: 4 },
};

export function scoreToAbClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): AbEoiClbAbility {
  if (!Number.isFinite(score)) return 3;
  const minClb4 = AB_CLB4_MINIMUMS[test][module];
  if (score < minClb4) return 3;
  const clb = scoreToClb(test, module, score);
  return Math.min(10, Math.max(4, Math.floor(clb))) as AbEoiClbAbility;
}

export function clbNumberToAbBand(lowest: number): AbEoiLanguageBand {
  if (lowest >= 6) return "6_plus";
  if (lowest === 5) return "5";
  if (lowest === 4) return "4";
  return "3_or_lower";
}

export function deriveAbLanguageBand(
  reading: number,
  writing: number,
  listening: number,
  speaking: number
): { band: AbEoiLanguageBand; lowest: AbEoiClbAbility } {
  const lowest = Math.min(
    reading,
    writing,
    listening,
    speaking
  ) as AbEoiClbAbility;
  return { band: clbNumberToAbBand(lowest), lowest };
}

export function convertAbModuleScoresToClb(
  test: LanguageTestType,
  scores: {
    reading: number;
    writing: number;
    listening: number;
    speaking: number;
  }
): {
  reading: AbEoiClbAbility;
  writing: AbEoiClbAbility;
  listening: AbEoiClbAbility;
  speaking: AbEoiClbAbility;
  lowest: AbEoiClbAbility;
  band: AbEoiLanguageBand;
} {
  const reading = scoreToAbClb(test, "reading", scores.reading);
  const writing = scoreToAbClb(test, "writing", scores.writing);
  const listening = scoreToAbClb(test, "listening", scores.listening);
  const speaking = scoreToAbClb(test, "speaking", scores.speaking);
  const lowest = Math.min(
    reading,
    writing,
    listening,
    speaking
  ) as AbEoiClbAbility;
  return {
    reading,
    writing,
    listening,
    speaking,
    lowest,
    band: clbNumberToAbBand(lowest),
  };
}

export function abLanguageBandLabel(
  band: AbEoiLanguageBand | "" | null,
  lang: "english" | "french"
): string {
  const prefix = lang === "french" ? "NCLC" : "CLB";
  switch (band) {
    case "6_plus":
      return `${prefix} 6+`;
    case "5":
      return `${prefix} 5`;
    case "4":
      return `${prefix} 4`;
    case "3_or_lower":
      return `${prefix} 3 or lower`;
    case "no_test":
      return "No test";
    default:
      return "—";
  }
}

// ─── Work Experience (Max 21 = 11 + 10) ──────────────────────────────────────

export type AbEoiTotalWork = "12_or_more" | "6_to_11" | "less_than_6";

export const AB_EOI_TOTAL_WORK_OPTIONS: {
  value: AbEoiTotalWork;
  label: string;
  points: number;
}[] = [
  { value: "12_or_more", label: "12+ months", points: 11 },
  { value: "6_to_11", label: "6–11 months", points: 7 },
  { value: "less_than_6", label: "Less than 6 months", points: 3 },
];

const AB_TOTAL_WORK_POINTS: Record<AbEoiTotalWork, number> = {
  "12_or_more": 11,
  "6_to_11": 7,
  less_than_6: 3,
};

export type AbEoiCanadaWork =
  | "alberta_6_plus"
  | "other_canada_6_plus"
  | "none_or_less_than_6";

export const AB_EOI_CANADA_WORK_OPTIONS: {
  value: AbEoiCanadaWork;
  label: string;
  points: number;
}[] = [
  {
    value: "alberta_6_plus",
    label: "6+ months in Alberta",
    points: 10,
  },
  {
    value: "other_canada_6_plus",
    label: "6+ months in another province/territory",
    points: 6,
  },
  {
    value: "none_or_less_than_6",
    label: "Less than 6 months / None",
    points: 0,
  },
];

const AB_CANADA_WORK_POINTS: Record<AbEoiCanadaWork, number> = {
  alberta_6_plus: 10,
  other_canada_6_plus: 6,
  none_or_less_than_6: 0,
};

// ─── Age (Max 5) ─────────────────────────────────────────────────────────────

export type AbEoiAgeBracket = "18_to_20" | "21_to_34" | "35_to_49" | "50_plus";

export const AB_EOI_AGE_OPTIONS: {
  value: AbEoiAgeBracket;
  label: string;
  points: number;
}[] = [
  { value: "18_to_20", label: "18–20 years", points: 3 },
  { value: "21_to_34", label: "21–34 years", points: 5 },
  { value: "35_to_49", label: "35–49 years", points: 4 },
  { value: "50_plus", label: "50 years and older", points: 3 },
];

const AB_AGE_POINTS: Record<AbEoiAgeBracket, number> = {
  "18_to_20": 3,
  "21_to_34": 5,
  "35_to_49": 4,
  "50_plus": 3,
};

// ─── Economic Factors (Max 31 = 16 + 5 + 10) ─────────────────────────────────

export type AbEoiJobOfferRuralOrSector =
  | "none"
  | "rural_renewal_endorsement"
  | "tourism_hospitality"
  | "law_enforcement_aacp";

export const AB_EOI_JOB_OFFER_RURAL_OR_SECTOR_OPTIONS: {
  value: AbEoiJobOfferRuralOrSector;
  label: string;
  points: number;
}[] = [
  { value: "none", label: "None", points: 0 },
  {
    value: "rural_renewal_endorsement",
    label: "Rural Renewal Stream community endorsement",
    points: 6,
  },
  {
    value: "tourism_hospitality",
    label: "Tourism & Hospitality employer (sector association member)",
    points: 6,
  },
  {
    value: "law_enforcement_aacp",
    label: "Law enforcement employer (AACP member)",
    points: 6,
  },
];

const AB_JOB_OFFER_RURAL_OR_SECTOR_POINTS: Record<
  AbEoiJobOfferRuralOrSector,
  number
> = {
  none: 0,
  rural_renewal_endorsement: 6,
  tourism_hospitality: 6,
  law_enforcement_aacp: 6,
};

export type AbEoiJobOfferLocation =
  | "calgary_cma"
  | "edmonton_cma"
  | "rural_renewal_community"
  | "other_alberta";

export const AB_EOI_JOB_OFFER_LOCATION_OPTIONS: {
  value: AbEoiJobOfferLocation;
  label: string;
  points: number;
}[] = [
  {
    value: "calgary_cma",
    label: "Calgary CMA",
    points: 0,
  },
  {
    value: "edmonton_cma",
    label: "Edmonton CMA",
    points: 0,
  },
  {
    value: "rural_renewal_community",
    label: "Rural Renewal Stream designated community",
    points: 5,
  },
  {
    value: "other_alberta",
    label: "Other Alberta community (outside Calgary/Edmonton CMAs)",
    points: 5,
  },
];

const AB_JOB_OFFER_LOCATION_POINTS: Record<AbEoiJobOfferLocation, number> = {
  calgary_cma: 0,
  edmonton_cma: 0,
  rural_renewal_community: 5,
  other_alberta: 5,
};

// ─── Input / Output Types ────────────────────────────────────────────────────

export type AlbertaEoiInput = {
  // Human Capital Factors (max 69)
  educationLevel: AbEoiEducationLevel | "";
  educationLocation: AbEoiEducationLocation | "";

  englishMode: AbEoiLanguageMode | "";
  englishTestType?: LanguageTestType | "";
  englishClbReading: AbEoiClbAbility | "";
  englishClbWriting: AbEoiClbAbility | "";
  englishClbListening: AbEoiClbAbility | "";
  englishClbSpeaking: AbEoiClbAbility | "";

  frenchMode: AbEoiLanguageMode | "";
  frenchTestType?: LanguageTestType | "";
  frenchClbReading: AbEoiClbAbility | "";
  frenchClbWriting: AbEoiClbAbility | "";
  frenchClbListening: AbEoiClbAbility | "";
  frenchClbSpeaking: AbEoiClbAbility | "";

  totalWorkExperience: AbEoiTotalWork | "";
  canadianWorkExperience: AbEoiCanadaWork | "";

  age: AbEoiAgeBracket | "";

  hasFamilyInAlberta: boolean;

  // Economic Factors (max 31)
  hasAlbertaJobOffer: boolean;
  jobOfferRuralOrSector: AbEoiJobOfferRuralOrSector | "";
  jobOfferLocation: AbEoiJobOfferLocation | "";
  hasRegulatedOccupationCert: boolean;
};

export type AlbertaEoiBreakdown = {
  educationLevel: number;
  educationLocation: number;
  educationTotal: number;

  englishPoints: number;
  frenchPoints: number;
  generalLanguage: number;
  generalLanguageSource: AbEoiLanguageSource;
  bilingual: number;
  languageTotal: number;

  totalWork: number;
  canadaWork: number;
  workExperienceTotal: number;

  age: number;
  familyConnection: number;
  humanCapitalTotal: number;

  jobOfferBase: number;
  jobOfferRuralOrSector: number;
  albertaJobOfferTotal: number;
  jobOfferLocation: number;
  regulatedOccupation: number;
  economicTotal: number;
};

export type AlbertaEoiOutput = {
  totalScore: number;
  maxScore: number;
  meetsLanguageMinimum: boolean;
  derivedEnglishBand: AbEoiLanguageBand | null;
  derivedFrenchBand: AbEoiLanguageBand | null;
  warnings: string[];
  advisories: string[];
  breakdown: AlbertaEoiBreakdown;
};

// ─── Language Resolvers ──────────────────────────────────────────────────────

export function resolveAbEnglishPoints(
  input: Pick<
    AlbertaEoiInput,
    | "englishMode"
    | "englishClbReading"
    | "englishClbWriting"
    | "englishClbListening"
    | "englishClbSpeaking"
  >
): {
  band: AbEoiLanguageBand | null;
  points: number;
  meetsMinClb4: boolean;
  hasAllBands: boolean;
} {
  if (input.englishMode === "no_test") {
    return {
      band: "no_test",
      points: 0,
      meetsMinClb4: false,
      hasAllBands: true,
    };
  }
  if (input.englishMode !== "clb" && input.englishMode !== "test_scores") {
    return {
      band: null,
      points: 0,
      meetsMinClb4: false,
      hasAllBands: false,
    };
  }

  const {
    englishClbReading,
    englishClbWriting,
    englishClbListening,
    englishClbSpeaking,
  } = input;
  const hasAllBands =
    typeof englishClbReading === "number" &&
    typeof englishClbWriting === "number" &&
    typeof englishClbListening === "number" &&
    typeof englishClbSpeaking === "number";

  if (!hasAllBands) {
    return {
      band: null,
      points: 0,
      meetsMinClb4: false,
      hasAllBands: false,
    };
  }

  const { band, lowest } = deriveAbLanguageBand(
    englishClbReading,
    englishClbWriting,
    englishClbListening,
    englishClbSpeaking
  );

  return {
    band,
    points: AB_ENGLISH_BAND_POINTS[band],
    meetsMinClb4: lowest >= 4,
    hasAllBands: true,
  };
}

export function resolveAbFrenchPoints(
  input: Pick<
    AlbertaEoiInput,
    | "frenchMode"
    | "frenchClbReading"
    | "frenchClbWriting"
    | "frenchClbListening"
    | "frenchClbSpeaking"
  >
): {
  band: AbEoiLanguageBand | null;
  points: number;
  meetsMinNclc4: boolean;
  hasAllBands: boolean;
} {
  if (input.frenchMode === "no_test") {
    return {
      band: "no_test",
      points: 0,
      meetsMinNclc4: false,
      hasAllBands: true,
    };
  }
  if (input.frenchMode !== "clb" && input.frenchMode !== "test_scores") {
    return {
      band: null,
      points: 0,
      meetsMinNclc4: false,
      hasAllBands: false,
    };
  }

  const {
    frenchClbReading,
    frenchClbWriting,
    frenchClbListening,
    frenchClbSpeaking,
  } = input;
  const hasAllBands =
    typeof frenchClbReading === "number" &&
    typeof frenchClbWriting === "number" &&
    typeof frenchClbListening === "number" &&
    typeof frenchClbSpeaking === "number";

  if (!hasAllBands) {
    return {
      band: null,
      points: 0,
      meetsMinNclc4: false,
      hasAllBands: false,
    };
  }

  const { band, lowest } = deriveAbLanguageBand(
    frenchClbReading,
    frenchClbWriting,
    frenchClbListening,
    frenchClbSpeaking
  );

  return {
    band,
    points: AB_FRENCH_BAND_POINTS[band],
    meetsMinNclc4: lowest >= 4,
    hasAllBands: true,
  };
}

// ─── Main Calculator ─────────────────────────────────────────────────────────

export function calculateAlbertaEoi(input: AlbertaEoiInput): AlbertaEoiOutput {
  const warnings: string[] = [];
  const advisories: string[] = [];

  // Part 1: Human Capital Factors (Max 69)
  const educationLevel = input.educationLevel
    ? AB_EDUCATION_LEVEL_POINTS[input.educationLevel]
    : 0;
  const educationLocation = input.educationLocation
    ? AB_EDUCATION_LOCATION_POINTS[input.educationLocation]
    : 0;
  const educationTotal = Math.min(
    AB_EOI_SECTION_MAX.education,
    educationLevel + educationLocation
  );

  const english = resolveAbEnglishPoints(input);
  const french = resolveAbFrenchPoints(input);
  const englishPoints = english.points;
  const frenchPoints = french.points;

  const generalLanguage = Math.min(
    AB_EOI_SECTION_MAX.generalLanguage,
    Math.max(englishPoints, frenchPoints)
  );
  let generalLanguageSource: AbEoiLanguageSource = "none";
  if (englishPoints > 0 || frenchPoints > 0) {
    if (englishPoints === frenchPoints) {
      generalLanguageSource = "tie";
    } else if (englishPoints > frenchPoints) {
      generalLanguageSource = "english";
    } else {
      generalLanguageSource = "french";
    }
  }

  const meetsLanguageMinimum = english.meetsMinClb4 || french.meetsMinNclc4;
  const bilingual =
    english.meetsMinClb4 && french.meetsMinNclc4
      ? AB_EOI_SECTION_MAX.bilingual
      : 0;
  const languageTotal = Math.min(
    AB_EOI_SECTION_MAX.language,
    generalLanguage + bilingual
  );

  const totalWork = input.totalWorkExperience
    ? AB_TOTAL_WORK_POINTS[input.totalWorkExperience]
    : 0;
  const canadaWork = input.canadianWorkExperience
    ? AB_CANADA_WORK_POINTS[input.canadianWorkExperience]
    : 0;
  const workExperienceTotal = Math.min(
    AB_EOI_SECTION_MAX.workExperience,
    totalWork + canadaWork
  );

  const age = input.age ? AB_AGE_POINTS[input.age] : 0;
  const familyConnection = input.hasFamilyInAlberta
    ? AB_EOI_SECTION_MAX.familyConnection
    : 0;

  const humanCapitalTotal = Math.min(
    AB_EOI_HUMAN_CAPITAL_MAX,
    educationTotal + languageTotal + workExperienceTotal + age + familyConnection
  );

  // Part 2: Economic Factors (Max 31 — all require an Alberta job offer)
  let jobOfferBase = 0;
  let jobOfferRuralOrSector = 0;
  let albertaJobOfferTotal = 0;
  let jobOfferLocation = 0;
  let regulatedOccupation = 0;
  let economicTotal = 0;

  if (input.hasAlbertaJobOffer) {
    jobOfferBase = AB_EOI_SECTION_MAX.jobOfferBase;
    jobOfferRuralOrSector = input.jobOfferRuralOrSector
      ? AB_JOB_OFFER_RURAL_OR_SECTOR_POINTS[input.jobOfferRuralOrSector]
      : 0;
    albertaJobOfferTotal = Math.min(
      AB_EOI_SECTION_MAX.albertaJobOffer,
      jobOfferBase + jobOfferRuralOrSector
    );
    jobOfferLocation = input.jobOfferLocation
      ? AB_JOB_OFFER_LOCATION_POINTS[input.jobOfferLocation]
      : 0;
    regulatedOccupation = input.hasRegulatedOccupationCert
      ? AB_EOI_SECTION_MAX.regulatedOccupation
      : 0;
    economicTotal = Math.min(
      AB_EOI_ECONOMIC_MAX,
      albertaJobOfferTotal + jobOfferLocation + regulatedOccupation
    );
  }

  const totalScore = humanCapitalTotal + economicTotal;

  // Warnings
  if (!meetsLanguageMinimum) {
    warnings.push(
      "Requires at least CLB 4 (English) or NCLC 4 (French) across all 4 skills to submit an EOI."
    );
  }

  // Advisories
  if (
    input.totalWorkExperience === "less_than_6" &&
    (input.canadianWorkExperience === "alberta_6_plus" ||
      input.canadianWorkExperience === "other_canada_6_plus")
  ) {
    advisories.push(
      "Total work experience is under 6 months, but Canadian work experience is 6+ months — please verify."
    );
  }

  if (
    input.hasAlbertaJobOffer &&
    input.jobOfferRuralOrSector === "rural_renewal_endorsement" &&
    (input.jobOfferLocation === "calgary_cma" ||
      input.jobOfferLocation === "edmonton_cma")
  ) {
    advisories.push(
      "Rural Renewal communities are outside Calgary and Edmonton CMAs — verify your job location."
    );
  }

  if (
    input.educationLevel === "secondary_or_lower" &&
    (input.educationLocation === "alberta" ||
      input.educationLocation === "other_canada")
  ) {
    advisories.push(
      "Check your target AAIP stream to confirm minimum education requirements."
    );
  }

  if (!input.hasAlbertaJobOffer) {
    advisories.push(
      "Most AAIP worker streams require a job offer; some Express Entry draws may not."
    );
  }

  return {
    totalScore,
    maxScore: AB_EOI_MAX_SCORE,
    meetsLanguageMinimum,
    derivedEnglishBand: english.band,
    derivedFrenchBand: french.band,
    warnings,
    advisories,
    breakdown: {
      educationLevel,
      educationLocation,
      educationTotal,
      englishPoints,
      frenchPoints,
      generalLanguage,
      generalLanguageSource,
      bilingual,
      languageTotal,
      totalWork,
      canadaWork,
      workExperienceTotal,
      age,
      familyConnection,
      humanCapitalTotal,
      jobOfferBase,
      jobOfferRuralOrSector,
      albertaJobOfferTotal,
      jobOfferLocation,
      regulatedOccupation,
      economicTotal,
    },
  };
}
