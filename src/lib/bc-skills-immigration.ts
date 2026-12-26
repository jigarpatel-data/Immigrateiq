/**
 * BC PNP Skills Immigration — Registration Scoring Calculator & Appendix A data
 * Source: British Columbia Provincial Nominee Program Skills Immigration Program Guide
 * (Effective May 28 / June 10, 2026 — Part 8: pages 50–60, Appendix A: pages 61–62)
 */

import {
  scoreToClb,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export const BC_SI_MAX_SCORE = 200;
export const BC_SI_MAX_HUMAN_CAPITAL = 120;
export const BC_SI_MAX_ECONOMIC = 80;

export const BC_SI_SECTION_MAX = {
  workExperience: 40,
  education: 40,
  language: 40,
  hourlyWage: 55,
  areaOfEmployment: 25,
} as const;

// ─── 8.1 Directly Related Work Experience (max 40) ───────────────────────────

export type BcWorkExperienceLevel =
  | "5_plus"
  | "4_to_5"
  | "3_to_4"
  | "2_to_3"
  | "1_to_2"
  | "less_than_1"
  | "none";

export const BC_WORK_EXPERIENCE_OPTIONS: {
  value: BcWorkExperienceLevel;
  label: string;
  points: number;
}[] = [
  { value: "5_plus", label: "5 or more years", points: 20 },
  { value: "4_to_5", label: "At least 4 but less than 5 years", points: 16 },
  { value: "3_to_4", label: "At least 3 but less than 4 years", points: 12 },
  { value: "2_to_3", label: "At least 2 but less than 3 years", points: 8 },
  { value: "1_to_2", label: "At least 1 but less than 2 years", points: 4 },
  { value: "less_than_1", label: "Less than 1 year", points: 1 },
  { value: "none", label: "No experience", points: 0 },
];

const WORK_EXPERIENCE_POINTS: Record<BcWorkExperienceLevel, number> = {
  "5_plus": 20,
  "4_to_5": 16,
  "3_to_4": 12,
  "2_to_3": 8,
  "1_to_2": 4,
  less_than_1: 1,
  none: 0,
};

const LEVELS_WITH_AT_LEAST_ONE_YEAR: ReadonlySet<BcWorkExperienceLevel> = new Set([
  "1_to_2",
  "2_to_3",
  "3_to_4",
  "4_to_5",
  "5_plus",
]);

export function canClaimCanadaOneYearBonus(
  workExperience: BcWorkExperienceLevel | ""
): boolean {
  return workExperience !== "" && LEVELS_WITH_AT_LEAST_ONE_YEAR.has(workExperience);
}

// ─── 8.2 Highest Level of Education (max 40) ─────────────────────────────────

export type BcEducationLevel =
  | "doctoral"
  | "masters"
  | "post_graduate_cert_diploma"
  | "bachelors"
  | "associate"
  | "post_secondary_diploma_cert"
  | "secondary_or_less";

export type BcEducationLocation = "bc" | "canada_outside_bc" | "outside_canada";

export const BC_EDUCATION_OPTIONS: {
  value: BcEducationLevel;
  label: string;
  points: number;
}[] = [
  { value: "doctoral", label: "Doctoral Degree", points: 27 },
  { value: "masters", label: "Master's Degree", points: 22 },
  {
    value: "post_graduate_cert_diploma",
    label: "Post-Graduate Certificate or Diploma*",
    points: 15,
  },
  { value: "bachelors", label: "Bachelor's Degree", points: 15 },
  { value: "associate", label: "Associate Degree", points: 5 },
  {
    value: "post_secondary_diploma_cert",
    label: "Post-secondary Diploma/Certificate (Trades or Non-Trades)",
    points: 5,
  },
  {
    value: "secondary_or_less",
    label: "Secondary School (High School) or Less",
    points: 0,
  },
];

export const BC_EDUCATION_LOCATION_OPTIONS: {
  value: BcEducationLocation;
  label: string;
  points: number;
}[] = [
  {
    value: "bc",
    label: "Post-secondary education completed in B.C. (+8 pts)",
    points: 8,
  },
  {
    value: "canada_outside_bc",
    label: "Post-secondary education completed in Canada, outside of B.C. (+6 pts)",
    points: 6,
  },
  {
    value: "outside_canada",
    label: "Completed outside Canada / distance education / language training (0 pts)",
    points: 0,
  },
];

const EDUCATION_POINTS: Record<BcEducationLevel, number> = {
  doctoral: 27,
  masters: 22,
  post_graduate_cert_diploma: 15,
  bachelors: 15,
  associate: 5,
  post_secondary_diploma_cert: 5,
  secondary_or_less: 0,
};

const EDUCATION_LOCATION_POINTS: Record<BcEducationLocation, number> = {
  bc: 8,
  canada_outside_bc: 6,
  outside_canada: 0,
};

export function isPostSecondaryEducation(level: BcEducationLevel | ""): boolean {
  return level !== "" && level !== "secondary_or_less";
}

export type BcProfessionalDesignation = {
  occupation: string;
  nocCode: string | null;
  designation: string;
  note?: string;
};

/** Exact eligible professional designations table from Guide Page 54. */
export const BC_ELIGIBLE_PROFESSIONAL_DESIGNATIONS: BcProfessionalDesignation[] = [
  {
    occupation: "Any Trade",
    nocCode: null,
    designation:
      "Trades workers who have a valid trade certificate issued by SkilledTradesBC or trades apprentices registered with SkilledTradesBC",
    note: "A valid trade certificate includes Red Seal endorsement certificates issued by other Canadian provinces and territories.",
  },
  {
    occupation: "Dental Assistants",
    nocCode: "33100",
    designation:
      "Dental Assistants certified with British Columbia College of Oral Health Professionals",
  },
  {
    occupation: "Dental Hygienists",
    nocCode: "32111",
    designation:
      "Dental Hygienists registered with British Columbia College of Oral Health Professionals",
  },
  {
    occupation: "Dental Technicians",
    nocCode: "32112",
    designation:
      "Dental Technicians registered with British Columbia College of Oral Health Professionals",
  },
  {
    occupation: "Denturists",
    nocCode: "32110",
    designation:
      "Denturists certified with British Columbia College of Oral Health Professionals",
  },
  {
    occupation: "Early Childhood Educators (ECE)",
    nocCode: "42202",
    designation:
      "ECEs with a valid ECE One Year or ECE Five Year Certificate with the Early Childhood Educator Registry",
    note: "ECE Assistant certificates are not eligible for Professional Designation points.",
  },
  {
    occupation: "Health Care Aide",
    nocCode: "33102",
    designation:
      "Health Care Aides registered with BC Care Aide & Community Health Worker Registration",
  },
  {
    occupation: "Pharmacy Technicians",
    nocCode: "32124",
    designation:
      "Pharmacy Technicians registered with The College of Pharmacists of British Columbia",
  },
  {
    occupation: "Practical Nurses",
    nocCode: "32101",
    designation:
      "Practical Nurses licenced with The British Columbia College of Nurses and Midwives",
  },
  {
    occupation: "Traditional Chinese medicine practitioners and acupuncturists",
    nocCode: "32200",
    designation:
      "Practitioners licensed through The College of Traditional Chinese Medicine Practitioners and Acupuncturists of BC",
  },
  {
    occupation: "Veterinary technicians",
    nocCode: "32104",
    designation:
      "Veterinary Technicians registered with British Columbia Veterinary Technologists Association",
  },
];

export function findBcProfessionalDesignationByNoc(
  nocCode: string
): BcProfessionalDesignation | null {
  const cleaned = nocCode.trim();
  if (!cleaned) return null;
  return (
    BC_ELIGIBLE_PROFESSIONAL_DESIGNATIONS.find((item) => item.nocCode === cleaned) ?? null
  );
}

// ─── 8.3 Language Proficiency (max 40) ───────────────────────────────────────

/** Per-ability CLB for BC PNP; 3 represents "Below CLB 4". */
export type BcClbAbility = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type BcLanguageBand =
  | "9_plus"
  | "8"
  | "7"
  | "6"
  | "5"
  | "4"
  | "below_4_or_none";

export const BC_CLB_ABILITY_OPTIONS: { value: string; label: string }[] = [
  { value: "3", label: "Below CLB 4" },
  { value: "4", label: "CLB 4" },
  { value: "5", label: "CLB 5" },
  { value: "6", label: "CLB 6" },
  { value: "7", label: "CLB 7" },
  { value: "8", label: "CLB 8" },
  { value: "9", label: "CLB 9" },
  { value: "10", label: "CLB 10+" },
];

const LANGUAGE_BAND_POINTS: Record<BcLanguageBand, number> = {
  "9_plus": 30,
  "8": 25,
  "7": 20,
  "6": 15,
  "5": 10,
  "4": 5,
  below_4_or_none: 0,
};

/**
 * Exact CLB 4 minimums per Guide Page 17 & IRCC equivalency tables.
 * Checked before delegating to shared clb-conversion.ts (which clamps most tests to floor=4).
 */
const BC_CLB4_MINIMUMS: Record<LanguageTestType, Record<LanguageModule, number>> = {
  celpip_g: { listening: 4, reading: 4, writing: 4, speaking: 4 },
  ielts: { listening: 4.5, reading: 3.5, writing: 4.0, speaking: 4.0 },
  pte_core: { listening: 28, reading: 33, writing: 41, speaking: 42 },
  tef_canada: { listening: 306, reading: 306, writing: 268, speaking: 328 },
  tcf_canada: { listening: 331, reading: 342, writing: 4, speaking: 4 },
};

export function scoreToBcClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): BcClbAbility {
  if (!Number.isFinite(score)) return 3;
  const minClb4 = BC_CLB4_MINIMUMS[test][module];
  if (score < minClb4) return 3;
  const clb = scoreToClb(test, module, score);
  return Math.min(10, Math.max(4, Math.floor(clb))) as BcClbAbility;
}

export function convertBcModuleScoresToClb(
  test: LanguageTestType,
  scores: {
    reading: number;
    writing: number;
    listening: number;
    speaking: number;
  }
): {
  reading: BcClbAbility;
  writing: BcClbAbility;
  listening: BcClbAbility;
  speaking: BcClbAbility;
  lowest: BcClbAbility;
  band: BcLanguageBand;
} {
  const reading = scoreToBcClb(test, "reading", scores.reading);
  const writing = scoreToBcClb(test, "writing", scores.writing);
  const listening = scoreToBcClb(test, "listening", scores.listening);
  const speaking = scoreToBcClb(test, "speaking", scores.speaking);
  const lowest = Math.min(reading, writing, listening, speaking) as BcClbAbility;
  return {
    reading,
    writing,
    listening,
    speaking,
    lowest,
    band: clbNumberToBcBand(lowest),
  };
}

export function clbNumberToBcBand(lowest: number): BcLanguageBand {
  if (lowest >= 9) return "9_plus";
  if (lowest === 8) return "8";
  if (lowest === 7) return "7";
  if (lowest === 6) return "6";
  if (lowest === 5) return "5";
  if (lowest === 4) return "4";
  return "below_4_or_none";
}

export function deriveBcLanguageBand(
  reading: number,
  writing: number,
  listening: number,
  speaking: number
): { band: BcLanguageBand; lowest: BcClbAbility } {
  const lowest = Math.min(reading, writing, listening, speaking) as BcClbAbility;
  return { band: clbNumberToBcBand(lowest), lowest };
}

export function bcLanguageBandLabel(band: BcLanguageBand | "" | null): string {
  switch (band) {
    case "9_plus":
      return "CLB 9+";
    case "8":
      return "CLB 8";
    case "7":
      return "CLB 7";
    case "6":
      return "CLB 6";
    case "5":
      return "CLB 5";
    case "4":
      return "CLB 4";
    case "below_4_or_none":
      return "Below CLB 4 / No test";
    default:
      return "—";
  }
}

export function resolveBcLanguageBand(input: BcSkillsImmigrationInput): {
  band: BcLanguageBand | "";
  lowest: number | null;
} {
  if (input.hasNoLanguageTest) {
    return { band: "below_4_or_none", lowest: null };
  }
  const { clbReading, clbWriting, clbListening, clbSpeaking } = input;
  if (
    typeof clbReading === "number" &&
    typeof clbWriting === "number" &&
    typeof clbListening === "number" &&
    typeof clbSpeaking === "number"
  ) {
    const derived = deriveBcLanguageBand(
      clbReading,
      clbWriting,
      clbListening,
      clbSpeaking
    );
    return { band: derived.band, lowest: derived.lowest };
  }
  return { band: input.languageBand || "", lowest: null };
}

export function canClaimBilingualBonus(band: BcLanguageBand | "" | null): boolean {
  return band !== null && band !== "" && band !== "below_4_or_none";
}

// ─── 8.4 Hourly Wage of the B.C. Job Offer (max 55) ──────────────────────────

export type BcWageInputMode = "hourly" | "annual";

export function computeBcEffectiveHourlyWage(
  input: Pick<
    BcSkillsImmigrationInput,
    "wageMode" | "hourlyWage" | "annualWage" | "hoursPerWeek" | "isElementaryOrSecondaryTeacher"
  >
): number | null {
  if (input.wageMode === "hourly") {
    if (
      typeof input.hourlyWage === "number" &&
      Number.isFinite(input.hourlyWage) &&
      input.hourlyWage >= 0
    ) {
      return input.hourlyWage;
    }
    return null;
  }

  if (
    typeof input.annualWage !== "number" ||
    !Number.isFinite(input.annualWage) ||
    input.annualWage <= 0
  ) {
    return null;
  }

  if (input.isElementaryOrSecondaryTeacher) {
    return input.annualWage / 52 / 30;
  }

  if (
    typeof input.hoursPerWeek === "number" &&
    Number.isFinite(input.hoursPerWeek) &&
    input.hoursPerWeek >= 30 &&
    input.hoursPerWeek <= 40
  ) {
    return input.annualWage / 52 / input.hoursPerWeek;
  }

  return null;
}

/**
 * Exact wage bracket table from Guide Pages 56–59:
 * - Less than $16.00 CAD: 0 pts
 * - $16.00–$16.99: 1 pt ... $69.00–$69.99: 54 pts (+1 pt per whole dollar)
 * - $70.00 CAD and above: 55 pts
 */
export function calculateBcHourlyWagePoints(hourlyWage: number | null): number {
  if (hourlyWage == null || !Number.isFinite(hourlyWage) || hourlyWage < 16) {
    return 0;
  }
  if (hourlyWage >= 70) {
    return 55;
  }
  return Math.min(55, Math.max(1, Math.floor(hourlyWage + 1e-9) - 15));
}

// ─── 8.5 Area of Employment Within B.C. (max 25) ─────────────────────────────

export type BcEmploymentArea = "area_1" | "area_2" | "area_3";

export type BcRegionalBonus = "none" | "regional_experience" | "regional_alumni" | "both";

export const BC_EMPLOYMENT_AREA_OPTIONS: {
  value: BcEmploymentArea;
  label: string;
  points: number;
}[] = [
  {
    value: "area_1",
    label: "Area 1: Metro Vancouver Regional District (MVRD) (0 pts)",
    points: 0,
  },
  {
    value: "area_2",
    label: "Area 2: Squamish, Abbotsford, Agassiz, Mission, and Chilliwack (5 pts)",
    points: 5,
  },
  {
    value: "area_3",
    label: "Area 3: Areas of B.C. not included in Area 1 or 2 (15 pts)",
    points: 15,
  },
];

export const BC_REGIONAL_BONUS_OPTIONS: {
  value: BcRegionalBonus;
  label: string;
}[] = [
  { value: "none", label: "None (0 pts)" },
  {
    value: "regional_experience",
    label: "Regional Experience — 1+ yr FT paid work in Area 2/3 within 5 yrs (+10 pts)",
  },
  {
    value: "regional_alumni",
    label:
      "Regional Alumni — Public B.C. institution outside MVRD (8+ mo) within 3 yrs (+10 pts)",
  },
  {
    value: "both",
    label: "Both Regional Experience and Regional Alumni (max +10 pts)",
  },
];

const AREA_BASE_POINTS: Record<BcEmploymentArea, number> = {
  area_1: 0,
  area_2: 5,
  area_3: 15,
};

// ─── Input / Output Types & Main Calculation ─────────────────────────────────

export type BcSkillsImmigrationInput = {
  // 8.1 Work experience
  workExperience: BcWorkExperienceLevel | "";
  hasOneYearCanadaExperience: boolean;
  currentlyWorkingFullTimeInBc: boolean;

  // 8.2 Education
  educationLevel: BcEducationLevel | "";
  educationLocation: BcEducationLocation | "";
  hasEligibleProfessionalDesignation: boolean;

  // 8.3 Language
  hasNoLanguageTest: boolean;
  clbReading: BcClbAbility | "";
  clbWriting: BcClbAbility | "";
  clbListening: BcClbAbility | "";
  clbSpeaking: BcClbAbility | "";
  languageBand: BcLanguageBand | "";
  hasBothEnglishAndFrenchClb4: boolean;

  // 8.4 Hourly wage
  wageMode: BcWageInputMode;
  hourlyWage: number | "";
  annualWage: number | "";
  hoursPerWeek: number | "";
  isElementaryOrSecondaryTeacher: boolean;

  // 8.5 Area of employment
  areaOfEmployment: BcEmploymentArea | "";
  regionalBonus: BcRegionalBonus | "";
};

export type BcSkillsImmigrationBreakdown = {
  workExperienceBase: number;
  workExperienceCanadaBonus: number;
  workExperienceCurrentBcBonus: number;
  workExperienceTotal: number;

  educationBase: number;
  educationLocationBonus: number;
  educationDesignationBonus: number;
  educationTotal: number;

  languageBase: number;
  languageBilingualBonus: number;
  languageTotal: number;

  hourlyWageTotal: number;

  areaBase: number;
  areaRegionalBonus: number;
  areaTotal: number;
};

export type BcSkillsImmigrationOutput = {
  totalScore: number;
  maxScore: number;
  humanCapitalTotal: number;
  economicTotal: number;
  effectiveHourlyWage: number | null;
  derivedClbBand: BcLanguageBand | null;
  lowestClb: number | null;
  breakdown: BcSkillsImmigrationBreakdown;
};

export function calculateBcSkillsImmigration(
  input: BcSkillsImmigrationInput
): BcSkillsImmigrationOutput {
  // 8.1 Directly related work experience (max 40)
  const workExperienceBase =
    (input.workExperience && WORK_EXPERIENCE_POINTS[input.workExperience]) || 0;
  const workExperienceCanadaBonus =
    input.hasOneYearCanadaExperience && canClaimCanadaOneYearBonus(input.workExperience)
      ? 10
      : 0;
  const workExperienceCurrentBcBonus = input.currentlyWorkingFullTimeInBc ? 10 : 0;
  const workExperienceTotal = Math.min(
    BC_SI_SECTION_MAX.workExperience,
    workExperienceBase + workExperienceCanadaBonus + workExperienceCurrentBcBonus
  );

  // 8.2 Highest level of education (max 40)
  const educationBase =
    (input.educationLevel && EDUCATION_POINTS[input.educationLevel]) || 0;
  const educationLocationBonus =
    isPostSecondaryEducation(input.educationLevel) && input.educationLocation
      ? EDUCATION_LOCATION_POINTS[input.educationLocation]
      : 0;
  const educationDesignationBonus = input.hasEligibleProfessionalDesignation ? 5 : 0;
  const educationTotal = Math.min(
    BC_SI_SECTION_MAX.education,
    educationBase + educationLocationBonus + educationDesignationBonus
  );

  // 8.3 Language proficiency (max 40)
  const resolvedLang = resolveBcLanguageBand(input);
  const languageBase =
    (resolvedLang.band && LANGUAGE_BAND_POINTS[resolvedLang.band]) || 0;
  const languageBilingualBonus =
    input.hasBothEnglishAndFrenchClb4 && canClaimBilingualBonus(resolvedLang.band)
      ? 10
      : 0;
  const languageTotal = Math.min(
    BC_SI_SECTION_MAX.language,
    languageBase + languageBilingualBonus
  );

  // 8.4 Hourly wage (max 55)
  const effectiveHourlyWage = computeBcEffectiveHourlyWage(input);
  const hourlyWageTotal = Math.min(
    BC_SI_SECTION_MAX.hourlyWage,
    calculateBcHourlyWagePoints(effectiveHourlyWage)
  );

  // 8.5 Area of employment within B.C. (max 25)
  const areaBase =
    (input.areaOfEmployment && AREA_BASE_POINTS[input.areaOfEmployment]) || 0;
  const isArea2Or3 =
    input.areaOfEmployment === "area_2" || input.areaOfEmployment === "area_3";
  const areaRegionalBonus =
    isArea2Or3 && input.regionalBonus && input.regionalBonus !== "none" ? 10 : 0;
  const areaTotal = Math.min(
    BC_SI_SECTION_MAX.areaOfEmployment,
    areaBase + areaRegionalBonus
  );

  const humanCapitalTotal = Math.min(
    BC_SI_MAX_HUMAN_CAPITAL,
    workExperienceTotal + educationTotal + languageTotal
  );
  const economicTotal = Math.min(
    BC_SI_MAX_ECONOMIC,
    hourlyWageTotal + areaTotal
  );
  const totalScore = Math.min(BC_SI_MAX_SCORE, humanCapitalTotal + economicTotal);

  return {
    totalScore,
    maxScore: BC_SI_MAX_SCORE,
    humanCapitalTotal,
    economicTotal,
    effectiveHourlyWage,
    derivedClbBand: resolvedLang.band || null,
    lowestClb: resolvedLang.lowest,
    breakdown: {
      workExperienceBase,
      workExperienceCanadaBonus,
      workExperienceCurrentBcBonus,
      workExperienceTotal,
      educationBase,
      educationLocationBonus,
      educationDesignationBonus,
      educationTotal,
      languageBase,
      languageBilingualBonus,
      languageTotal,
      hourlyWageTotal,
      areaBase,
      areaRegionalBonus,
      areaTotal,
    },
  };
}

// ─── Appendix A: Limited Term Job Offers (Pages 61–62) ───────────────────────

export type BcAppendixAOccupation = {
  noc: string;
  title: string;
};

export type BcAppendixAGroup = {
  id: "university_professors" | "teachers" | "technology";
  title: string;
  criteria: string[];
  occupations: BcAppendixAOccupation[];
};

export const BC_APPENDIX_A_GENERAL_CRITERIA: string[] = [
  "Your job offer is for a single job in one of the occupations listed in this appendix",
  "Your job offer is at least one year in duration (365 days)",
  "There are at least 120 calendar days remaining on your job offer at the time of application",
  "You meet any relevant occupation-specific criteria listed in this appendix",
  "You meet all other program criteria",
];

/** Complete 38-occupation list from Appendix A, Guide Pages 61–62. */
export const BC_APPENDIX_A_GROUPS: BcAppendixAGroup[] = [
  {
    id: "university_professors",
    title: "University Professors and Lecturers",
    criteria: [
      "Your job offer must be from a public university in B.C.",
      "You must have a doctoral level degree",
    ],
    occupations: [{ noc: "41200", title: "University professors and lecturers" }],
  },
  {
    id: "teachers",
    title: "Teachers",
    criteria: ["For both these occupations, your job offer must be from a public K-12 school in B.C."],
    occupations: [
      { noc: "41220", title: "Secondary school teachers" },
      { noc: "41221", title: "Elementary school and kindergarten teachers" },
    ],
  },
  {
    id: "technology",
    title: "Technology",
    criteria: [],
    occupations: [
      { noc: "10030", title: "Telecommunication carriers managers" },
      { noc: "20012", title: "Computer and information systems managers" },
      { noc: "21100", title: "Physicists and astronomers" },
      { noc: "21210", title: "Mathematicians, statisticians and actuaries" },
      { noc: "21211", title: "Data scientists" },
      { noc: "21220", title: "Cybersecurity specialists" },
      { noc: "21221", title: "Business systems specialists" },
      { noc: "21222", title: "Information systems specialists" },
      { noc: "21223", title: "Database analysts and data administrators" },
      { noc: "21230", title: "Computer systems developers and programmers" },
      { noc: "21231", title: "Software engineers and designers" },
      { noc: "21232", title: "Software developers and programmers" },
      { noc: "21233", title: "Web designers" },
      { noc: "21234", title: "Web developers and programmers" },
      { noc: "21300", title: "Civil engineers" },
      { noc: "21301", title: "Mechanical engineers" },
      { noc: "21310", title: "Electrical and electronics engineers" },
      {
        noc: "21311",
        title: "Computer engineers (except software engineers and designers)",
      },
      { noc: "21320", title: "Chemical engineers" },
      { noc: "21399", title: "Other professional engineers" },
      { noc: "22110", title: "Biological technologists and technicians" },
      { noc: "22220", title: "Computer network and web technicians" },
      { noc: "22221", title: "User support technicians" },
      { noc: "22222", title: "Information systems testing technicians" },
      {
        noc: "22310",
        title: "Electrical and electronics engineering technologists and technicians",
      },
      { noc: "22312", title: "Industrial instrument technicians and mechanics" },
      {
        noc: "50011",
        title: "Managers – publishing, motion pictures, broadcasting and performing arts",
      },
      { noc: "51111", title: "Authors and writers (except technical)" },
      { noc: "51112", title: "Technical writers" },
      {
        noc: "51120",
        title: "Producers, directors, choreographers and related occupations",
      },
      {
        noc: "52119",
        title:
          "Other technical and coordinating occupations in motion pictures, broadcasting and the performing arts",
      },
      { noc: "52112", title: "Broadcast technicians" },
      { noc: "52113", title: "Audio and video recording technicians" },
      { noc: "52120", title: "Graphic designers and illustrators" },
      {
        noc: "53111",
        title:
          "Motion pictures, broadcasting, photography and performing arts assistants and operators",
      },
    ],
  },
];

export function lookupBcAppendixANoc(nocCode: string): {
  group: BcAppendixAGroup;
  occupation: BcAppendixAOccupation;
} | null {
  const cleaned = nocCode.trim();
  if (!cleaned) return null;
  for (const group of BC_APPENDIX_A_GROUPS) {
    const occupation = group.occupations.find((o) => o.noc === cleaned);
    if (occupation) {
      return { group, occupation };
    }
  }
  return null;
}
