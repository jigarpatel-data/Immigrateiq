/**
 * CRS AI interview question catalog — mirrors the classic form wizard
 * in src/app/(app)/crs-calculator/page.tsx (same options & branching).
 * Scoring stays in calculateCrs(); this module only defines questions + mapping.
 */

import {
  resolveFrenchAndEnglishScores,
  type CrsInput,
  type CrsOutput,
  type EducationLevel,
  type HighWageTier,
  type LanguageScores,
  type OfficialLanguageTestType,
} from "@/lib/crs";
import {
  getModuleScoreOptions,
  scoreToClb,
  LANGUAGE_TEST_OPTIONS as SHARED_LANGUAGE_TEST_OPTIONS,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export type CrsInterviewQuestionId =
  | "marital"
  | "spouse_canadian"
  | "spouse_coming"
  | "age"
  | "education"
  | "education_in_canada"
  | "education_in_canada_level"
  | "first_lang_recent"
  | "first_lang_test"
  | "first_lang_entry_mode"
  | "first_lang_raw_speaking"
  | "first_lang_raw_listening"
  | "first_lang_raw_reading"
  | "first_lang_raw_writing"
  | "first_lang_reading"
  | "first_lang_writing"
  | "first_lang_speaking"
  | "first_lang_listening"
  | "second_lang_test"
  | "second_lang_applicable"
  | "second_lang_entry_mode"
  | "second_lang_raw_speaking"
  | "second_lang_raw_listening"
  | "second_lang_raw_reading"
  | "second_lang_raw_writing"
  | "second_lang_reading"
  | "second_lang_writing"
  | "second_lang_speaking"
  | "second_lang_listening"
  | "canadian_work"
  | "canadian_work_high_wage"
  | "foreign_work"
  | "trade_certificate"
  | "job_offer"
  | "job_offer_high_wage"
  | "nomination"
  | "sibling"
  | "spouse_education"
  | "spouse_lang_reading"
  | "spouse_lang_writing"
  | "spouse_lang_speaking"
  | "spouse_lang_listening"
  | "spouse_canadian_work";

export type Option = { value: string | number | boolean; label: string };

export const EDUCATION_OPTIONS: { value: EducationLevel; label: string }[] = [
  { value: "less_than_high_school", label: "None, or less than secondary (high school)" },
  { value: "high_school", label: "Secondary diploma (high school graduation)" },
  {
    value: "one_year_postsecondary",
    label:
      "One-year program at a university, college, trade or technical school, or other institute",
  },
  {
    value: "two_year_postsecondary",
    label:
      "Two-year program at a university, college, trade or technical school, or other institute",
  },
  {
    value: "bachelor_or_3plus_year",
    label:
      "Bachelor's degree (three or more year program at a university, college, trade or technical school, or other institute)",
  },
  {
    value: "two_or_more_postsecondary",
    label:
      "Two or more certificates, diplomas or degrees. One must be for a program of three or more years",
  },
  {
    value: "masters_or_professional",
    label:
      "Master's degree, or professional degree needed to practice in a licensed profession",
  },
  { value: "phd", label: "Doctoral level university degree (PhD)" },
];

export const MARITAL_STATUS_OPTIONS = [
  { value: "never_married", label: "Never Married / Single", hasSpouse: false },
  { value: "married", label: "Married", hasSpouse: true },
  { value: "common_law", label: "Common-Law", hasSpouse: true },
  { value: "divorced", label: "Divorced / Separated", hasSpouse: false },
  { value: "legally_separated", label: "Legally Separated", hasSpouse: false },
  { value: "widowed", label: "Widowed", hasSpouse: false },
  { value: "annulled", label: "Annulled Marriage", hasSpouse: false },
] as const;

export const AGE_OPTIONS: Option[] = [
  { value: 17, label: "17 years of age or less" },
  { value: 18, label: "18 years of age" },
  { value: 19, label: "19 years of age" },
  ...Array.from({ length: 25 }, (_, i) => ({
    value: 20 + i,
    label: `${20 + i} years of age`,
  })),
  { value: 45, label: "45 years of age or more" },
];

export const CLB_OPTIONS: Option[] = [
  { value: 0, label: "Less than CLB 4" },
  { value: 4, label: "CLB 4 or 5" },
  { value: 6, label: "CLB 6" },
  { value: 7, label: "CLB 7" },
  { value: 8, label: "CLB 8" },
  { value: 9, label: "CLB 9" },
  { value: 10, label: "CLB 10 or more" },
];

export const CLB_SECOND_LANG_OPTIONS: Option[] = [
  { value: 0, label: "CLB 4 or less" },
  { value: 5, label: "CLB 5 or 6" },
  { value: 7, label: "CLB 7 or 8" },
  { value: 9, label: "CLB 9 or more" },
];

export const CANADIAN_WORK_OPTIONS: Option[] = [
  { value: 0, label: "None or less than a year" },
  { value: 1, label: "1 year" },
  { value: 2, label: "2 years" },
  { value: 3, label: "3 years" },
  { value: 4, label: "4 years" },
  { value: 5, label: "5 years or more" },
];

export const FOREIGN_WORK_OPTIONS: Option[] = [
  { value: 0, label: "None or less than a year" },
  { value: 1, label: "1 year" },
  { value: 2, label: "2 years" },
  { value: 3, label: "3 years or more" },
];

/** Special option values resolved server-side for the high-wage questions. */
export const HIGH_WAGE_PRIMARY_OPTION = "__primary";
export const HIGH_WAGE_SAME_OPTION = "__same";

const HIGH_WAGE_TIERS: HighWageTier[] = ["none", "tier_1_3x", "tier_1_5x", "tier_2x"];

export const CANADIAN_WORK_HIGH_WAGE_OPTIONS: Option[] = [
  { value: "none", label: "No — not in a high-wage occupation for 12+ months (+0 pts)" },
  {
    value: "tier_1_3x",
    label: "Yes — at least 1.3× (under 1.5×) the median wage (+20 pts)",
  },
  {
    value: "tier_1_5x",
    label: "Yes — at least 1.5× (under 2×) the median wage (+40 pts)",
  },
  { value: "tier_2x", label: "Yes — at least 2× the median wage (+70 pts)" },
];

export const JOB_OFFER_HIGH_WAGE_OPTIONS: Option[] = [
  { value: "none", label: "Not on the high-wage occupation list (0 pts)" },
  {
    value: "tier_1_3x",
    label: "At least 1.3× (under 1.5×) the median wage (50 pts)",
  },
  {
    value: "tier_1_5x",
    label: "At least 1.5× (under 2×) the median wage (70 pts)",
  },
  { value: "tier_2x", label: "At least 2× the median wage (100 pts)" },
];

export const EDUCATION_IN_CANADA_LEVEL_OPTIONS: Option[] = [
  { value: "secondary", label: "Secondary (high school) or less" },
  { value: "one_two_year", label: "One- or two-year diploma or certificate" },
  {
    value: "three_plus_year",
    label:
      "Degree, diploma or certificate of three years or longer OR Master's/professional/doctoral degree",
  },
];

export const LANGUAGE_TEST_OPTIONS: Option[] = [
  { value: "celpip_g", label: "CELPIP-G" },
  { value: "ielts", label: "IELTS" },
  { value: "pte_core", label: "PTE Core" },
  { value: "tef_canada", label: "TEF Canada" },
  { value: "tcf_canada", label: "TCF Canada" },
];

export const LANGUAGE_ENTRY_MODE_OPTIONS: Option[] = [
  { value: "test_scores", label: "Enter my test scores (convert to CLB/NCLC automatically)" },
  { value: "clb", label: "I already know my CLB / NCLC levels" },
];

export const YES_NO_OPTIONS: Option[] = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
];

/** Collected interview state (form-flow fields + CrsInput-ready patches). */
export type CrsInterviewCollected = {
  maritalStatus?: string;
  spouseCanadian?: boolean | null;
  spouseComing?: boolean | null;
  age?: number;
  education_level?: EducationLevel;
  educationInCanadaAnswer?: "yes" | "no";
  educationInCanadaLevel?: "secondary" | "one_two_year" | "three_plus_year";
  firstLangTestRecent?: "yes" | "no";
  firstLangTestType?: OfficialLanguageTestType;
  firstLangEntryMode?: "test_scores" | "clb";
  /** Raw test scores for first official language */
  first_lang_raw_reading?: number;
  first_lang_raw_writing?: number;
  first_lang_raw_speaking?: number;
  first_lang_raw_listening?: number;
  /** Per-ability CLB for first official language */
  first_lang_reading_clb?: number;
  first_lang_writing_clb?: number;
  first_lang_speaking_clb?: number;
  first_lang_listening_clb?: number;
  secondLangTestType?: OfficialLanguageTestType | "not_applicable";
  secondLangApplicable?: boolean;
  secondLangEntryMode?: "test_scores" | "clb";
  /** Raw test scores for second official language */
  second_lang_raw_reading?: number;
  second_lang_raw_writing?: number;
  second_lang_raw_speaking?: number;
  second_lang_raw_listening?: number;
  second_lang_reading_clb?: number;
  second_lang_writing_clb?: number;
  second_lang_speaking_clb?: number;
  second_lang_listening_clb?: number;
  canadian_work_experience_years?: number;
  foreign_work_experience_years?: number;
  has_trade_certificate_of_qualification?: boolean;
  /** IRCC high-wage tier for 12+ months of Canadian work (synced with job offer tier). */
  canadian_work_high_wage_tier?: HighWageTier;
  canadianWorkHighWageConfirmed?: boolean;
  has_valid_job_offer?: boolean;
  /** IRCC high-wage tier for the job offer (synced with Canadian work tier). */
  job_offer_high_wage_tier?: HighWageTier;
  jobOfferHighWageConfirmed?: boolean;
  selectedHighWageNocCode?: string;
  selectedHighWageJobTitle?: string;
  has_provincial_nomination?: boolean;
  has_sibling_in_canada?: boolean;
  spouse_education_level?: EducationLevel;
  spouse_lang_reading_clb?: number;
  spouse_lang_writing_clb?: number;
  spouse_lang_speaking_clb?: number;
  spouse_lang_listening_clb?: number;
  spouse_canadian_work_experience_years?: number;
};

export type QuestionDef = {
  id: CrsInterviewQuestionId;
  prompt: string;
  help?: string;
  options?: Option[];
  /** Free-form hint for the model (e.g. four CLB abilities). */
  answerShape?: string;
};

export const QUESTION_CATALOG: Record<CrsInterviewQuestionId, QuestionDef> = {
  marital: {
    id: "marital",
    prompt: "What is your marital status?",
    options: MARITAL_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  },
  spouse_canadian: {
    id: "spouse_canadian",
    prompt: "Is your spouse or common-law partner a Canadian citizen or permanent resident?",
    options: YES_NO_OPTIONS,
  },
  spouse_coming: {
    id: "spouse_coming",
    prompt: "Will your spouse or common-law partner come with you to Canada?",
    options: YES_NO_OPTIONS,
  },
  age: {
    id: "age",
    prompt: "How old are you?",
    options: AGE_OPTIONS,
  },
  education: {
    id: "education",
    prompt: "What is your highest level of education?",
    options: EDUCATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  },
  education_in_canada: {
    id: "education_in_canada",
    prompt: "Have you completed any education in Canada?",
    options: YES_NO_OPTIONS,
  },
  education_in_canada_level: {
    id: "education_in_canada_level",
    prompt: "What level of education did you complete in Canada?",
    options: EDUCATION_IN_CANADA_LEVEL_OPTIONS,
  },
  first_lang_recent: {
    id: "first_lang_recent",
    prompt:
      "Do you have official language test results (IELTS, CELPIP, PTE Core, TEF, or TCF) that are less than 2 years old?",
    options: YES_NO_OPTIONS,
  },
  first_lang_test: {
    id: "first_lang_test",
    prompt: "Which language test did you take for your first official language?",
    options: LANGUAGE_TEST_OPTIONS,
  },
  first_lang_entry_mode: {
    id: "first_lang_entry_mode",
    prompt:
      "How would you like to enter your first official language results?",
    options: LANGUAGE_ENTRY_MODE_OPTIONS,
  },
  first_lang_raw_speaking: {
    id: "first_lang_raw_speaking",
    prompt: "What is your first official language speaking score?",
    options: [],
  },
  first_lang_raw_listening: {
    id: "first_lang_raw_listening",
    prompt: "What is your first official language listening score?",
    options: [],
  },
  first_lang_raw_reading: {
    id: "first_lang_raw_reading",
    prompt: "What is your first official language reading score?",
    options: [],
  },
  first_lang_raw_writing: {
    id: "first_lang_raw_writing",
    prompt: "What is your first official language writing score?",
    options: [],
  },
  first_lang_reading: {
    id: "first_lang_reading",
    prompt: "What is your first official language CLB level for reading?",
    options: CLB_OPTIONS,
  },
  first_lang_writing: {
    id: "first_lang_writing",
    prompt: "What is your first official language CLB level for writing?",
    options: CLB_OPTIONS,
  },
  first_lang_speaking: {
    id: "first_lang_speaking",
    prompt: "What is your first official language CLB level for speaking?",
    options: CLB_OPTIONS,
  },
  first_lang_listening: {
    id: "first_lang_listening",
    prompt: "What is your first official language CLB level for listening?",
    options: CLB_OPTIONS,
  },
  second_lang_test: {
    id: "second_lang_test",
    prompt:
      "Which language test did you take for your second official language (less than 2 years old)?",
    options: [...LANGUAGE_TEST_OPTIONS, { value: "not_applicable", label: "Not applicable" }],
  },
  second_lang_applicable: {
    id: "second_lang_applicable",
    prompt:
      "Do you have test results for a second official language (English or French, whichever is not your first)?",
    options: YES_NO_OPTIONS,
  },
  second_lang_entry_mode: {
    id: "second_lang_entry_mode",
    prompt:
      "How would you like to enter your second official language results?",
    options: LANGUAGE_ENTRY_MODE_OPTIONS,
  },
  second_lang_raw_speaking: {
    id: "second_lang_raw_speaking",
    prompt: "What is your second official language speaking score?",
    options: [],
  },
  second_lang_raw_listening: {
    id: "second_lang_raw_listening",
    prompt: "What is your second official language listening score?",
    options: [],
  },
  second_lang_raw_reading: {
    id: "second_lang_raw_reading",
    prompt: "What is your second official language reading score?",
    options: [],
  },
  second_lang_raw_writing: {
    id: "second_lang_raw_writing",
    prompt: "What is your second official language writing score?",
    options: [],
  },
  second_lang_reading: {
    id: "second_lang_reading",
    prompt: "What is your second official language CLB level for reading?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  second_lang_writing: {
    id: "second_lang_writing",
    prompt: "What is your second official language CLB level for writing?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  second_lang_speaking: {
    id: "second_lang_speaking",
    prompt: "What is your second official language CLB level for speaking?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  second_lang_listening: {
    id: "second_lang_listening",
    prompt: "What is your second official language CLB level for listening?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  canadian_work: {
    id: "canadian_work",
    prompt: "How many years of skilled work experience in Canada do you have (in the last 10 years)?",
    options: CANADIAN_WORK_OPTIONS,
  },
  canadian_work_high_wage: {
    id: "canadian_work_high_wage",
    prompt:
      "In the last 10 years, do you have at least 1 year (1,560 hours) of Canadian skilled work experience in an occupation on IRCC's high-wage list? Choose the highest wage level that applies — or type your 5-digit NOC and I'll look it up.",
    help:
      "Based on the occupation's national median wage (NOC), not your personal salary. Experience can be non-continuous and combined across jobs (counted up to 30 hours/week). The same occupation is used for your job offer question.",
    options: CANADIAN_WORK_HIGH_WAGE_OPTIONS,
    answerShape:
      'Set canadian_work_high_wage_tier to one of "none", "tier_1_3x", "tier_1_5x", "tier_2x". Never guess a tier from a job title.',
  },
  foreign_work: {
    id: "foreign_work",
    prompt:
      "How many years of skilled foreign (non-Canadian) work experience do you have (in the last 10 years)?",
    options: FOREIGN_WORK_OPTIONS,
  },
  trade_certificate: {
    id: "trade_certificate",
    prompt: "Do you have a certificate of qualification in a trade occupation issued by a Canadian province or territory?",
    options: YES_NO_OPTIONS,
  },
  job_offer: {
    id: "job_offer",
    prompt:
      "Do you have a valid job offer in Canada? (As of November 3, 2026, no LMIA is needed. It must be full-time, non-seasonal, in a TEER 0–3 job, for at least 1 year.)",
    help:
      "Job offers only add CRS points if the occupation is on IRCC's high-wage list. A non-high-wage offer can still count for FSWP/FSTP eligibility.",
    options: YES_NO_OPTIONS,
  },
  job_offer_high_wage: {
    id: "job_offer_high_wage",
    prompt:
      "Which high-wage level is your job offer's occupation in? IRCC counts the higher of your Canadian work points or job offer points — never both. You can also type the 5-digit NOC.",
    help:
      "Synced with your Canadian work answer so the whole calculation uses one occupation.",
    options: JOB_OFFER_HIGH_WAGE_OPTIONS,
    answerShape:
      'Set job_offer_high_wage_tier to one of "none", "tier_1_3x", "tier_1_5x", "tier_2x". Never guess a tier from a job title.',
  },
  nomination: {
    id: "nomination",
    prompt: "Do you have a provincial nomination certificate?",
    options: YES_NO_OPTIONS,
  },
  sibling: {
    id: "sibling",
    prompt:
      "Do you have a sibling who is a Canadian citizen or permanent resident living in Canada?",
    options: YES_NO_OPTIONS,
  },
  spouse_education: {
    id: "spouse_education",
    prompt: "What is your spouse or partner's highest level of education?",
    options: EDUCATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  },
  spouse_lang_reading: {
    id: "spouse_lang_reading",
    prompt: "What is your spouse or partner's CLB level for reading?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  spouse_lang_writing: {
    id: "spouse_lang_writing",
    prompt: "What is your spouse or partner's CLB level for writing?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  spouse_lang_speaking: {
    id: "spouse_lang_speaking",
    prompt: "What is your spouse or partner's CLB level for speaking?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  spouse_lang_listening: {
    id: "spouse_lang_listening",
    prompt: "What is your spouse or partner's CLB level for listening?",
    options: CLB_SECOND_LANG_OPTIONS,
  },
  spouse_canadian_work: {
    id: "spouse_canadian_work",
    prompt: "How many years of Canadian skilled work experience does your spouse or partner have?",
    options: CANADIAN_WORK_OPTIONS,
  },
};

function maritalHasSpouse(status?: string): boolean {
  const opt = MARITAL_STATUS_OPTIONS.find((o) => o.value === status);
  return !!opt?.hasSpouse;
}

/** Spouse is included in the CRS application (same as form: has_spouse && !canadian && coming). */
export function spouseIncludedInApplication(c: CrsInterviewCollected): boolean {
  if (!maritalHasSpouse(c.maritalStatus)) return false;
  if (c.spouseCanadian === true) return false;
  if (c.spouseCanadian === false && c.spouseComing === false) return false;
  return c.spouseCanadian === false && c.spouseComing === true;
}

function isFrenchLanguageTest(test?: string): boolean {
  return test === "tef_canada" || test === "tcf_canada";
}

function isEnglishLanguageTest(test?: string): boolean {
  return test === "celpip_g" || test === "ielts" || test === "pte_core";
}

function getLanguageTestLabel(test?: string): string {
  if (!test) return "";
  return (
    SHARED_LANGUAGE_TEST_OPTIONS.find((t) => t.value === test)?.label ??
    LANGUAGE_TEST_OPTIONS.find((t) => t.value === test)?.label ??
    test
  );
}

/** CRS-specific raw score → CLB/NCLC conversion where below CLB/NCLC 4 maps to 0. */
export function crsScoreToClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  if (test === "ielts") {
    const mins: Record<LanguageModule, number> = {
      reading: 3.5,
      writing: 4.0,
      listening: 4.5,
      speaking: 4.0,
    };
    if (score < mins[module]) return 0;
    return scoreToClb(test, module, score);
  }
  if (test === "celpip_g") {
    if (score < 4) return 0;
    return scoreToClb(test, module, score);
  }
  if (test === "tef_canada") {
    const mins: Record<LanguageModule, number> = {
      reading: 306,
      writing: 268,
      listening: 306,
      speaking: 328,
    };
    if (score < mins[module]) return 0;
    return scoreToClb(test, module, score);
  }
  if (test === "tcf_canada") {
    const mins: Record<LanguageModule, number> = {
      reading: 342,
      writing: 4,
      listening: 331,
      speaking: 4,
    };
    if (score < mins[module]) return 0;
    return scoreToClb(test, module, score);
  }
  // pte_core: scoreToClb returns 3 below CLB 4, which scores 0 pts in crs.ts
  return scoreToClb(test, module, score);
}

function rawLangMeta(
  id: CrsInterviewQuestionId | null | undefined
): { slot: "first" | "second"; module: LanguageModule } | null {
  switch (id) {
    case "first_lang_raw_speaking":
      return { slot: "first", module: "speaking" };
    case "first_lang_raw_listening":
      return { slot: "first", module: "listening" };
    case "first_lang_raw_reading":
      return { slot: "first", module: "reading" };
    case "first_lang_raw_writing":
      return { slot: "first", module: "writing" };
    case "second_lang_raw_speaking":
      return { slot: "second", module: "speaking" };
    case "second_lang_raw_listening":
      return { slot: "second", module: "listening" };
    case "second_lang_raw_reading":
      return { slot: "second", module: "reading" };
    case "second_lang_raw_writing":
      return { slot: "second", module: "writing" };
    default:
      return null;
  }
}

export function isRawLanguageScoreQuestion(
  id: CrsInterviewQuestionId | null | undefined
): boolean {
  return rawLangMeta(id) !== null;
}

export function getQuestionPrompt(
  questionId: CrsInterviewQuestionId,
  collected?: CrsInterviewCollected
): string {
  const meta = rawLangMeta(questionId);
  if (meta) {
    const testType =
      meta.slot === "first"
        ? collected?.firstLangTestType
        : collected?.secondLangTestType !== "not_applicable"
          ? collected?.secondLangTestType
          : undefined;
    const label = getLanguageTestLabel(testType);
    if (label) {
      return meta.slot === "first"
        ? `What is your ${label} ${meta.module} score?`
        : `What is your second language (${label}) ${meta.module} score?`;
    }
  }
  return QUESTION_CATALOG[questionId].prompt;
}

export function getQuestionOptions(
  questionId: CrsInterviewQuestionId,
  collected?: CrsInterviewCollected
): Option[] {
  if (questionId === "second_lang_test") {
    const firstTest = collected?.firstLangTestType;
    const pool = isEnglishLanguageTest(firstTest)
      ? LANGUAGE_TEST_OPTIONS.filter((o) => isFrenchLanguageTest(String(o.value)))
      : isFrenchLanguageTest(firstTest)
        ? LANGUAGE_TEST_OPTIONS.filter((o) => isEnglishLanguageTest(String(o.value)))
        : LANGUAGE_TEST_OPTIONS;
    return [...pool, { value: "not_applicable", label: "Not applicable" }];
  }

  const meta = rawLangMeta(questionId);
  if (meta) {
    const testType =
      meta.slot === "first"
        ? collected?.firstLangTestType
        : collected?.secondLangTestType !== "not_applicable"
          ? collected?.secondLangTestType
          : undefined;
    if (!testType) return [];
    const isFrench = isFrenchLanguageTest(testType);
    const baseOpts = getModuleScoreOptions(testType, meta.module).map((o) => {
      if (testType === "ielts") {
        const clb = crsScoreToClb(testType, meta.module, o.value);
        return {
          value: o.value,
          label: clb > 0 ? `${o.label} (CLB ${clb})` : `${o.label} (Below CLB 4)`,
        };
      }
      return { value: o.value, label: o.label };
    });
    return [
      ...baseOpts,
      { value: 0, label: isFrench ? "Below NCLC 4" : "Below CLB 4" },
    ];
  }

  return QUESTION_CATALOG[questionId]?.options ?? [];
}

/** Backfill legacy interview sessions and keep raw test scores synced to CLB/NCLC levels. */
export function normalizeCrsCollected(
  input: CrsInterviewCollected
): CrsInterviewCollected {
  const c: CrsInterviewCollected = { ...input };

  if (
    c.firstLangTestRecent === "yes" &&
    !c.firstLangEntryMode &&
    (typeof c.first_lang_reading_clb === "number" ||
      typeof c.first_lang_writing_clb === "number" ||
      typeof c.first_lang_speaking_clb === "number" ||
      typeof c.first_lang_listening_clb === "number")
  ) {
    c.firstLangEntryMode = "clb";
  }

  if (!c.secondLangTestType) {
    if (c.secondLangApplicable === false) {
      c.secondLangTestType = "not_applicable";
    } else if (
      c.secondLangApplicable === true &&
      typeof c.second_lang_reading_clb === "number"
    ) {
      c.secondLangTestType = isFrenchLanguageTest(c.firstLangTestType)
        ? "ielts"
        : "tef_canada";
      if (!c.secondLangEntryMode) c.secondLangEntryMode = "clb";
    }
  }

  if (
    !c.secondLangEntryMode &&
    c.secondLangTestType &&
    c.secondLangTestType !== "not_applicable" &&
    (typeof c.second_lang_reading_clb === "number" ||
      typeof c.second_lang_writing_clb === "number" ||
      typeof c.second_lang_speaking_clb === "number" ||
      typeof c.second_lang_listening_clb === "number")
  ) {
    c.secondLangEntryMode = "clb";
  }

  if (c.secondLangTestType === "not_applicable") {
    c.secondLangApplicable = false;
  } else if (c.secondLangTestType) {
    c.secondLangApplicable = true;
  }

  // Sync any present raw test scores to CLB/NCLC (e.g. if AI populated raw scores directly)
  if (c.firstLangTestType) {
    if (typeof c.first_lang_raw_reading === "number") {
      c.first_lang_reading_clb = crsScoreToClb(c.firstLangTestType, "reading", c.first_lang_raw_reading);
    }
    if (typeof c.first_lang_raw_writing === "number") {
      c.first_lang_writing_clb = crsScoreToClb(c.firstLangTestType, "writing", c.first_lang_raw_writing);
    }
    if (typeof c.first_lang_raw_speaking === "number") {
      c.first_lang_speaking_clb = crsScoreToClb(c.firstLangTestType, "speaking", c.first_lang_raw_speaking);
    }
    if (typeof c.first_lang_raw_listening === "number") {
      c.first_lang_listening_clb = crsScoreToClb(c.firstLangTestType, "listening", c.first_lang_raw_listening);
    }
  }

  if (c.secondLangTestType && c.secondLangTestType !== "not_applicable") {
    if (typeof c.second_lang_raw_reading === "number") {
      c.second_lang_reading_clb = crsScoreToClb(c.secondLangTestType, "reading", c.second_lang_raw_reading);
    }
    if (typeof c.second_lang_raw_writing === "number") {
      c.second_lang_writing_clb = crsScoreToClb(c.secondLangTestType, "writing", c.second_lang_raw_writing);
    }
    if (typeof c.second_lang_raw_speaking === "number") {
      c.second_lang_speaking_clb = crsScoreToClb(c.secondLangTestType, "speaking", c.second_lang_raw_speaking);
    }
    if (typeof c.second_lang_raw_listening === "number") {
      c.second_lang_listening_clb = crsScoreToClb(c.secondLangTestType, "listening", c.second_lang_raw_listening);
    }
  }

  return c;
}

/** Ordered visible questions — mirrors crs-calculator visibleSteps. */
export function getVisibleQuestions(c: CrsInterviewCollected): CrsInterviewQuestionId[] {
  const steps: CrsInterviewQuestionId[] = ["marital"];

  if (maritalHasSpouse(c.maritalStatus)) {
    steps.push("spouse_canadian");
    if (c.spouseCanadian === false) steps.push("spouse_coming");
  }

  steps.push("age", "education", "education_in_canada");
  if (c.educationInCanadaAnswer === "yes") steps.push("education_in_canada_level");

  steps.push("first_lang_recent");
  if (c.firstLangTestRecent === "yes") {
    steps.push("first_lang_test", "first_lang_entry_mode");
    if (c.firstLangEntryMode === "test_scores" && c.firstLangTestType) {
      steps.push(
        "first_lang_raw_speaking",
        "first_lang_raw_listening",
        "first_lang_raw_reading",
        "first_lang_raw_writing"
      );
    } else if (c.firstLangEntryMode === "clb") {
      steps.push(
        "first_lang_reading",
        "first_lang_writing",
        "first_lang_speaking",
        "first_lang_listening"
      );
    }
    steps.push("second_lang_test");
    if (c.secondLangTestType && c.secondLangTestType !== "not_applicable") {
      steps.push("second_lang_entry_mode");
      if (c.secondLangEntryMode === "test_scores") {
        steps.push(
          "second_lang_raw_speaking",
          "second_lang_raw_listening",
          "second_lang_raw_reading",
          "second_lang_raw_writing"
        );
      } else if (c.secondLangEntryMode === "clb") {
        steps.push(
          "second_lang_reading",
          "second_lang_writing",
          "second_lang_speaking",
          "second_lang_listening"
        );
      }
    }
  }

  steps.push("canadian_work");
  if ((c.canadian_work_experience_years ?? 0) >= 1) steps.push("canadian_work_high_wage");
  steps.push("foreign_work", "trade_certificate", "job_offer");
  if (c.has_valid_job_offer === true) steps.push("job_offer_high_wage");
  steps.push("nomination", "sibling");

  if (spouseIncludedInApplication(c)) {
    steps.push(
      "spouse_education",
      "spouse_lang_reading",
      "spouse_lang_writing",
      "spouse_lang_speaking",
      "spouse_lang_listening",
      "spouse_canadian_work"
    );
  }

  return steps;
}

export function getNextQuestionId(
  c: CrsInterviewCollected,
  currentId: CrsInterviewQuestionId | null
): CrsInterviewQuestionId | null {
  const visible = getVisibleQuestions(c);
  if (!currentId) return visible[0] ?? null;
  const idx = visible.indexOf(currentId);
  if (idx < 0) return visible[0] ?? null;
  return visible[idx + 1] ?? null;
}

export function isQuestionAnswered(
  id: CrsInterviewQuestionId,
  c: CrsInterviewCollected
): boolean {
  switch (id) {
    case "marital":
      return !!c.maritalStatus;
    case "spouse_canadian":
      return c.spouseCanadian === true || c.spouseCanadian === false;
    case "spouse_coming":
      return c.spouseComing === true || c.spouseComing === false;
    case "age":
      return typeof c.age === "number";
    case "education":
      return !!c.education_level;
    case "education_in_canada":
      return c.educationInCanadaAnswer === "yes" || c.educationInCanadaAnswer === "no";
    case "education_in_canada_level":
      return !!c.educationInCanadaLevel;
    case "first_lang_recent":
      return c.firstLangTestRecent === "yes" || c.firstLangTestRecent === "no";
    case "first_lang_test":
      return !!c.firstLangTestType;
    case "first_lang_entry_mode":
      return c.firstLangEntryMode === "test_scores" || c.firstLangEntryMode === "clb";
    case "first_lang_raw_speaking":
      return typeof c.first_lang_raw_speaking === "number";
    case "first_lang_raw_listening":
      return typeof c.first_lang_raw_listening === "number";
    case "first_lang_raw_reading":
      return typeof c.first_lang_raw_reading === "number";
    case "first_lang_raw_writing":
      return typeof c.first_lang_raw_writing === "number";
    case "first_lang_reading":
      return typeof c.first_lang_reading_clb === "number";
    case "first_lang_writing":
      return typeof c.first_lang_writing_clb === "number";
    case "first_lang_speaking":
      return typeof c.first_lang_speaking_clb === "number";
    case "first_lang_listening":
      return typeof c.first_lang_listening_clb === "number";
    case "second_lang_test":
      return !!c.secondLangTestType;
    case "second_lang_applicable":
      return c.secondLangApplicable === true || c.secondLangApplicable === false;
    case "second_lang_entry_mode":
      return c.secondLangEntryMode === "test_scores" || c.secondLangEntryMode === "clb";
    case "second_lang_raw_speaking":
      return typeof c.second_lang_raw_speaking === "number";
    case "second_lang_raw_listening":
      return typeof c.second_lang_raw_listening === "number";
    case "second_lang_raw_reading":
      return typeof c.second_lang_raw_reading === "number";
    case "second_lang_raw_writing":
      return typeof c.second_lang_raw_writing === "number";
    case "second_lang_reading":
      return typeof c.second_lang_reading_clb === "number";
    case "second_lang_writing":
      return typeof c.second_lang_writing_clb === "number";
    case "second_lang_speaking":
      return typeof c.second_lang_speaking_clb === "number";
    case "second_lang_listening":
      return typeof c.second_lang_listening_clb === "number";
    case "canadian_work":
      return typeof c.canadian_work_experience_years === "number";
    case "foreign_work":
      return typeof c.foreign_work_experience_years === "number";
    case "trade_certificate":
      return typeof c.has_trade_certificate_of_qualification === "boolean";
    case "canadian_work_high_wage":
      return !!c.canadianWorkHighWageConfirmed;
    case "job_offer":
      return typeof c.has_valid_job_offer === "boolean";
    case "job_offer_high_wage":
      return !!c.jobOfferHighWageConfirmed;
    case "nomination":
      return typeof c.has_provincial_nomination === "boolean";
    case "sibling":
      return typeof c.has_sibling_in_canada === "boolean";
    case "spouse_education":
      return !!c.spouse_education_level;
    case "spouse_lang_reading":
      return typeof c.spouse_lang_reading_clb === "number";
    case "spouse_lang_writing":
      return typeof c.spouse_lang_writing_clb === "number";
    case "spouse_lang_speaking":
      return typeof c.spouse_lang_speaking_clb === "number";
    case "spouse_lang_listening":
      return typeof c.spouse_lang_listening_clb === "number";
    case "spouse_canadian_work":
      return typeof c.spouse_canadian_work_experience_years === "number";
    default:
      return false;
  }
}

/** First unanswered question in the visible path, or null if complete. */
export function getCurrentQuestionId(c: CrsInterviewCollected): CrsInterviewQuestionId | null {
  const visible = getVisibleQuestions(c);
  for (const id of visible) {
    if (!isQuestionAnswered(id, c)) return id;
  }
  return null;
}

export function isCrsInterviewComplete(c: CrsInterviewCollected): boolean {
  return getCurrentQuestionId(c) === null && getVisibleQuestions(c).length > 0 && !!c.maritalStatus;
}

function langScores(
  r?: number,
  w?: number,
  s?: number,
  l?: number,
  fallback = 0
): LanguageScores {
  return {
    reading_clb: typeof r === "number" ? r : fallback,
    writing_clb: typeof w === "number" ? w : fallback,
    speaking_clb: typeof s === "number" ? s : fallback,
    listening_clb: typeof l === "number" ? l : fallback,
  };
}

export function isStalePreNov2026Session(
  c: CrsInterviewCollected,
  result: CrsOutput | null | undefined,
  status: "in_progress" | "completed"
): boolean {
  if (status !== "completed") return false;
  return (
    result?.details?.labour_market_integration === undefined ||
    !isCrsInterviewComplete(c)
  );
}

function educationInCanadaYears(
  level?: "secondary" | "one_two_year" | "three_plus_year"
): number {
  if (level === "three_plus_year") return 3;
  if (level === "one_two_year") return 2;
  if (level === "secondary") return 0;
  return 0;
}

export function toCrsInput(c: CrsInterviewCollected): CrsInput | null {
  const norm = normalizeCrsCollected(c);
  if (!isCrsInterviewComplete(norm)) return null;
  if (typeof norm.age !== "number" || !norm.education_level) return null;

  const hasSpouse = spouseIncludedInApplication(norm);
  const firstLangRecent = norm.firstLangTestRecent === "yes";

  const firstLang = firstLangRecent
    ? langScores(
        norm.first_lang_reading_clb,
        norm.first_lang_writing_clb,
        norm.first_lang_speaking_clb,
        norm.first_lang_listening_clb,
        0
      )
    : langScores(0, 0, 0, 0, 0);

  let secondLang: LanguageScores | null = null;
  const secondLangTestType: OfficialLanguageTestType | "not_applicable" =
    firstLangRecent && norm.secondLangTestType ? norm.secondLangTestType : "not_applicable";
  if (firstLangRecent && secondLangTestType !== "not_applicable") {
    secondLang = langScores(
      norm.second_lang_reading_clb,
      norm.second_lang_writing_clb,
      norm.second_lang_speaking_clb,
      norm.second_lang_listening_clb,
      0
    );
  }

  const eduCanada =
    norm.educationInCanadaAnswer === "yes"
      ? {
          has_credential: true,
          years_of_study: educationInCanadaYears(norm.educationInCanadaLevel),
        }
      : { has_credential: false, years_of_study: 0 };

  const baseInput: CrsInput = {
    has_spouse: hasSpouse,
    age: norm.age,
    education_level: norm.education_level,
    first_official_language: firstLang,
    first_language_test_less_than_two_years: firstLangRecent,
    first_language_test_type: norm.firstLangTestType,
    second_language_test_type: secondLangTestType,
    second_official_language: secondLang,
    canadian_work_experience_years: norm.canadian_work_experience_years ?? 0,
    foreign_work_experience_years: norm.foreign_work_experience_years ?? 0,
    spouse_is_canadian_pr_or_citizen: norm.spouseCanadian === true,
    spouse: hasSpouse
      ? {
          education_level: norm.spouse_education_level ?? "high_school",
          first_official_language: langScores(
            norm.spouse_lang_reading_clb,
            norm.spouse_lang_writing_clb,
            norm.spouse_lang_speaking_clb,
            norm.spouse_lang_listening_clb,
            0
          ),
          canadian_work_experience_years: norm.spouse_canadian_work_experience_years ?? 0,
        }
      : null,
    has_trade_certificate_of_qualification: !!norm.has_trade_certificate_of_qualification,
    has_sibling_in_canada: !!norm.has_sibling_in_canada,
    french: {
      nclc_reading: 0,
      nclc_writing: 0,
      nclc_speaking: 0,
      nclc_listening: 0,
    },
    education_in_canada: eduCanada,
    has_provincial_nomination: !!norm.has_provincial_nomination,
    has_valid_job_offer: !!norm.has_valid_job_offer,
    canadian_work_high_wage_tier:
      (norm.canadian_work_experience_years ?? 0) >= 1
        ? norm.canadian_work_high_wage_tier ?? "none"
        : "none",
    job_offer_high_wage_tier: norm.has_valid_job_offer
      ? norm.job_offer_high_wage_tier ?? "none"
      : "none",
  };

  const { french } = resolveFrenchAndEnglishScores(baseInput);
  return {
    ...baseInput,
    french: {
      nclc_reading: french.reading_clb,
      nclc_writing: french.writing_clb,
      nclc_speaking: french.speaking_clb,
      nclc_listening: french.listening_clb,
    },
  };
}

/** Progress for UI: answered / total visible. */
export function getInterviewProgress(c: CrsInterviewCollected): {
  answered: number;
  total: number;
  currentId: CrsInterviewQuestionId | null;
  currentLabel: string;
} {
  const visible = getVisibleQuestions(c);
  const answered = visible.filter((id) => isQuestionAnswered(id, c)).length;
  const currentId = getCurrentQuestionId(c);
  return {
    answered,
    total: visible.length,
    currentId,
    currentLabel: currentId ? getQuestionPrompt(currentId, c) : "Complete",
  };
}

/** Compact catalog text for Genkit prompts. */
export function formatCatalogForPrompt(
  questionId: CrsInterviewQuestionId,
  collected?: CrsInterviewCollected
): string {
  const q = QUESTION_CATALOG[questionId];
  const prompt = getQuestionPrompt(questionId, collected);
  const options = getQuestionOptions(questionId, collected);
  const opts =
    options.length > 0
      ? options.map((o) => `- ${JSON.stringify(o.value)}: ${o.label}`).join("\n")
      : "(see answerShape)";
  return [
    `Question ID: ${q.id}`,
    `Ask the user: ${prompt}`,
    q.help ? `Help: ${q.help}` : "",
    q.answerShape ? `Answer shape: ${q.answerShape}` : "",
    `Allowed options:\n${opts}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function mergeAnswerUpdate(
  current: CrsInterviewCollected,
  update: Partial<CrsInterviewCollected> | null | undefined
): CrsInterviewCollected {
  if (!update) return current;
  return { ...current, ...update };
}

/** Serializable choice chips for the interview UI. */
export type InterviewChoiceOption = {
  value: string;
  label: string;
};

export function getInterviewChoiceOptions(
  questionId: CrsInterviewQuestionId | null,
  collected?: CrsInterviewCollected
): InterviewChoiceOption[] {
  if (!questionId) return [];
  const options = getQuestionOptions(questionId, collected);
  if (!options.length) return [];
  return options.map((o) => ({
    value: String(o.value),
    label: o.label,
  }));
}

/**
 * Map a clicked catalog option into collected-answer fields.
 */
export function applyChoiceSelection(
  questionId: CrsInterviewQuestionId,
  rawValue: string,
  collected?: CrsInterviewCollected
): Partial<CrsInterviewCollected> | null {
  const options = getQuestionOptions(questionId, collected);
  if (!options.length) return null;

  const match = options.find((o) => String(o.value) === rawValue);
  if (!match) return null;
  const v = match.value;

  const rawMeta = rawLangMeta(questionId);
  if (rawMeta) {
    const score = Number(v);
    const testType =
      rawMeta.slot === "first"
        ? collected?.firstLangTestType
        : collected?.secondLangTestType !== "not_applicable"
          ? collected?.secondLangTestType
          : undefined;
    if (!testType) return null;
    const clb = crsScoreToClb(testType, rawMeta.module, score);
    if (rawMeta.slot === "first") {
      return {
        [`first_lang_raw_${rawMeta.module}`]: score,
        [`first_lang_${rawMeta.module}_clb`]: clb,
      } as Partial<CrsInterviewCollected>;
    }
    return {
      [`second_lang_raw_${rawMeta.module}`]: score,
      [`second_lang_${rawMeta.module}_clb`]: clb,
    } as Partial<CrsInterviewCollected>;
  }

  switch (questionId) {
    case "marital":
      return { maritalStatus: String(v) };
    case "spouse_canadian":
      return { spouseCanadian: v === true || v === "true" };
    case "spouse_coming":
      return { spouseComing: v === true || v === "true" };
    case "age":
      return { age: Number(v) };
    case "education":
      return { education_level: v as EducationLevel };
    case "education_in_canada":
      return { educationInCanadaAnswer: v === true || v === "true" ? "yes" : "no" };
    case "education_in_canada_level":
      return {
        educationInCanadaLevel: v as "secondary" | "one_two_year" | "three_plus_year",
      };
    case "first_lang_recent":
      return { firstLangTestRecent: v === true || v === "true" ? "yes" : "no" };
    case "first_lang_test":
      return {
        firstLangTestType: v as OfficialLanguageTestType,
      };
    case "first_lang_entry_mode":
      return {
        firstLangEntryMode: v as "test_scores" | "clb",
      };
    case "first_lang_reading":
      return { first_lang_reading_clb: Number(v) };
    case "first_lang_writing":
      return { first_lang_writing_clb: Number(v) };
    case "first_lang_speaking":
      return { first_lang_speaking_clb: Number(v) };
    case "first_lang_listening":
      return { first_lang_listening_clb: Number(v) };
    case "second_lang_test": {
      const test = String(v) as OfficialLanguageTestType | "not_applicable";
      return {
        secondLangTestType: test,
        secondLangApplicable: test !== "not_applicable",
      };
    }
    case "second_lang_entry_mode":
      return {
        secondLangEntryMode: v as "test_scores" | "clb",
      };
    case "second_lang_applicable":
      return { secondLangApplicable: v === true || v === "true" };
    case "second_lang_reading":
      return { second_lang_reading_clb: Number(v) };
    case "second_lang_writing":
      return { second_lang_writing_clb: Number(v) };
    case "second_lang_speaking":
      return { second_lang_speaking_clb: Number(v) };
    case "second_lang_listening":
      return { second_lang_listening_clb: Number(v) };
    case "canadian_work":
      return { canadian_work_experience_years: Number(v) };
    case "foreign_work":
      return { foreign_work_experience_years: Number(v) };
    case "trade_certificate":
      return { has_trade_certificate_of_qualification: v === true || v === "true" };
    case "canadian_work_high_wage":
    case "job_offer_high_wage":
      return applyHighWageTierSelection(questionId, String(v));
    case "job_offer":
      return { has_valid_job_offer: v === true || v === "true" };
    case "nomination":
      return { has_provincial_nomination: v === true || v === "true" };
    case "sibling":
      return { has_sibling_in_canada: v === true || v === "true" };
    case "spouse_education":
      return { spouse_education_level: v as EducationLevel };
    case "spouse_lang_reading":
      return { spouse_lang_reading_clb: Number(v) };
    case "spouse_lang_writing":
      return { spouse_lang_writing_clb: Number(v) };
    case "spouse_lang_speaking":
      return { spouse_lang_speaking_clb: Number(v) };
    case "spouse_lang_listening":
      return { spouse_lang_listening_clb: Number(v) };
    case "spouse_canadian_work":
      return { spouse_canadian_work_experience_years: Number(v) };
    default:
      return null;
  }
}


export function isHighWageQuestion(
  id: CrsInterviewQuestionId | null | undefined
): id is "canadian_work_high_wage" | "job_offer_high_wage" {
  return id === "canadian_work_high_wage" || id === "job_offer_high_wage";
}

export function isHighWageTier(value: unknown): value is HighWageTier {
  return typeof value === "string" && (HIGH_WAGE_TIERS as string[]).includes(value);
}

/**
 * One occupation for the whole calculation: answering either high-wage question
 * sets BOTH tiers, and marks only the asked question as confirmed.
 * Pass `nocMeta` to store the selected NOC label, or `null` to clear any prior label.
 */
export function applyHighWageTierSelection(
  questionId: "canadian_work_high_wage" | "job_offer_high_wage",
  tier: string,
  nocMeta?: { nocCode: string; jobTitle: string } | null
): Partial<CrsInterviewCollected> | null {
  if (!isHighWageTier(tier)) return null;
  return {
    canadian_work_high_wage_tier: tier,
    job_offer_high_wage_tier: tier,
    ...(questionId === "canadian_work_high_wage"
      ? { canadianWorkHighWageConfirmed: true }
      : { jobOfferHighWageConfirmed: true }),
    ...(nocMeta === null
      ? { selectedHighWageNocCode: "", selectedHighWageJobTitle: "" }
      : nocMeta
        ? {
            selectedHighWageNocCode: nocMeta.nocCode,
            selectedHighWageJobTitle: nocMeta.jobTitle,
          }
        : {}),
  };
}
