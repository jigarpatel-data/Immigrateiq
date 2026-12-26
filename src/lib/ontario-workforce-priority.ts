/**
 * Ontario Workforce Priority Stream — EOI scoring calculator
 * Official source: https://www.ontario.ca/page/ontario-workforce-priority-stream
 */

export type OwpsApplicantType = "job_offer" | "physician";

export type OwpsNocTeer = "0_1" | "2_3" | "4" | "5";

export type OwpsNocCategory =
  | "3"
  | "7"
  | "2"
  | "0_1_4_8_9"
  | "5_6";

export type OwpsWageRange =
  | "40_plus"
  | "35_to_39"
  | "30_to_34"
  | "25_to_29"
  | "20_to_24"
  | "under_20";

/** Ontario work in job offer position (job-offer path). */
export type OwpsJobOfferTenure =
  | "over_24"
  | "13_to_24"
  | "6_to_12"
  | "under_6_or_not_in_position";

/** General Ontario work when job-offer tenure is under 6 months. */
export type OwpsOntarioGeneralWork =
  | "over_24"
  | "13_to_24"
  | "6_to_12"
  | "under_6_or_none";

/** Cumulative medical practice in Ontario (physician path). */
export type OwpsMedicalPractice =
  | "over_24"
  | "13_to_24"
  | "6_to_12"
  | "under_6";

export type OwpsEarningsHistory =
  | "80k_plus"
  | "70_to_79"
  | "50_to_69"
  | "30_to_49"
  | "under_30";

export function normalizeOwpsEarningsHistory(
  value: string | "" | undefined | null
): OwpsEarningsHistory | "" {
  if (!value) return "";
  if (value === "70k_plus") return "70_to_79";
  if (
    value === "80k_plus" ||
    value === "70_to_79" ||
    value === "50_to_69" ||
    value === "30_to_49" ||
    value === "under_30"
  ) {
    return value;
  }
  return "";
}

export type OwpsLegalStatus = "work_permit" | "study_permit" | "neither";

export type OwpsEducationLevel =
  | "doctorate_or_medicine"
  | "masters"
  | "bachelor_or_above_bachelor"
  | "college_trade_or_below_bachelor"
  | "less_than_college";

export type OwpsCanadianCredentials = "more_than_one" | "one" | "none";

export type OwpsClbLevel = "9_plus" | "8" | "7" | "6" | "5_or_lower";

/** Per-ability CLB (numeric). Scoring uses the lowest of the four. */
export type OwpsClbAbility = 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type OwpsOfficialLanguages = "two" | "one";

export type OwpsRegion =
  | "northern_ontario"
  | "eastern_ontario"
  | "central_ontario"
  | "southwestern_ontario"
  | "inside_gta"
  | "toronto";

export type OntarioWorkforcePriorityInput = {
  applicantType: OwpsApplicantType | "";
  nocTeer: OwpsNocTeer | "";
  nocCategory: OwpsNocCategory | "";
  /** Job-offer path only; ignored for physicians. */
  wageRange: OwpsWageRange | "";
  jobOfferTenure: OwpsJobOfferTenure | "";
  ontarioGeneralWork: OwpsOntarioGeneralWork | "";
  medicalPractice: OwpsMedicalPractice | "";
  earningsHistory: OwpsEarningsHistory | "";
  legalStatus: OwpsLegalStatus | "";
  educationLevel: OwpsEducationLevel | "";
  canadianCredentials: OwpsCanadianCredentials | "";
  /** Preferred: per-module CLB. Score uses the lowest of the four. */
  clbReading: OwpsClbAbility | "";
  clbWriting: OwpsClbAbility | "";
  clbListening: OwpsClbAbility | "";
  clbSpeaking: OwpsClbAbility | "";
  /**
   * Legacy single-band field. Used only if per-ability values are missing
   * (older saved scores). Prefer deriving via deriveOwpsClbLevelFromAbilities.
   */
  clbLevel: OwpsClbLevel | "";
  officialLanguages: OwpsOfficialLanguages | "";
  region: OwpsRegion | "";
};

export type OntarioWorkforcePriorityOutput = {
  totalScore: number;
  maxScore: number;
  /** Derived lowest-CLB band used for language points. */
  derivedClbLevel: OwpsClbLevel | null;
  /** Lowest numeric CLB across the four abilities when provided. */
  lowestClb: number | null;
  breakdown: {
    nocTeer: number;
    nocCategory: number;
    wage: number;
    ontarioWork: number;
    earningsHistory: number;
    legalStatus: number;
    education: number;
    canadianCredentials: number;
    officialLanguage: number;
    knowledgeOfLanguages: number;
    regionalization: number;
  };
};

const NOC_TEER_POINTS: Record<OwpsNocTeer, number> = {
  "0_1": 9,
  "2_3": 6,
  "4": 0,
  "5": 0,
};

const NOC_CATEGORY_POINTS: Record<OwpsNocCategory, number> = {
  "3": 10,
  "7": 8,
  "2": 6,
  "0_1_4_8_9": 4,
  "5_6": 2,
};

const WAGE_POINTS: Record<OwpsWageRange, number> = {
  "40_plus": 15,
  "35_to_39": 12,
  "30_to_34": 10,
  "25_to_29": 8,
  "20_to_24": 5,
  under_20: 0,
};

const JOB_OFFER_TENURE_POINTS: Record<
  Exclude<OwpsJobOfferTenure, "under_6_or_not_in_position">,
  number
> = {
  over_24: 18,
  "13_to_24": 15,
  "6_to_12": 12,
};

const ONTARIO_GENERAL_WORK_POINTS: Record<OwpsOntarioGeneralWork, number> = {
  over_24: 12,
  "13_to_24": 9,
  "6_to_12": 6,
  under_6_or_none: 0,
};

const MEDICAL_PRACTICE_POINTS: Record<OwpsMedicalPractice, number> = {
  over_24: 18,
  "13_to_24": 15,
  "6_to_12": 12,
  under_6: 0,
};

const EARNINGS_POINTS: Record<OwpsEarningsHistory, number> = {
  "80k_plus": 10,
  "70_to_79": 8,
  "50_to_69": 6,
  "30_to_49": 4,
  under_30: 0,
};

const LEGAL_STATUS_POINTS: Record<OwpsLegalStatus, number> = {
  work_permit: 10,
  study_permit: 5,
  neither: 0,
};

const EDUCATION_POINTS: Record<OwpsEducationLevel, number> = {
  doctorate_or_medicine: 10,
  masters: 8,
  bachelor_or_above_bachelor: 6,
  college_trade_or_below_bachelor: 5,
  less_than_college: 0,
};

const CANADIAN_CREDENTIALS_POINTS: Record<OwpsCanadianCredentials, number> = {
  more_than_one: 10,
  one: 5,
  none: 0,
};

const CLB_POINTS: Record<OwpsClbLevel, number> = {
  "9_plus": 15,
  "8": 12,
  "7": 8,
  "6": 4,
  "5_or_lower": 0,
};

const OFFICIAL_LANGUAGES_POINTS: Record<OwpsOfficialLanguages, number> = {
  two: 10,
  one: 5,
};

const REGION_POINTS: Record<OwpsRegion, number> = {
  northern_ontario: 15,
  eastern_ontario: 10,
  central_ontario: 10,
  southwestern_ontario: 10,
  inside_gta: 5,
  toronto: 0,
};

export const OWPS_MAX_SCORE_JOB_OFFER = 132;
export const OWPS_MAX_SCORE_PHYSICIAN = 117;

/** Map lowest numeric CLB across R/W/L/S to the OWPS language scoring band. */
export function deriveOwpsClbLevelFromAbilities(
  reading: number,
  writing: number,
  listening: number,
  speaking: number
): { level: OwpsClbLevel; lowest: number } {
  const lowest = Math.min(reading, writing, listening, speaking);
  let level: OwpsClbLevel;
  if (lowest >= 9) level = "9_plus";
  else if (lowest === 8) level = "8";
  else if (lowest === 7) level = "7";
  else if (lowest === 6) level = "6";
  else level = "5_or_lower";
  return { level, lowest };
}

export function resolveOwpsClbLevel(input: OntarioWorkforcePriorityInput): {
  level: OwpsClbLevel | "";
  lowest: number | null;
} {
  const { clbReading, clbWriting, clbListening, clbSpeaking } = input;
  if (
    typeof clbReading === "number" &&
    typeof clbWriting === "number" &&
    typeof clbListening === "number" &&
    typeof clbSpeaking === "number"
  ) {
    const derived = deriveOwpsClbLevelFromAbilities(
      clbReading,
      clbWriting,
      clbListening,
      clbSpeaking
    );
    return { level: derived.level, lowest: derived.lowest };
  }
  return { level: input.clbLevel || "", lowest: null };
}

export function clbLevelLabel(level: OwpsClbLevel | "" | null): string {
  switch (level) {
    case "9_plus":
      return "CLB 9+";
    case "8":
      return "CLB 8";
    case "7":
      return "CLB 7";
    case "6":
      return "CLB 6";
    case "5_or_lower":
      return "CLB 5 or lower";
    default:
      return "—";
  }
}

function scoreOntarioWork(input: OntarioWorkforcePriorityInput): number {
  if (input.applicantType === "physician") {
    return (input.medicalPractice && MEDICAL_PRACTICE_POINTS[input.medicalPractice]) || 0;
  }

  if (!input.jobOfferTenure) return 0;
  if (input.jobOfferTenure === "under_6_or_not_in_position") {
    return (
      (input.ontarioGeneralWork && ONTARIO_GENERAL_WORK_POINTS[input.ontarioGeneralWork]) || 0
    );
  }
  return JOB_OFFER_TENURE_POINTS[input.jobOfferTenure] ?? 0;
}

export function calculateOntarioWorkforcePriority(
  input: OntarioWorkforcePriorityInput
): OntarioWorkforcePriorityOutput {
  const isPhysician = input.applicantType === "physician";
  const nocTeer = (input.nocTeer && NOC_TEER_POINTS[input.nocTeer]) || 0;
  const nocCategory = (input.nocCategory && NOC_CATEGORY_POINTS[input.nocCategory]) || 0;
  const wage =
    isPhysician || !input.wageRange ? 0 : WAGE_POINTS[input.wageRange] ?? 0;
  const ontarioWork = scoreOntarioWork(input);
  const normalizedEarnings = normalizeOwpsEarningsHistory(input.earningsHistory);
  const earningsHistory =
    (normalizedEarnings && EARNINGS_POINTS[normalizedEarnings]) || 0;
  const legalStatus = (input.legalStatus && LEGAL_STATUS_POINTS[input.legalStatus]) || 0;
  const education = (input.educationLevel && EDUCATION_POINTS[input.educationLevel]) || 0;
  const canadianCredentials =
    (input.canadianCredentials && CANADIAN_CREDENTIALS_POINTS[input.canadianCredentials]) ||
    0;

  const resolvedClb = resolveOwpsClbLevel(input);
  const officialLanguage =
    (resolvedClb.level && CLB_POINTS[resolvedClb.level]) || 0;
  const knowledgeOfLanguages =
    input.officialLanguages === "two" && resolvedClb.level === "5_or_lower"
      ? OFFICIAL_LANGUAGES_POINTS.one
      : (input.officialLanguages && OFFICIAL_LANGUAGES_POINTS[input.officialLanguages]) || 0;
  const regionalization = (input.region && REGION_POINTS[input.region]) || 0;

  const totalScore =
    nocTeer +
    nocCategory +
    wage +
    ontarioWork +
    earningsHistory +
    legalStatus +
    education +
    canadianCredentials +
    officialLanguage +
    knowledgeOfLanguages +
    regionalization;

  return {
    totalScore,
    maxScore: isPhysician ? OWPS_MAX_SCORE_PHYSICIAN : OWPS_MAX_SCORE_JOB_OFFER,
    derivedClbLevel: resolvedClb.level || null,
    lowestClb: resolvedClb.lowest,
    breakdown: {
      nocTeer,
      nocCategory,
      wage,
      ontarioWork,
      earningsHistory,
      legalStatus,
      education,
      canadianCredentials,
      officialLanguage,
      knowledgeOfLanguages,
      regionalization,
    },
  };
}
