/**
 * Manitoba Provincial Nominee Program (MPNP) — Expression of Interest (EOI)
 * 1,000-Point Ranking Points Grid
 * Source: https://immigratemanitoba.com/mpnp/apply/eoi/#ranking
 *
 * Note: This 1,000-point grid ranks eligible candidates inside the MPNP EOI pool
 * to issue Letters of Advice to Apply (LAAs). It is separate from the 100-point
 * Skilled Worker Overseas (SWO) baseline eligibility grid.
 */

import type {
  LanguageModule,
  LanguageTestType,
} from "@/lib/clb-conversion";
import {
  MB_CLB_ABILITY_OPTIONS,
  MB_SWO_MAX_SCORE,
  MB_SWO_MIN_PASSING_SCORE,
  MB_SWO_OFFICIAL_URL,
  MB_SWO_SECTION_MAX,
  calculateManitobaSwo,
  clbNumberToMbBand,
  mbLanguageBandLabel,
  scoreToMbClb,
  type ManitobaSwoOutput,
  type MbAgeBracket,
  type MbClbAbility,
  type MbConnectionType,
  type MbEducationLevel,
  type MbWorkExperienceLevel,
} from "@/lib/manitoba-swo";

export {
  MB_CLB_ABILITY_OPTIONS,
  MB_SWO_MAX_SCORE,
  MB_SWO_MIN_PASSING_SCORE,
  MB_SWO_OFFICIAL_URL,
  MB_SWO_SECTION_MAX,
  clbNumberToMbBand,
  mbLanguageBandLabel,
  type ManitobaSwoOutput,
  type MbAgeBracket,
  type MbClbAbility,
  type MbWorkExperienceLevel,
};

// ─── Unified Pathway (SWM vs. SWO) ───────────────────────────────────────────

export type MbPathway = "swm" | "swo";

export const MB_PATHWAY_OPTIONS: {
  value: MbPathway;
  title: string;
  badge: string;
  summary: string;
  requirement: string;
}[] = [
  {
    value: "swm",
    title: "Skilled Worker in Manitoba (SWM)",
    badge: "Working in MB",
    summary:
      "Already working full-time in Manitoba on a valid work permit with a long-term job offer from your Manitoba employer.",
    requirement:
      "Requires 6+ months continuous work with that employer (12+ months if you graduated in another Canadian province).",
  },
  {
    value: "swo",
    title: "Skilled Worker Overseas (SWO)",
    badge: "Outside MB / Canada",
    summary:
      "Applying from outside Manitoba (or outside Canada) with an established connection to the province.",
    requirement:
      "Requires a valid Manitoba connection plus at least 60 / 100 points on the SWO eligibility grid.",
  },
];

export const MB_EOI_MAX_SCORE = 1000;
export const MB_EOI_MAX_RISK_DEDUCTION = -200;
export const MB_EOI_SECOND_LANGUAGE_BONUS = 25;
export const MB_EOI_LICENSING_BONUS = 100;
export const MB_EOI_REGIONAL_BONUS = 50;
export const MB_EOI_RISK_WORK_DEDUCTION = -100;
export const MB_EOI_RISK_STUDIES_DEDUCTION = -100;

export const MB_EOI_SECTION_MAX = {
  language: 125,
  languageFirst: 100,
  languageSecond: 25,
  age: 75,
  workExperience: 175,
  education: 125,
  adaptability: 500,
  riskMin: -200,
} as const;

export const MB_EOI_OFFICIAL_URL =
  "https://immigratemanitoba.com/mpnp/apply/eoi/#ranking";

// ─── Factor 1: Language Proficiency (max 125) ─────────────────────────────────

export type MbEoiLanguageMode = "clb" | "test_scores" | "native_speaker" | "no_test";

export function clbToMbEoiBandPoints(clb: number): number {
  if (!Number.isFinite(clb)) return 0;
  if (clb >= 8) return 25;
  if (clb === 7) return 22;
  if (clb === 6) return 20;
  if (clb === 5) return 17;
  if (clb === 4) return 12;
  return 0;
}

export function formatMbEoiClb(clb: number): string {
  return clb <= 3 ? "CLB 3 or lower" : clb >= 10 ? "CLB 10+" : `CLB ${clb}`;
}

export function convertMbEoiModuleScoresToClb(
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
  readingPoints: number;
  writingPoints: number;
  listeningPoints: number;
  speakingPoints: number;
  firstLanguageTotal: number;
} {
  const reading = scoreToMbClb(test, "reading" as LanguageModule, scores.reading);
  const writing = scoreToMbClb(test, "writing" as LanguageModule, scores.writing);
  const listening = scoreToMbClb(test, "listening" as LanguageModule, scores.listening);
  const speaking = scoreToMbClb(test, "speaking" as LanguageModule, scores.speaking);
  const readingPoints = clbToMbEoiBandPoints(reading);
  const writingPoints = clbToMbEoiBandPoints(writing);
  const listeningPoints = clbToMbEoiBandPoints(listening);
  const speakingPoints = clbToMbEoiBandPoints(speaking);
  return {
    reading,
    writing,
    listening,
    speaking,
    readingPoints,
    writingPoints,
    listeningPoints,
    speakingPoints,
    firstLanguageTotal:
      readingPoints + writingPoints + listeningPoints + speakingPoints,
  };
}

export function resolveMbEoiFirstLanguagePoints(
  input: Pick<
    ManitobaEoiInput,
    "languageMode" | "clbReading" | "clbWriting" | "clbListening" | "clbSpeaking"
  >
): {
  readingPoints: number;
  writingPoints: number;
  listeningPoints: number;
  speakingPoints: number;
  firstLanguageTotal: number;
  hasAllBands: boolean;
} {
  if (input.languageMode === "no_test" || input.languageMode === "native_speaker") {
    return {
      readingPoints: 0,
      writingPoints: 0,
      listeningPoints: 0,
      speakingPoints: 0,
      firstLanguageTotal: 0,
      hasAllBands: true,
    };
  }

  const { clbReading, clbWriting, clbListening, clbSpeaking } = input;
  const hasAllBands =
    typeof clbReading === "number" &&
    typeof clbWriting === "number" &&
    typeof clbListening === "number" &&
    typeof clbSpeaking === "number";

  if (!hasAllBands) {
    return {
      readingPoints: 0,
      writingPoints: 0,
      listeningPoints: 0,
      speakingPoints: 0,
      firstLanguageTotal: 0,
      hasAllBands: false,
    };
  }

  const readingPoints = clbToMbEoiBandPoints(clbReading);
  const writingPoints = clbToMbEoiBandPoints(clbWriting);
  const listeningPoints = clbToMbEoiBandPoints(clbListening);
  const speakingPoints = clbToMbEoiBandPoints(clbSpeaking);
  return {
    readingPoints,
    writingPoints,
    listeningPoints,
    speakingPoints,
    firstLanguageTotal:
      readingPoints + writingPoints + listeningPoints + speakingPoints,
    hasAllBands: true,
  };
}

export function canClaimEoiSecondLanguageBonus(
  firstLanguageTotal: number
): boolean {
  return firstLanguageTotal > 0;
}

// ─── Factor 2: Age (max 75) ──────────────────────────────────────────────────

export const MB_EOI_AGE_OPTIONS: {
  value: MbAgeBracket;
  label: string;
  points: number;
}[] = [
  { value: "under_18", label: "Under 18 years", points: 0 },
  { value: "18", label: "18 years", points: 20 },
  { value: "19", label: "19 years", points: 30 },
  { value: "20", label: "20 years", points: 40 },
  { value: "21_to_45", label: "21 to 45 years", points: 75 },
  { value: "46", label: "46 years", points: 40 },
  { value: "47", label: "47 years", points: 30 },
  { value: "48", label: "48 years", points: 20 },
  { value: "49", label: "49 years", points: 10 },
  { value: "50_plus", label: "50 years or older", points: 0 },
];

const EOI_AGE_POINTS: Record<MbAgeBracket, number> = {
  under_18: 0,
  "18": 20,
  "19": 30,
  "20": 40,
  "21_to_45": 75,
  "46": 40,
  "47": 30,
  "48": 20,
  "49": 10,
  "50_plus": 0,
};

// ─── Factor 3: Work Experience (max 175) ─────────────────────────────────────

export const MB_EOI_WORK_EXPERIENCE_OPTIONS: {
  value: MbWorkExperienceLevel;
  label: string;
  points: number;
}[] = [
  { value: "less_than_1", label: "Less than 1 year", points: 0 },
  { value: "1", label: "1 year", points: 40 },
  { value: "2", label: "2 years", points: 50 },
  { value: "3", label: "3 years", points: 60 },
  { value: "4_plus", label: "4 years or more", points: 75 },
];

const EOI_WORK_EXPERIENCE_POINTS: Record<MbWorkExperienceLevel, number> = {
  less_than_1: 0,
  "1": 40,
  "2": 50,
  "3": 60,
  "4_plus": 75,
};

// ─── Factor 4: Education (max 125) ───────────────────────────────────────────

export type MbEoiEducationLevel =
  | "masters_or_doctorate"
  | "two_post_secondary_2_plus"
  | "one_post_secondary_3_plus"
  | "one_post_secondary_2"
  | "one_year_post_secondary"
  | "trade_certificate"
  | "none";

export const MB_EOI_EDUCATION_OPTIONS: {
  value: MbEoiEducationLevel;
  label: string;
  points: number;
}[] = [
  {
    value: "masters_or_doctorate",
    label: "Master's degree or Doctorate",
    points: 125,
  },
  {
    value: "two_post_secondary_2_plus",
    label: "Two post-secondary programs of at least 2 years each",
    points: 115,
  },
  {
    value: "one_post_secondary_3_plus",
    label: "One post-secondary program of 3 years or more",
    points: 110,
  },
  {
    value: "one_post_secondary_2",
    label: "One post-secondary program of 2 years",
    points: 100,
  },
  {
    value: "one_year_post_secondary",
    label: "One-year post-secondary program",
    points: 70,
  },
  {
    value: "trade_certificate",
    label: "Trade certificate",
    points: 70,
  },
  {
    value: "none",
    label: "No formal post-secondary education",
    points: 0,
  },
];

const EOI_EDUCATION_POINTS: Record<MbEoiEducationLevel, number> = {
  masters_or_doctorate: 125,
  two_post_secondary_2_plus: 115,
  one_post_secondary_3_plus: 110,
  one_post_secondary_2: 100,
  one_year_post_secondary: 70,
  trade_certificate: 70,
  none: 0,
};

// ─── Factor 5: Adaptability (max 500) ────────────────────────────────────────

export type MbEoiConnectionCategory =
  | "Manitoba Demand"
  | "Connection"
  | "None";

export type MbEoiConnectionType =
  | "ongoing_employment_mb"
  | "strategic_initiative"
  | "close_relative"
  | "previous_work_mb"
  | "completed_edu_mb_2_plus"
  | "completed_edu_mb_1_year"
  | "friend_or_distant_relative"
  | "none";

export const MB_EOI_CONNECTION_OPTIONS: {
  value: MbEoiConnectionType;
  label: string;
  category: MbEoiConnectionCategory;
  points: number;
  description: string;
}[] = [
  {
    value: "ongoing_employment_mb",
    label: "Ongoing employment in Manitoba (6+ months with long-term job offer)",
    category: "Manitoba Demand",
    points: 500,
    description:
      "Currently working in Manitoba for at least 6 months with a long-term, full-time job offer from the same Manitoba employer.",
  },
  {
    value: "strategic_initiative",
    label: "Invitation to Apply under a Strategic Initiative",
    category: "Manitoba Demand",
    points: 500,
    description:
      "Direct Invitation to Apply issued by MPNP under a designated Strategic Initiative or recruitment mission.",
  },
  {
    value: "close_relative",
    label: "Close relative in Manitoba",
    category: "Connection",
    points: 200,
    description:
      "Canadian citizen or PR living continuously in MB for 1+ year (parent, child, sibling, grandparent, aunt, uncle, niece, nephew, or grandchild).",
  },
  {
    value: "previous_work_mb",
    label: "Previous work experience in Manitoba (6+ months)",
    category: "Connection",
    points: 100,
    description:
      "Previous authorized full-time work experience in Manitoba lasting 6 months or longer.",
  },
  {
    value: "completed_edu_mb_2_plus",
    label: "Completed post-secondary program in Manitoba (2+ years)",
    category: "Connection",
    points: 100,
    description:
      "Graduated from an authorized post-secondary program of 2 years or more in Manitoba.",
  },
  {
    value: "completed_edu_mb_1_year",
    label: "Completed post-secondary program in Manitoba (1 year)",
    category: "Connection",
    points: 50,
    description:
      "Graduated from an authorized post-secondary program of 1 academic year in Manitoba.",
  },
  {
    value: "friend_or_distant_relative",
    label: "Close friend or distant relative in Manitoba",
    category: "Connection",
    points: 50,
    description:
      "Canadian citizen or PR living continuously in MB for 1+ year who is eligible to endorse your application.",
  },
  {
    value: "none",
    label: "No established connection to Manitoba",
    category: "None",
    points: 0,
    description:
      "All MPNP EOI candidates must demonstrate at least one qualifying connection to Manitoba to be eligible.",
  },
];

const EOI_CONNECTION_POINTS: Record<MbEoiConnectionType, number> = {
  ongoing_employment_mb: 500,
  strategic_initiative: 500,
  close_relative: 200,
  previous_work_mb: 100,
  completed_edu_mb_2_plus: 100,
  completed_edu_mb_1_year: 50,
  friend_or_distant_relative: 50,
  none: 0,
};

export function hasEligibleEoiConnection(
  conn: MbEoiConnectionType | ""
): boolean {
  return conn !== "" && conn !== "none";
}

export function isManitobaDemandConnection(
  conn: MbEoiConnectionType | ""
): boolean {
  return conn === "ongoing_employment_mb" || conn === "strategic_initiative";
}

export function canClaimEoiRegionalBonus(
  conn: MbEoiConnectionType | ""
): boolean {
  return hasEligibleEoiConnection(conn) && !isManitobaDemandConnection(conn);
}

/**
 * In the unified calculator, SWO candidates with a Strategic Initiative can still
 * claim the +5 Regional bonus on the 100-point SWO grid (20 + 5 = 25), even though
 * their EOI Adaptability score is already capped at 500.
 */
export function canClaimUnifiedRegionalBonus(
  pathway: MbPathway | "",
  conn: MbEoiConnectionType | ""
): boolean {
  if (pathway === "swo") {
    return hasEligibleEoiConnection(conn);
  }
  return canClaimEoiRegionalBonus(conn);
}

// ─── EOI → SWO 100-Point Mapping Helpers ─────────────────────────────────────

export function mapEoiEducationToSwo(
  ed: MbEoiEducationLevel | ""
): MbEducationLevel | "" {
  if (!ed) return "";
  if (ed === "one_post_secondary_3_plus" || ed === "one_post_secondary_2") {
    return "one_post_secondary_2_plus";
  }
  return ed;
}

export function getSwoEducationPoints(ed: MbEoiEducationLevel): number {
  switch (ed) {
    case "masters_or_doctorate":
      return 25;
    case "two_post_secondary_2_plus":
      return 23;
    case "one_post_secondary_3_plus":
    case "one_post_secondary_2":
      return 20;
    case "one_year_post_secondary":
    case "trade_certificate":
      return 14;
    case "none":
      return 0;
  }
}

export function getSwoAgePoints(age: MbAgeBracket): number {
  switch (age) {
    case "21_to_45":
      return 10;
    case "20":
    case "46":
      return 8;
    case "19":
    case "47":
      return 6;
    case "18":
    case "48":
      return 4;
    case "49":
      return 2;
    case "under_18":
    case "50_plus":
      return 0;
  }
}

export function getSwoWorkExperiencePoints(
  exp: MbWorkExperienceLevel
): number {
  switch (exp) {
    case "4_plus":
      return 15;
    case "3":
      return 12;
    case "2":
      return 10;
    case "1":
      return 8;
    case "less_than_1":
      return 0;
  }
}

export function mapEoiConnectionToSwo(
  conn: MbEoiConnectionType | ""
): MbConnectionType | "" {
  if (!conn || conn === "ongoing_employment_mb") return "";
  if (conn === "strategic_initiative") return "strategic_recruitment";
  return conn;
}

export function getSwoConnectionPoints(conn: MbEoiConnectionType): number {
  switch (conn) {
    case "close_relative":
    case "strategic_initiative":
      return 20;
    case "previous_work_mb":
    case "completed_edu_mb_2_plus":
      return 12;
    case "completed_edu_mb_1_year":
    case "friend_or_distant_relative":
      return 10;
    case "ongoing_employment_mb":
    case "none":
      return 0;
  }
}

export function inferMbPathway(
  input: Pick<ManitobaEoiInput, "pathway" | "manitobaConnection">
): MbPathway | "" {
  if (input.pathway === "swm" || input.pathway === "swo") {
    return input.pathway;
  }
  if (input.manitobaConnection === "ongoing_employment_mb") {
    return "swm";
  }
  if (input.manitobaConnection) {
    return "swo";
  }
  return "";
}

// ─── Input / Output Types & Main Calculation ─────────────────────────────────

export type ManitobaEoiInput = {
  // Step 1: Pathway selection (optional for backward compatibility with older saved docs)
  pathway?: MbPathway | "";
  swmGraduatedOtherProvince?: boolean;
  swmMeetsWorkRequirement?: boolean;

  // Factor 1: Language proficiency (max 125)
  languageMode: MbEoiLanguageMode | "";
  clbReading: MbClbAbility | "";
  clbWriting: MbClbAbility | "";
  clbListening: MbClbAbility | "";
  clbSpeaking: MbClbAbility | "";
  hasSecondOfficialLanguageClb5: boolean;

  // Factor 2: Age (max 75)
  age: MbAgeBracket | "";

  // Factor 3: Work experience (max 175)
  workExperience: MbWorkExperienceLevel | "";
  isFullyRecognizedByLicensingBody: boolean;

  // Factor 4: Education (max 125)
  education: MbEoiEducationLevel | "";

  // Factor 5: Adaptability (max 500)
  manitobaConnection: MbEoiConnectionType | "";
  hasRegionalDestinationOutsideWinnipeg: boolean;

  // Factor 6: Risk Assessment (max deductions -200)
  hasWorkExperienceOtherProvince: boolean;
  hasStudiesOtherProvince: boolean;
  hasCloseRelativeOtherProvince: boolean;
  hasPreviousApplicationOtherProvince: boolean;
};

export type ManitobaEoiBreakdown = {
  languageReading: number;
  languageWriting: number;
  languageListening: number;
  languageSpeaking: number;
  languageFirstTotal: number;
  languageSecond: number;
  languageTotal: number;

  ageTotal: number;

  workExperienceYears: number;
  workExperienceLicensing: number;
  workExperienceTotal: number;

  educationTotal: number;

  adaptabilityConnection: number;
  adaptabilityRegional: number;
  adaptabilityTotal: number;

  riskWorkOtherProvince: number;
  riskStudiesOtherProvince: number;
  riskTotal: number;

  positiveSubtotal: number;
};

export type ManitobaEoiOutput = {
  pathway: MbPathway | "";
  isPoolEligible: boolean;
  swmRequiredMonths: 6 | 12 | null;
  swmMeetsWorkRequirement: boolean | null;
  swoEligibility: ManitobaSwoOutput | null;
  totalScore: number;
  rawScore: number;
  maxScore: number;
  hasManitobaConnection: boolean;
  warnings: string[];
  advisories: string[];
  breakdown: ManitobaEoiBreakdown;
};

export function calculateManitobaEoi(input: ManitobaEoiInput): ManitobaEoiOutput {
  const pathway = inferMbPathway(input);
  const isSwm = pathway === "swm";
  const isSwo = pathway === "swo";

  // Factor 1: Language Proficiency (max 125)
  const resolvedLang = resolveMbEoiFirstLanguagePoints(input);
  const languageSecond =
    input.hasSecondOfficialLanguageClb5 &&
    canClaimEoiSecondLanguageBonus(resolvedLang.firstLanguageTotal)
      ? MB_EOI_SECOND_LANGUAGE_BONUS
      : 0;
  const languageTotal = Math.min(
    MB_EOI_SECTION_MAX.language,
    resolvedLang.firstLanguageTotal + languageSecond
  );

  // Factor 2: Age (max 75)
  const ageTotal = (input.age && EOI_AGE_POINTS[input.age]) || 0;

  // Factor 3: Work Experience (max 175)
  const workExperienceYears =
    (input.workExperience && EOI_WORK_EXPERIENCE_POINTS[input.workExperience]) ||
    0;
  const workExperienceLicensing = input.isFullyRecognizedByLicensingBody
    ? MB_EOI_LICENSING_BONUS
    : 0;
  const workExperienceTotal = Math.min(
    MB_EOI_SECTION_MAX.workExperience,
    workExperienceYears + workExperienceLicensing
  );

  // Factor 4: Education (max 125)
  const educationTotal =
    (input.education && EOI_EDUCATION_POINTS[input.education]) || 0;

  // Factor 5: Adaptability (max 500)
  const hasConnection = hasEligibleEoiConnection(input.manitobaConnection);
  const adaptabilityConnection =
    (input.manitobaConnection &&
      EOI_CONNECTION_POINTS[input.manitobaConnection]) ||
    0;
  const adaptabilityRegional =
    canClaimEoiRegionalBonus(input.manitobaConnection) &&
    input.hasRegionalDestinationOutsideWinnipeg
      ? MB_EOI_REGIONAL_BONUS
      : 0;
  const adaptabilityTotal = Math.min(
    MB_EOI_SECTION_MAX.adaptability,
    adaptabilityConnection + adaptabilityRegional
  );

  // Factor 6: Risk Assessment (max deduction -200)
  const riskWorkOtherProvince = input.hasWorkExperienceOtherProvince
    ? MB_EOI_RISK_WORK_DEDUCTION
    : 0;
  const riskStudiesOtherProvince = input.hasStudiesOtherProvince
    ? MB_EOI_RISK_STUDIES_DEDUCTION
    : 0;
  const riskTotal = Math.max(
    MB_EOI_MAX_RISK_DEDUCTION,
    riskWorkOtherProvince + riskStudiesOtherProvince
  );

  const positiveSubtotal = Math.min(
    MB_EOI_MAX_SCORE,
    languageTotal +
      ageTotal +
      workExperienceTotal +
      educationTotal +
      adaptabilityTotal
  );
  const rawScore = positiveSubtotal + riskTotal;
  const totalScore = Math.max(0, Math.min(MB_EOI_MAX_SCORE, rawScore));

  // Entry gate evaluation (SWM work rule vs. SWO 100-point grid + connection)
  const swmRequiredMonths: 6 | 12 | null = isSwm
    ? input.swmGraduatedOtherProvince
      ? 12
      : 6
    : null;
  const swmMeetsWorkRequirement: boolean | null = isSwm
    ? input.swmMeetsWorkRequirement ?? true
    : null;

  const swoEligibility: ManitobaSwoOutput | null = isSwo
    ? calculateManitobaSwo({
        languageMode: input.languageMode,
        clbReading: input.clbReading,
        clbWriting: input.clbWriting,
        clbListening: input.clbListening,
        clbSpeaking: input.clbSpeaking,
        languageBand: "",
        hasSecondOfficialLanguageClb5: input.hasSecondOfficialLanguageClb5,
        age: input.age,
        workExperience: input.workExperience,
        education: mapEoiEducationToSwo(input.education),
        manitobaConnection: mapEoiConnectionToSwo(input.manitobaConnection),
        hasRegionalConnectionOutsideWinnipeg:
          input.hasRegionalDestinationOutsideWinnipeg,
      })
    : null;

  const isPoolEligible = isSwo
    ? Boolean(swoEligibility?.isEligible)
    : isSwm
      ? Boolean(swmMeetsWorkRequirement) && hasConnection
      : hasConnection;

  const warnings: string[] = [];
  if (isSwo && swoEligibility && !swoEligibility.isEligible) {
    warnings.push(
      ...swoEligibility.ineligibilityReasons,
      "Your 1,000-point EOI score below is a projection only until you meet the SWO entry eligibility requirements."
    );
  } else if (isSwm) {
    if (!swmMeetsWorkRequirement) {
      warnings.push(
        `SWM requires at least ${swmRequiredMonths} months of continuous full-time work for your supporting Manitoba employer${swmRequiredMonths === 12 ? " (1-year rule for graduates from another Canadian province)" : ""} plus a long-term full-time job offer. Your EOI score below is a projection until that requirement is met.`
      );
    }
    if (!hasConnection) {
      warnings.push(
        "All MPNP Expression of Interest (EOI) candidates must demonstrate at least one qualifying connection to Manitoba. Without a recognized connection, you are not eligible to submit an EOI."
      );
    }
  } else if (!hasConnection) {
    warnings.push(
      "All MPNP Expression of Interest (EOI) candidates must demonstrate at least one qualifying connection to Manitoba. Without a recognized connection, you are not eligible to submit an EOI."
    );
  }
  if (rawScore < 0) {
    warnings.push(
      `Risk deductions bring your unfloored total to ${rawScore}; your ranking score is displayed as 0.`
    );
  }

  const advisories: string[] = [
    "An EOI is free and stays active in the MPNP candidate pool for 1 year. It is not a formal application — MPNP issues Letters of Advice to Apply (LAAs) to top-ranked candidates during periodic draws.",
    "Language test results (IELTS General Training, CELPIP-General, PTE Core, TEF Canada, or TCF Canada) must be valid within 2 years at the time of submission to claim EOI Factor 1 points.",
  ];

  if (isSwo && input.languageMode === "native_speaker") {
    advisories.push(
      "Native speaker status awards 20 / 20 points on the SWO 100-point eligibility grid, but official language test results (within 2 years) are required to claim up to 100 points on the 1,000-point EOI ranking grid."
    );
  } else if (
    input.languageMode === "no_test" ||
    (resolvedLang.hasAllBands && resolvedLang.firstLanguageTotal === 0)
  ) {
    advisories.push(
      "Candidates in lower-skilled occupations (TEER 4 or 5) must submit valid language test results showing at least CLB/NCLC 4 in all four abilities to remain eligible."
    );
  }

  if (input.age === "under_18") {
    advisories.push(
      "Applicants under 18 years of age receive 0 points for Age and generally must be at least 18 to submit an MPNP application."
    );
  }

  if (input.isFullyRecognizedByLicensingBody) {
    advisories.push(
      "The +100 licensing points require full certification or recognition from the appropriate Manitoba provincial licensing body for a regulated occupation (applies to EOI ranking)."
    );
  }

  if (
    canClaimUnifiedRegionalBonus(pathway, input.manitobaConnection) &&
    input.hasRegionalDestinationOutsideWinnipeg
  ) {
    advisories.push(
      isSwo && isManitobaDemandConnection(input.manitobaConnection)
        ? "Outside-Winnipeg settlement adds +5 pts to your SWO 100-point eligibility grid. On the 1,000-point EOI grid, Strategic Initiative already reaches the 500-point Adaptability maximum."
        : "Regional Development (+50 EOI pts / +5 SWO pts) applies when your intended destination and existing social or economic connection are in a Manitoba community outside the Winnipeg Capital Region."
    );
  }

  if (isSwo && input.manitobaConnection === "friend_or_distant_relative") {
    advisories.push(
      "A friend or distant relative supporting your SWO application cannot currently be supporting another MPNP or immigration applicant."
    );
  }

  if (
    (input.hasCloseRelativeOtherProvince &&
      input.manitobaConnection !== "close_relative") ||
    input.hasPreviousApplicationOtherProvince
  ) {
    advisories.push(
      "Having a close relative in another province (with no close relative in Manitoba) or a previous immigration application to another province carries 0 point deductions, but must still be truthfully declared in your EOI profile."
    );
  }

  return {
    pathway,
    isPoolEligible,
    swmRequiredMonths,
    swmMeetsWorkRequirement,
    swoEligibility,
    totalScore,
    rawScore,
    maxScore: MB_EOI_MAX_SCORE,
    hasManitobaConnection: hasConnection,
    warnings,
    advisories,
    breakdown: {
      languageReading: resolvedLang.readingPoints,
      languageWriting: resolvedLang.writingPoints,
      languageListening: resolvedLang.listeningPoints,
      languageSpeaking: resolvedLang.speakingPoints,
      languageFirstTotal: resolvedLang.firstLanguageTotal,
      languageSecond,
      languageTotal,
      ageTotal,
      workExperienceYears,
      workExperienceLicensing,
      workExperienceTotal,
      educationTotal,
      adaptabilityConnection,
      adaptabilityRegional,
      adaptabilityTotal,
      riskWorkOtherProvince,
      riskStudiesOtherProvince,
      riskTotal,
      positiveSubtotal,
    },
  };
}
