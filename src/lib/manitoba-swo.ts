/**
 * Manitoba Provincial Nominee Program (MPNP) — Skilled Worker Overseas (SWO)
 * 100-Point Eligibility Assessment Grid
 * Source: https://immigratemanitoba.com/mpnp/skilled-worker/swo/eligibility/#points
 *
 * Note: This 100-point grid assesses baseline eligibility to submit an Expression
 * of Interest (EOI). Eligible candidates are then ranked in the EOI pool on a
 * separate 1,000-point MPNP EOI Ranking System.
 */

import {
  scoreToClb,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export const MB_SWO_MAX_SCORE = 100;
export const MB_SWO_MIN_PASSING_SCORE = 60;

export const MB_SWO_SECTION_MAX = {
  language: 25,
  age: 10,
  workExperience: 15,
  education: 25,
  adaptability: 25,
} as const;

export const MB_SWO_OFFICIAL_URL =
  "https://immigratemanitoba.com/mpnp/skilled-worker/swo/eligibility/#points";

// ─── Factor 1: Language Proficiency (max 25) ─────────────────────────────────

/** Per-ability CLB/NCLC for MPNP SWO; 3 represents "CLB 3 or lower". */
export type MbClbAbility = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type MbLanguageMode = "clb" | "test_scores" | "native_speaker" | "no_test";

export type MbLanguageBand =
  | "8_plus"
  | "7"
  | "6"
  | "5"
  | "4"
  | "below_4_or_none";

export const MB_CLB_ABILITY_OPTIONS: { value: string; label: string }[] = [
  { value: "3", label: "CLB 3 or lower" },
  { value: "4", label: "CLB 4" },
  { value: "5", label: "CLB 5" },
  { value: "6", label: "CLB 6" },
  { value: "7", label: "CLB 7" },
  { value: "8", label: "CLB 8" },
  { value: "9", label: "CLB 9" },
  { value: "10", label: "CLB 10+" },
];

export const MB_FIRST_LANGUAGE_BAND_POINTS: Record<MbLanguageBand, number> = {
  "8_plus": 20,
  "7": 18,
  "6": 16,
  "5": 14,
  "4": 12,
  below_4_or_none: 0,
};

/**
 * Exact CLB/NCLC 4 minimums for accepted MPNP tests.
 * Checked before delegating to shared clb-conversion.ts (which clamps most tests to floor=4).
 */
const MB_CLB4_MINIMUMS: Record<LanguageTestType, Record<LanguageModule, number>> = {
  celpip_g: { listening: 4, reading: 4, writing: 4, speaking: 4 },
  ielts: { listening: 4.5, reading: 3.5, writing: 4.0, speaking: 4.0 },
  pte_core: { listening: 28, reading: 33, writing: 41, speaking: 42 },
  tef_canada: { listening: 306, reading: 306, writing: 268, speaking: 328 },
  tcf_canada: { listening: 331, reading: 342, writing: 4, speaking: 4 },
};

export function scoreToMbClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): MbClbAbility {
  if (!Number.isFinite(score)) return 3;
  const minClb4 = MB_CLB4_MINIMUMS[test][module];
  if (score < minClb4) return 3;
  const clb = scoreToClb(test, module, score);
  return Math.min(10, Math.max(4, Math.floor(clb))) as MbClbAbility;
}

export function clbNumberToMbBand(lowest: number): MbLanguageBand {
  if (lowest >= 8) return "8_plus";
  if (lowest === 7) return "7";
  if (lowest === 6) return "6";
  if (lowest === 5) return "5";
  if (lowest === 4) return "4";
  return "below_4_or_none";
}

export function convertMbModuleScoresToClb(
  test: LanguageTestType,
  scores: {
    reading: number;
    writing: number;
    listening: number;
    speaking: number;
  }
): {
  reading: MbClbAbility;
  writing: MbClbAbility;
  listening: MbClbAbility;
  speaking: MbClbAbility;
  lowest: MbClbAbility;
  band: MbLanguageBand;
} {
  const reading = scoreToMbClb(test, "reading", scores.reading);
  const writing = scoreToMbClb(test, "writing", scores.writing);
  const listening = scoreToMbClb(test, "listening", scores.listening);
  const speaking = scoreToMbClb(test, "speaking", scores.speaking);
  const lowest = Math.min(reading, writing, listening, speaking) as MbClbAbility;
  return {
    reading,
    writing,
    listening,
    speaking,
    lowest,
    band: clbNumberToMbBand(lowest),
  };
}

export function deriveMbLanguageBand(
  reading: number,
  writing: number,
  listening: number,
  speaking: number
): { band: MbLanguageBand; lowest: MbClbAbility } {
  const lowest = Math.min(reading, writing, listening, speaking) as MbClbAbility;
  return { band: clbNumberToMbBand(lowest), lowest };
}

export function mbLanguageBandLabel(band: MbLanguageBand | "" | null): string {
  switch (band) {
    case "8_plus":
      return "CLB 8+ / Native speaker";
    case "7":
      return "CLB 7";
    case "6":
      return "CLB 6";
    case "5":
      return "CLB 5";
    case "4":
      return "CLB 4";
    case "below_4_or_none":
      return "CLB 3 or lower / No test";
    default:
      return "—";
  }
}

export function resolveMbLanguageBand(input: Pick<
  ManitobaSwoInput,
  | "languageMode"
  | "clbReading"
  | "clbWriting"
  | "clbListening"
  | "clbSpeaking"
  | "languageBand"
>): {
  band: MbLanguageBand | "";
  lowest: number | null;
} {
  if (input.languageMode === "native_speaker") {
    return { band: "8_plus", lowest: null };
  }
  if (input.languageMode === "no_test") {
    return { band: "below_4_or_none", lowest: null };
  }
  const { clbReading, clbWriting, clbListening, clbSpeaking } = input;
  if (
    typeof clbReading === "number" &&
    typeof clbWriting === "number" &&
    typeof clbListening === "number" &&
    typeof clbSpeaking === "number"
  ) {
    const derived = deriveMbLanguageBand(
      clbReading,
      clbWriting,
      clbListening,
      clbSpeaking
    );
    return { band: derived.band, lowest: derived.lowest };
  }
  return { band: input.languageBand || "", lowest: null };
}

export function canClaimSecondLanguageBonus(
  band: MbLanguageBand | "" | null
): boolean {
  return band !== null && band !== "" && band !== "below_4_or_none";
}

// ─── Factor 2: Age (max 10) ──────────────────────────────────────────────────

export type MbAgeBracket =
  | "under_18"
  | "18"
  | "19"
  | "20"
  | "21_to_45"
  | "46"
  | "47"
  | "48"
  | "49"
  | "50_plus";

export const MB_AGE_OPTIONS: {
  value: MbAgeBracket;
  label: string;
  points: number;
}[] = [
  { value: "under_18", label: "Under 18 years", points: 0 },
  { value: "18", label: "18 years", points: 4 },
  { value: "19", label: "19 years", points: 6 },
  { value: "20", label: "20 years", points: 8 },
  { value: "21_to_45", label: "21 to 45 years", points: 10 },
  { value: "46", label: "46 years", points: 8 },
  { value: "47", label: "47 years", points: 6 },
  { value: "48", label: "48 years", points: 4 },
  { value: "49", label: "49 years", points: 2 },
  { value: "50_plus", label: "50 years or older", points: 0 },
];

const AGE_POINTS: Record<MbAgeBracket, number> = {
  under_18: 0,
  "18": 4,
  "19": 6,
  "20": 8,
  "21_to_45": 10,
  "46": 8,
  "47": 6,
  "48": 4,
  "49": 2,
  "50_plus": 0,
};

// ─── Factor 3: Work Experience (max 15) ──────────────────────────────────────

export type MbWorkExperienceLevel =
  | "less_than_1"
  | "1"
  | "2"
  | "3"
  | "4_plus";

export const MB_WORK_EXPERIENCE_OPTIONS: {
  value: MbWorkExperienceLevel;
  label: string;
  points: number;
}[] = [
  { value: "less_than_1", label: "Less than 1 year", points: 0 },
  { value: "1", label: "1 year", points: 8 },
  { value: "2", label: "2 years", points: 10 },
  { value: "3", label: "3 years", points: 12 },
  { value: "4_plus", label: "4 years or more", points: 15 },
];

const WORK_EXPERIENCE_POINTS: Record<MbWorkExperienceLevel, number> = {
  less_than_1: 0,
  "1": 8,
  "2": 10,
  "3": 12,
  "4_plus": 15,
};

// ─── Factor 4: Education (max 25) ────────────────────────────────────────────

export type MbEducationLevel =
  | "masters_or_doctorate"
  | "two_post_secondary_2_plus"
  | "one_post_secondary_2_plus"
  | "one_year_post_secondary"
  | "trade_certificate"
  | "none";

export const MB_EDUCATION_OPTIONS: {
  value: MbEducationLevel;
  label: string;
  points: number;
}[] = [
  {
    value: "masters_or_doctorate",
    label: "Master's degree or doctorate",
    points: 25,
  },
  {
    value: "two_post_secondary_2_plus",
    label: "Two post-secondary programs of at least 2 years each",
    points: 23,
  },
  {
    value: "one_post_secondary_2_plus",
    label: "One post-secondary program of 2 years or longer",
    points: 20,
  },
  {
    value: "one_year_post_secondary",
    label: "One 1-year post-secondary program",
    points: 14,
  },
  {
    value: "trade_certificate",
    label: "Trade certificate",
    points: 14,
  },
  {
    value: "none",
    label: "No formal post-secondary education",
    points: 0,
  },
];

const EDUCATION_POINTS: Record<MbEducationLevel, number> = {
  masters_or_doctorate: 25,
  two_post_secondary_2_plus: 23,
  one_post_secondary_2_plus: 20,
  one_year_post_secondary: 14,
  trade_certificate: 14,
  none: 0,
};

// ─── Factor 5: Adaptability — Connection to Manitoba (max 25) ────────────────

export type MbConnectionPathway =
  | "Manitoba Support"
  | "Manitoba Experience"
  | "Manitoba Invitation"
  | "None";

export type MbConnectionType =
  | "close_relative"
  | "strategic_recruitment"
  | "previous_work_mb"
  | "completed_edu_mb_2_plus"
  | "completed_edu_mb_1_year"
  | "friend_or_distant_relative"
  | "none";

export const MB_CONNECTION_OPTIONS: {
  value: MbConnectionType;
  label: string;
  pathway: MbConnectionPathway;
  points: number;
  description: string;
}[] = [
  {
    value: "close_relative",
    label: "Close relative in Manitoba",
    pathway: "Manitoba Support",
    points: 20,
    description:
      "Canadian citizen or PR living continuously in MB for 1+ year (parent, child, sibling, grandparent, aunt, uncle, niece, nephew, or grandchild).",
  },
  {
    value: "strategic_recruitment",
    label: "Invitation to Apply (Strategic Recruitment Initiative)",
    pathway: "Manitoba Invitation",
    points: 20,
    description:
      "Direct Invitation to Apply from the MPNP following a recruitment mission or exploratory visit.",
  },
  {
    value: "previous_work_mb",
    label: "Previous work experience in Manitoba",
    pathway: "Manitoba Experience",
    points: 12,
    description:
      "At least 6 consecutive months of authorized full-time work in Manitoba.",
  },
  {
    value: "completed_edu_mb_2_plus",
    label: "Completed post-secondary program in MB (2+ years)",
    pathway: "Manitoba Experience",
    points: 12,
    description:
      "Graduated from an authorized post-secondary program of 2 years or more in Manitoba.",
  },
  {
    value: "completed_edu_mb_1_year",
    label: "Completed post-secondary program in MB (1 year)",
    pathway: "Manitoba Experience",
    points: 10,
    description:
      "Graduated from an authorized post-secondary program of at least 1 academic year in Manitoba.",
  },
  {
    value: "friend_or_distant_relative",
    label: "Friend or distant relative in Manitoba",
    pathway: "Manitoba Support",
    points: 10,
    description:
      "Canadian citizen or PR living continuously in MB for 1+ year who is not currently supporting another applicant.",
  },
  {
    value: "none",
    label: "No established connection to Manitoba",
    pathway: "None",
    points: 0,
    description:
      "Without a recognized connection to Manitoba, you are not eligible to apply under Skilled Worker Overseas.",
  },
];

const CONNECTION_POINTS: Record<MbConnectionType, number> = {
  close_relative: 20,
  strategic_recruitment: 20,
  previous_work_mb: 12,
  completed_edu_mb_2_plus: 12,
  completed_edu_mb_1_year: 10,
  friend_or_distant_relative: 10,
  none: 0,
};

export function hasEligibleManitobaConnection(
  connection: MbConnectionType | ""
): boolean {
  return connection !== "" && connection !== "none";
}

// ─── Input / Output Types & Main Calculation ─────────────────────────────────

export type ManitobaSwoInput = {
  // Factor 1: Language proficiency
  languageMode: MbLanguageMode | "";
  clbReading: MbClbAbility | "";
  clbWriting: MbClbAbility | "";
  clbListening: MbClbAbility | "";
  clbSpeaking: MbClbAbility | "";
  languageBand: MbLanguageBand | "";
  hasSecondOfficialLanguageClb5: boolean;

  // Factor 2: Age
  age: MbAgeBracket | "";

  // Factor 3: Work experience
  workExperience: MbWorkExperienceLevel | "";

  // Factor 4: Education
  education: MbEducationLevel | "";

  // Factor 5: Adaptability / Connection to Manitoba
  manitobaConnection: MbConnectionType | "";
  hasRegionalConnectionOutsideWinnipeg: boolean;
};

export type ManitobaSwoBreakdown = {
  languageFirst: number;
  languageSecond: number;
  languageTotal: number;

  ageTotal: number;

  workExperienceTotal: number;

  educationTotal: number;

  adaptabilityConnection: number;
  adaptabilityRegional: number;
  adaptabilityTotal: number;
};

export type ManitobaSwoOutput = {
  totalScore: number;
  maxScore: number;
  minPassingScore: number;
  meetsMinimumPoints: boolean;
  hasManitobaConnection: boolean;
  isEligible: boolean;
  derivedClbBand: MbLanguageBand | null;
  lowestClb: number | null;
  ineligibilityReasons: string[];
  advisories: string[];
  breakdown: ManitobaSwoBreakdown;
};

export function calculateManitobaSwo(input: ManitobaSwoInput): ManitobaSwoOutput {
  // Factor 1: Language Proficiency (max 25)
  const resolvedLang = resolveMbLanguageBand(input);
  const languageFirst =
    (resolvedLang.band && MB_FIRST_LANGUAGE_BAND_POINTS[resolvedLang.band]) || 0;
  const languageSecond =
    input.hasSecondOfficialLanguageClb5 &&
    canClaimSecondLanguageBonus(resolvedLang.band)
      ? 5
      : 0;
  const languageTotal = Math.min(
    MB_SWO_SECTION_MAX.language,
    languageFirst + languageSecond
  );

  // Factor 2: Age (max 10)
  const ageTotal = (input.age && AGE_POINTS[input.age]) || 0;

  // Factor 3: Work Experience (max 15)
  const workExperienceTotal =
    (input.workExperience && WORK_EXPERIENCE_POINTS[input.workExperience]) || 0;

  // Factor 4: Education (max 25)
  const educationTotal =
    (input.education && EDUCATION_POINTS[input.education]) || 0;

  // Factor 5: Adaptability (max 25)
  const hasConnection = hasEligibleManitobaConnection(input.manitobaConnection);
  const adaptabilityConnection =
    (input.manitobaConnection && CONNECTION_POINTS[input.manitobaConnection]) || 0;
  const adaptabilityRegional =
    hasConnection && input.hasRegionalConnectionOutsideWinnipeg ? 5 : 0;
  const adaptabilityTotal = Math.min(
    MB_SWO_SECTION_MAX.adaptability,
    adaptabilityConnection + adaptabilityRegional
  );

  const totalScore = Math.min(
    MB_SWO_MAX_SCORE,
    languageTotal +
      ageTotal +
      workExperienceTotal +
      educationTotal +
      adaptabilityTotal
  );

  const meetsMinimumPoints = totalScore >= MB_SWO_MIN_PASSING_SCORE;
  const isEligible = meetsMinimumPoints && hasConnection;

  const ineligibilityReasons: string[] = [];
  if (!hasConnection) {
    ineligibilityReasons.push(
      "An established connection to Manitoba is mandatory for Skilled Worker Overseas. Without a qualifying connection, you are ineligible regardless of your total points."
    );
  }
  if (!meetsMinimumPoints) {
    ineligibilityReasons.push(
      `Minimum score of ${MB_SWO_MIN_PASSING_SCORE} points required. Your current total is ${totalScore} / ${MB_SWO_MAX_SCORE} (${MB_SWO_MIN_PASSING_SCORE - totalScore} more point${MB_SWO_MIN_PASSING_SCORE - totalScore === 1 ? "" : "s"} needed).`
    );
  }

  const advisories: string[] = [
    "This 100-point grid checks baseline SWO eligibility only. Eligible candidates who submit an Expression of Interest (EOI) are ranked on a separate 1,000-point MPNP EOI Ranking System to receive Letters of Advice to Apply (LAAs).",
    "You must also demonstrate sufficient settlement funds and meet provincial licensing/certification requirements if your occupation is regulated in Manitoba.",
  ];

  if (input.age === "under_18") {
    advisories.push(
      "Applicants under 18 years of age receive 0 points for Age and generally must be at least 18 to submit an MPNP application."
    );
  }

  if (resolvedLang.band === "below_4_or_none") {
    advisories.push(
      "Applicants in lower-skilled occupations (TEER 4 or 5) must submit valid language test results showing at least CLB/NCLC 4 in all four abilities to qualify."
    );
  }

  if (input.manitobaConnection === "friend_or_distant_relative") {
    advisories.push(
      "A friend or distant relative supporting your SWO application cannot currently be supporting another MPNP or immigration applicant."
    );
  }

  if (hasConnection && input.hasRegionalConnectionOutsideWinnipeg) {
    advisories.push(
      "To claim the +5 Regional Immigration points, you must demonstrate a genuine connection and intent to permanently settle in a Manitoba community outside of Winnipeg."
    );
  }

  return {
    totalScore,
    maxScore: MB_SWO_MAX_SCORE,
    minPassingScore: MB_SWO_MIN_PASSING_SCORE,
    meetsMinimumPoints,
    hasManitobaConnection: hasConnection,
    isEligible,
    derivedClbBand: resolvedLang.band || null,
    lowestClb: resolvedLang.lowest,
    ineligibilityReasons,
    advisories,
    breakdown: {
      languageFirst,
      languageSecond,
      languageTotal,
      ageTotal,
      workExperienceTotal,
      educationTotal,
      adaptabilityConnection,
      adaptabilityRegional,
      adaptabilityTotal,
    },
  };
}
