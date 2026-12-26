/**
 * OWPS AI interview question catalog — mirrors the classic Workforce Priority form.
 * Scoring stays in calculateOntarioWorkforcePriority(); this module defines questions + mapping.
 */

import type {
  OntarioWorkforcePriorityInput,
  OwpsApplicantType,
  OwpsCanadianCredentials,
  OwpsClbAbility,
  OwpsEducationLevel,
  OwpsEarningsHistory,
  OwpsJobOfferTenure,
  OwpsLegalStatus,
  OwpsMedicalPractice,
  OwpsNocCategory,
  OwpsNocTeer,
  OwpsOfficialLanguages,
  OwpsOntarioGeneralWork,
  OwpsRegion,
  OwpsWageRange,
} from "@/lib/ontario-workforce-priority";
import {
  deriveOwpsClbLevelFromAbilities,
  normalizeOwpsEarningsHistory,
} from "@/lib/ontario-workforce-priority";
import {
  LANGUAGE_TEST_OPTIONS,
  convertModuleScoresToClb,
  getModuleScoreOptions,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";

export type OwpsLanguageEntryMode = "clb" | "test_scores";

export type OwpsInterviewQuestionId =
  | "applicant_type"
  | "noc_teer"
  | "noc_category"
  | "hourly_wage"
  | "job_offer_tenure"
  | "ontario_general_work"
  | "medical_practice"
  | "earnings_history"
  | "legal_status"
  | "highest_education"
  | "canadian_credentials"
  | "language_entry_mode"
  | "language_test_type"
  | "lang_reading"
  | "lang_writing"
  | "lang_listening"
  | "lang_speaking"
  | "lang_raw_reading"
  | "lang_raw_writing"
  | "lang_raw_listening"
  | "lang_raw_speaking"
  | "knowledge_of_languages"
  | "work_or_practice_region";

export type Option = { value: string; label: string };

export type InterviewChoiceOption = { value: string; label: string };

export type OwpsInterviewCollected = {
  applicantType?: OwpsApplicantType;
  nocTeer?: OwpsNocTeer;
  nocCategory?: OwpsNocCategory;
  wageRange?: OwpsWageRange;
  jobOfferTenure?: OwpsJobOfferTenure;
  ontarioGeneralWork?: OwpsOntarioGeneralWork;
  medicalPractice?: OwpsMedicalPractice;
  earningsHistory?: OwpsEarningsHistory;
  legalStatus?: OwpsLegalStatus;
  educationLevel?: OwpsEducationLevel;
  canadianCredentials?: OwpsCanadianCredentials;
  languageEntryMode?: OwpsLanguageEntryMode;
  languageTestType?: LanguageTestType;
  clbReading?: OwpsClbAbility;
  clbWriting?: OwpsClbAbility;
  clbListening?: OwpsClbAbility;
  clbSpeaking?: OwpsClbAbility;
  rawReading?: number;
  rawWriting?: number;
  rawListening?: number;
  rawSpeaking?: number;
  officialLanguages?: OwpsOfficialLanguages;
  region?: OwpsRegion;
};

function clampOwpsClb(n: number): OwpsClbAbility {
  return Math.min(10, Math.max(4, Math.round(n))) as OwpsClbAbility;
}

/** Backfill languageEntryMode for older interviews that only stored CLB abilities. */
export function normalizeOwpsCollected(
  c: OwpsInterviewCollected
): OwpsInterviewCollected {
  let next = c;
  if (c.earningsHistory) {
    const normalizedEarnings = normalizeOwpsEarningsHistory(c.earningsHistory);
    if (normalizedEarnings && normalizedEarnings !== c.earningsHistory) {
      next = { ...next, earningsHistory: normalizedEarnings };
    }
  }
  if (
    !next.languageEntryMode &&
    typeof next.clbReading === "number" &&
    typeof next.clbWriting === "number" &&
    typeof next.clbListening === "number" &&
    typeof next.clbSpeaking === "number"
  ) {
    return { ...next, languageEntryMode: "clb" };
  }
  return next;
}

/** Derive CLB abilities from raw test scores when all four modules are present. */
export function applyRawScoresToClbAbilities(
  c: OwpsInterviewCollected
): OwpsInterviewCollected {
  if (
    c.languageEntryMode !== "test_scores" ||
    !c.languageTestType ||
    typeof c.rawReading !== "number" ||
    typeof c.rawWriting !== "number" ||
    typeof c.rawListening !== "number" ||
    typeof c.rawSpeaking !== "number"
  ) {
    return c;
  }
  const converted = convertModuleScoresToClb(c.languageTestType, {
    reading: c.rawReading,
    writing: c.rawWriting,
    listening: c.rawListening,
    speaking: c.rawSpeaking,
  });
  return {
    ...c,
    clbReading: clampOwpsClb(converted.reading),
    clbWriting: clampOwpsClb(converted.writing),
    clbListening: clampOwpsClb(converted.listening),
    clbSpeaking: clampOwpsClb(converted.speaking),
  };
}

export type QuestionDef = {
  id: OwpsInterviewQuestionId;
  prompt: string;
  help?: string;
  options: Option[];
};

export const APPLICANT_TYPE_OPTIONS: Option[] = [
  {
    value: "job_offer",
    label: "With an Ontario job offer",
  },
  {
    value: "physician",
    label: "As a self-employed physician (without a job offer)",
  },
];

export const NOC_TEER_OPTIONS: Option[] = [
  { value: "0_1", label: "NOC TEER 0 or 1" },
  { value: "2_3", label: "NOC TEER 2 or 3" },
  { value: "4", label: "NOC TEER 4" },
  { value: "5", label: "NOC TEER 5" },
];

export const NOC_CATEGORY_OPTIONS: Option[] = [
  { value: "3", label: "Occupational Category 3" },
  { value: "7", label: "Occupational Category 7" },
  { value: "2", label: "Occupational Category 2" },
  { value: "0_1_4_8_9", label: "Occupational Category 0, 1, 4, 8, or 9" },
  { value: "5_6", label: "Occupational Category 5 or 6" },
];

export const WAGE_OPTIONS: Option[] = [
  { value: "40_plus", label: "$40 per hour or higher" },
  { value: "35_to_39", label: "$35 to $39.99 per hour" },
  { value: "30_to_34", label: "$30 to $34.99 per hour" },
  { value: "25_to_29", label: "$25 to $29.99 per hour" },
  { value: "20_to_24", label: "$20 to $24.99 per hour" },
  { value: "under_20", label: "Less than $20 per hour" },
];

export const JOB_OFFER_TENURE_OPTIONS: Option[] = [
  { value: "over_24", label: "Over 24 months working in the job offer position" },
  { value: "13_to_24", label: "13 to 24 months working in the job offer position" },
  { value: "6_to_12", label: "6 to 12 months working in the job offer position" },
  {
    value: "under_6_or_not_in_position",
    label: "Less than 6 months in the job offer position, or not currently working in it",
  },
];

export const ONTARIO_GENERAL_WORK_OPTIONS: Option[] = [
  { value: "over_24", label: "Over 24 months working in Ontario" },
  { value: "13_to_24", label: "13 to 24 months working in Ontario" },
  { value: "6_to_12", label: "6 to 12 months working in Ontario" },
  {
    value: "under_6_or_none",
    label: "Less than 6 months working in Ontario, or not currently working in Ontario",
  },
];

export const MEDICAL_PRACTICE_OPTIONS: Option[] = [
  {
    value: "over_24",
    label: "Over 24 months (2 years or more) cumulative medical practice in Ontario",
  },
  {
    value: "13_to_24",
    label: "13 months up to 24 months cumulative medical practice in Ontario",
  },
  {
    value: "6_to_12",
    label: "6 months up to 12 months cumulative medical practice in Ontario",
  },
  {
    value: "under_6",
    label: "Less than 6 months cumulative medical practice in Ontario",
  },
];

export const EARNINGS_OPTIONS: Option[] = [
  { value: "80k_plus", label: "$80k or more earnings in a year (CRA Notice of Assessment)" },
  { value: "70_to_79", label: "$70k to $79,999 earnings in a year" },
  { value: "50_to_69", label: "$50k to $69,999 earnings in a year" },
  { value: "30_to_49", label: "$30k to $49,999 earnings in a year" },
  { value: "under_30", label: "Under $30k earnings in a year" },
];

export const LEGAL_STATUS_OPTIONS: Option[] = [
  { value: "work_permit", label: "With valid work permit" },
  { value: "study_permit", label: "With valid study permit" },
  { value: "neither", label: "Without valid work or study permit" },
];

export const EDUCATION_OPTIONS: Option[] = [
  {
    value: "doctorate_or_medicine",
    label:
      "Doctorate or degree in medicine, dentistry, veterinary medicine, or optometry",
  },
  { value: "masters", label: "Master's degree" },
  {
    value: "bachelor_or_above_bachelor",
    label:
      "Bachelor's degree or equivalent, or university certificate/diploma above bachelor level",
  },
  {
    value: "college_trade_or_below_bachelor",
    label:
      "Ontario College Graduate Certificate, university certificate/diploma below bachelor, college/CEGEP diploma, or apprenticeship/trades certificate",
  },
  { value: "less_than_college", label: "Less than college or trade certificate" },
];

export const CANADIAN_CREDENTIALS_OPTIONS: Option[] = [
  {
    value: "more_than_one",
    label: "More than one Canadian post-secondary credential (each at least 1 year full-time)",
  },
  {
    value: "one",
    label: "One Canadian post-secondary credential (at least 1 year full-time)",
  },
  { value: "none", label: "No Canadian post-secondary credential" },
];

/** Per-ability CLB options for OWPS language scoring. */
export const CLB_ABILITY_OPTIONS: Option[] = [
  { value: "10", label: "CLB 10 or higher" },
  { value: "9", label: "CLB 9" },
  { value: "8", label: "CLB 8" },
  { value: "7", label: "CLB 7" },
  { value: "6", label: "CLB 6" },
  { value: "5", label: "CLB 5" },
  { value: "4", label: "CLB 4 or lower" },
];

/** @deprecated Kept for older UI references; prefer CLB_ABILITY_OPTIONS. */
export const CLB_OPTIONS = CLB_ABILITY_OPTIONS;

export const LANGUAGE_ENTRY_MODE_OPTIONS: Option[] = [
  { value: "clb", label: "I know my CLB / NCLC for each module" },
  {
    value: "test_scores",
    label: "Enter my language test scores (convert to CLB)",
  },
];

export const LANGUAGE_TEST_TYPE_OPTIONS: Option[] = LANGUAGE_TEST_OPTIONS.map((t) => ({
  value: t.value,
  label: t.label,
}));

export const OFFICIAL_LANGUAGES_OPTIONS: Option[] = [
  {
    value: "two",
    label: "2 official languages (both tests at least CLB 6 in all four abilities)",
  },
  { value: "one", label: "1 official language" },
];

export const REGION_OPTIONS: Option[] = [
  { value: "northern_ontario", label: "Northern Ontario" },
  { value: "eastern_ontario", label: "Eastern Ontario" },
  { value: "central_ontario", label: "Central Ontario outside GTA" },
  { value: "southwestern_ontario", label: "Southwestern Ontario" },
  { value: "inside_gta", label: "Inside GTA (except Toronto)" },
  { value: "toronto", label: "Toronto" },
];

export const QUESTION_CATALOG: Record<OwpsInterviewQuestionId, QuestionDef> = {
  applicant_type: {
    id: "applicant_type",
    prompt:
      "How are you applying under the Ontario Workforce Priority stream?",
    options: APPLICANT_TYPE_OPTIONS,
  },
  noc_teer: {
    id: "noc_teer",
    prompt: "What is the NOC TEER category of your job offer (or physician occupation)?",
    help: "TEER is the second digit of the 5-digit NOC. Use the NOC search above if you are unsure. Self-employed physicians are typically TEER 0 or 1.",
    options: NOC_TEER_OPTIONS,
  },
  noc_category: {
    id: "noc_category",
    prompt: "What is the NOC broad occupational category (first digit of the NOC)?",
    help: "Use the NOC search if you are unsure. Health occupations are typically Category 3.",
    options: NOC_CATEGORY_OPTIONS,
  },
  hourly_wage: {
    id: "hourly_wage",
    prompt: "What is the hourly wage of your job offer?",
    options: WAGE_OPTIONS,
  },
  job_offer_tenure: {
    id: "job_offer_tenure",
    prompt: "How long have you been working in the job offer employment position in Ontario?",
    options: JOB_OFFER_TENURE_OPTIONS,
  },
  ontario_general_work: {
    id: "ontario_general_work",
    prompt:
      "How long have you been working in Ontario overall? (Used when you have less than 6 months in the job offer position.)",
    options: ONTARIO_GENERAL_WORK_OPTIONS,
  },
  medical_practice: {
    id: "medical_practice",
    prompt: "How long have you had cumulative medical practice in Ontario?",
    options: MEDICAL_PRACTICE_OPTIONS,
  },
  earnings_history: {
    id: "earnings_history",
    prompt:
      "Based on a CRA Notice of Assessment in the last 5 years, what was your highest annual earnings?",
    options: EARNINGS_OPTIONS,
  },
  legal_status: {
    id: "legal_status",
    prompt: "What is your current legal status in Canada?",
    options: LEGAL_STATUS_OPTIONS,
  },
  highest_education: {
    id: "highest_education",
    prompt:
      "What is your highest level of education? (Canadian credential or ECA required for points.)",
    options: EDUCATION_OPTIONS,
  },
  canadian_credentials: {
    id: "canadian_credentials",
    prompt:
      "How many Canadian post-secondary education credentials do you have from an eligible institution that took at least one year full-time to complete?",
    options: CANADIAN_CREDENTIALS_OPTIONS,
  },
  language_entry_mode: {
    id: "language_entry_mode",
    prompt:
      "How do you want to enter language ability? You can enter CLB/NCLC for each module, or enter your language test scores and we will convert them.",
    options: LANGUAGE_ENTRY_MODE_OPTIONS,
  },
  language_test_type: {
    id: "language_test_type",
    prompt: "Which approved language test will you use?",
    help: "TEF Canada uses the post–December 10, 2023 equivalency table.",
    options: LANGUAGE_TEST_TYPE_OPTIONS,
  },
  lang_reading: {
    id: "lang_reading",
    prompt:
      "What is your official language CLB level for reading? (If you tested in both English and French, use the higher of the two tests.)",
    options: CLB_ABILITY_OPTIONS,
  },
  lang_writing: {
    id: "lang_writing",
    prompt: "What is your official language CLB level for writing?",
    options: CLB_ABILITY_OPTIONS,
  },
  lang_listening: {
    id: "lang_listening",
    prompt: "What is your official language CLB level for listening?",
    options: CLB_ABILITY_OPTIONS,
  },
  lang_speaking: {
    id: "lang_speaking",
    prompt: "What is your official language CLB level for speaking?",
    options: CLB_ABILITY_OPTIONS,
  },
  lang_raw_reading: {
    id: "lang_raw_reading",
    prompt: "What is your reading score on that language test?",
    options: [],
  },
  lang_raw_writing: {
    id: "lang_raw_writing",
    prompt: "What is your writing score on that language test?",
    options: [],
  },
  lang_raw_listening: {
    id: "lang_raw_listening",
    prompt: "What is your listening score on that language test?",
    options: [],
  },
  lang_raw_speaking: {
    id: "lang_raw_speaking",
    prompt: "What is your speaking score on that language test?",
    options: [],
  },
  knowledge_of_languages: {
    id: "knowledge_of_languages",
    prompt:
      "Do you have knowledge of one or two official languages? For 2 languages, you need at least CLB 6 in all four abilities on both English and French tests.",
    options: OFFICIAL_LANGUAGES_OPTIONS,
  },
  work_or_practice_region: {
    id: "work_or_practice_region",
    prompt:
      "Where is your job offer work location (or, for self-employed physicians, your Ontario practice address per OHIP billing)?",
    options: REGION_OPTIONS,
  },
};

export function getVisibleQuestions(c: OwpsInterviewCollected): OwpsInterviewQuestionId[] {
  const steps: OwpsInterviewQuestionId[] = ["applicant_type"];
  if (!c.applicantType) return steps;

  const languageSteps = (): OwpsInterviewQuestionId[] => {
    const lang: OwpsInterviewQuestionId[] = ["language_entry_mode"];
    if (c.languageEntryMode === "clb") {
      lang.push("lang_reading", "lang_writing", "lang_listening", "lang_speaking");
    } else if (c.languageEntryMode === "test_scores") {
      lang.push("language_test_type");
      if (c.languageTestType) {
        lang.push(
          "lang_raw_reading",
          "lang_raw_writing",
          "lang_raw_listening",
          "lang_raw_speaking"
        );
      }
    }
    return lang;
  };

  if (c.applicantType === "physician") {
    steps.push(
      "medical_practice",
      "noc_teer",
      "noc_category",
      "earnings_history",
      "legal_status",
      "highest_education",
      "canadian_credentials",
      ...languageSteps(),
      "knowledge_of_languages",
      "work_or_practice_region"
    );
    return steps;
  }

  // Job offer path
  steps.push("noc_teer", "noc_category", "hourly_wage", "job_offer_tenure");
  if (c.jobOfferTenure === "under_6_or_not_in_position") {
    steps.push("ontario_general_work");
  }
  steps.push(
    "earnings_history",
    "legal_status",
    "highest_education",
    "canadian_credentials",
    ...languageSteps(),
    "knowledge_of_languages",
    "work_or_practice_region"
  );
  return steps;
}

export function isQuestionAnswered(
  id: OwpsInterviewQuestionId,
  c: OwpsInterviewCollected
): boolean {
  switch (id) {
    case "applicant_type":
      return c.applicantType === "physician" || c.applicantType === "job_offer";
    case "noc_teer":
      return !!c.nocTeer;
    case "noc_category":
      return !!c.nocCategory;
    case "hourly_wage":
      return !!c.wageRange;
    case "job_offer_tenure":
      return !!c.jobOfferTenure;
    case "ontario_general_work":
      return !!c.ontarioGeneralWork;
    case "medical_practice":
      return !!c.medicalPractice;
    case "earnings_history":
      return !!c.earningsHistory;
    case "legal_status":
      return !!c.legalStatus;
    case "highest_education":
      return !!c.educationLevel;
    case "canadian_credentials":
      return !!c.canadianCredentials;
    case "language_entry_mode":
      return c.languageEntryMode === "clb" || c.languageEntryMode === "test_scores";
    case "language_test_type":
      return !!c.languageTestType;
    case "lang_reading":
      return typeof c.clbReading === "number";
    case "lang_writing":
      return typeof c.clbWriting === "number";
    case "lang_listening":
      return typeof c.clbListening === "number";
    case "lang_speaking":
      return typeof c.clbSpeaking === "number";
    case "lang_raw_reading":
      return typeof c.rawReading === "number";
    case "lang_raw_writing":
      return typeof c.rawWriting === "number";
    case "lang_raw_listening":
      return typeof c.rawListening === "number";
    case "lang_raw_speaking":
      return typeof c.rawSpeaking === "number";
    case "knowledge_of_languages":
      return !!c.officialLanguages;
    case "work_or_practice_region":
      return !!c.region;
    default:
      return false;
  }
}

export function getCurrentQuestionId(
  c: OwpsInterviewCollected
): OwpsInterviewQuestionId | null {
  const visible = getVisibleQuestions(c);
  for (const id of visible) {
    if (!isQuestionAnswered(id, c)) return id;
  }
  return null;
}

export function isOwpsInterviewComplete(c: OwpsInterviewCollected): boolean {
  const visible = getVisibleQuestions(c);
  if (visible.length <= 1) return false;
  return visible.every((id) => isQuestionAnswered(id, c));
}

export function getInterviewProgress(c: OwpsInterviewCollected): {
  answered: number;
  total: number;
  currentLabel: string;
} {
  const visible = getVisibleQuestions(c);
  const answered = visible.filter((id) => isQuestionAnswered(id, c)).length;
  const currentId = getCurrentQuestionId(c);
  return {
    answered,
    total: Math.max(visible.length, 1),
    currentLabel: currentId ? QUESTION_CATALOG[currentId].prompt : "Complete",
  };
}

export function getInterviewChoiceOptions(
  id: OwpsInterviewQuestionId | null,
  collected?: OwpsInterviewCollected
): InterviewChoiceOption[] {
  if (!id) return [];
  return getQuestionOptions(id, collected).map((o) => ({
    value: String(o.value),
    label: o.label,
  }));
}

function rawModuleFromQuestion(
  id: OwpsInterviewQuestionId
): LanguageModule | null {
  if (id === "lang_raw_reading") return "reading";
  if (id === "lang_raw_writing") return "writing";
  if (id === "lang_raw_listening") return "listening";
  if (id === "lang_raw_speaking") return "speaking";
  return null;
}

/** Resolve options (static catalog or dynamic from language test type). */
export function getQuestionOptions(
  id: OwpsInterviewQuestionId,
  collected?: OwpsInterviewCollected
): Option[] {
  const mod = rawModuleFromQuestion(id);
  if (mod) {
    if (!collected?.languageTestType) return [];
    return getModuleScoreOptions(collected.languageTestType, mod).map((o) => ({
      value: String(o.value),
      label: o.label,
    }));
  }
  return QUESTION_CATALOG[id].options;
}

export function applyChoiceSelection(
  id: OwpsInterviewQuestionId,
  rawValue: string,
  collected?: OwpsInterviewCollected
): Partial<OwpsInterviewCollected> | null {
  const options = getQuestionOptions(id, collected);
  const match = options.find((o) => String(o.value) === rawValue);
  if (!match) return null;

  switch (id) {
    case "applicant_type":
      return {
        applicantType: rawValue as OwpsApplicantType,
        // Clear path-specific fields when switching
        wageRange: undefined,
        jobOfferTenure: undefined,
        ontarioGeneralWork: undefined,
        medicalPractice: undefined,
      };
    case "noc_teer":
      return { nocTeer: rawValue as OwpsNocTeer };
    case "noc_category":
      return { nocCategory: rawValue as OwpsNocCategory };
    case "hourly_wage":
      return { wageRange: rawValue as OwpsWageRange };
    case "job_offer_tenure":
      return {
        jobOfferTenure: rawValue as OwpsJobOfferTenure,
        ...(rawValue !== "under_6_or_not_in_position"
          ? { ontarioGeneralWork: undefined }
          : {}),
      };
    case "ontario_general_work":
      return { ontarioGeneralWork: rawValue as OwpsOntarioGeneralWork };
    case "medical_practice":
      return { medicalPractice: rawValue as OwpsMedicalPractice };
    case "earnings_history":
      return { earningsHistory: rawValue as OwpsEarningsHistory };
    case "legal_status":
      return { legalStatus: rawValue as OwpsLegalStatus };
    case "highest_education":
      return { educationLevel: rawValue as OwpsEducationLevel };
    case "canadian_credentials":
      return { canadianCredentials: rawValue as OwpsCanadianCredentials };
    case "language_entry_mode":
      if (rawValue === "clb") {
        return {
          languageEntryMode: "clb",
          languageTestType: undefined,
          rawReading: undefined,
          rawWriting: undefined,
          rawListening: undefined,
          rawSpeaking: undefined,
        };
      }
      return {
        languageEntryMode: "test_scores",
        clbReading: undefined,
        clbWriting: undefined,
        clbListening: undefined,
        clbSpeaking: undefined,
        languageTestType: undefined,
        rawReading: undefined,
        rawWriting: undefined,
        rawListening: undefined,
        rawSpeaking: undefined,
      };
    case "language_test_type":
      return {
        languageTestType: rawValue as LanguageTestType,
        rawReading: undefined,
        rawWriting: undefined,
        rawListening: undefined,
        rawSpeaking: undefined,
        clbReading: undefined,
        clbWriting: undefined,
        clbListening: undefined,
        clbSpeaking: undefined,
      };
    case "lang_reading":
      return { clbReading: Number(rawValue) as OwpsClbAbility };
    case "lang_writing":
      return { clbWriting: Number(rawValue) as OwpsClbAbility };
    case "lang_listening":
      return { clbListening: Number(rawValue) as OwpsClbAbility };
    case "lang_speaking":
      return { clbSpeaking: Number(rawValue) as OwpsClbAbility };
    case "lang_raw_reading":
      return { rawReading: Number(rawValue) };
    case "lang_raw_writing":
      return { rawWriting: Number(rawValue) };
    case "lang_raw_listening":
      return { rawListening: Number(rawValue) };
    case "lang_raw_speaking":
      return { rawSpeaking: Number(rawValue) };
    case "knowledge_of_languages":
      return { officialLanguages: rawValue as OwpsOfficialLanguages };
    case "work_or_practice_region":
      return { region: rawValue as OwpsRegion };
    default:
      return null;
  }
}

export function mergeAnswerUpdate(
  collected: OwpsInterviewCollected,
  update?: Partial<OwpsInterviewCollected> | null
): OwpsInterviewCollected {
  if (!update) return applyRawScoresToClbAbilities(collected);
  const next = { ...collected, ...update };
  // Remove keys explicitly set to undefined
  for (const key of Object.keys(update) as (keyof OwpsInterviewCollected)[]) {
    if (update[key] === undefined) {
      delete next[key];
    }
  }
  return applyRawScoresToClbAbilities(next);
}

export function toOwpsInput(
  c: OwpsInterviewCollected
): OntarioWorkforcePriorityInput | null {
  if (!isOwpsInterviewComplete(c) || !c.applicantType) return null;
  if (
    typeof c.clbReading !== "number" ||
    typeof c.clbWriting !== "number" ||
    typeof c.clbListening !== "number" ||
    typeof c.clbSpeaking !== "number"
  ) {
    return null;
  }

  const derived = deriveOwpsClbLevelFromAbilities(
    c.clbReading,
    c.clbWriting,
    c.clbListening,
    c.clbSpeaking
  );

  return {
    applicantType: c.applicantType,
    nocTeer: c.nocTeer ?? "",
    nocCategory: c.nocCategory ?? "",
    wageRange: c.applicantType === "physician" ? "" : c.wageRange ?? "",
    jobOfferTenure: c.applicantType === "job_offer" ? c.jobOfferTenure ?? "" : "",
    ontarioGeneralWork:
      c.applicantType === "job_offer" &&
      c.jobOfferTenure === "under_6_or_not_in_position"
        ? c.ontarioGeneralWork ?? ""
        : "",
    medicalPractice: c.applicantType === "physician" ? c.medicalPractice ?? "" : "",
    earningsHistory: c.earningsHistory ?? "",
    legalStatus: c.legalStatus ?? "",
    educationLevel: c.educationLevel ?? "",
    canadianCredentials: c.canadianCredentials ?? "",
    clbReading: c.clbReading,
    clbWriting: c.clbWriting,
    clbListening: c.clbListening,
    clbSpeaking: c.clbSpeaking,
    clbLevel: derived.level,
    officialLanguages: c.officialLanguages ?? "",
    region: c.region ?? "",
  };
}

export function owpsInputToCollected(
  input: OntarioWorkforcePriorityInput
): OwpsInterviewCollected {
  const collected: OwpsInterviewCollected = {};
  if (input.applicantType) collected.applicantType = input.applicantType;
  if (input.nocTeer) collected.nocTeer = input.nocTeer;
  if (input.nocCategory) collected.nocCategory = input.nocCategory;
  if (input.wageRange) collected.wageRange = input.wageRange;
  if (input.jobOfferTenure) collected.jobOfferTenure = input.jobOfferTenure;
  if (input.ontarioGeneralWork) collected.ontarioGeneralWork = input.ontarioGeneralWork;
  if (input.medicalPractice) collected.medicalPractice = input.medicalPractice;
  const normalizedEarnings = normalizeOwpsEarningsHistory(input.earningsHistory);
  if (normalizedEarnings) collected.earningsHistory = normalizedEarnings;
  if (input.legalStatus) collected.legalStatus = input.legalStatus;
  if (input.educationLevel) collected.educationLevel = input.educationLevel;
  if (input.canadianCredentials) collected.canadianCredentials = input.canadianCredentials;
  if (typeof input.clbReading === "number") collected.clbReading = input.clbReading;
  if (typeof input.clbWriting === "number") collected.clbWriting = input.clbWriting;
  if (typeof input.clbListening === "number") collected.clbListening = input.clbListening;
  if (typeof input.clbSpeaking === "number") collected.clbSpeaking = input.clbSpeaking;
  if (
    typeof input.clbReading === "number" &&
    typeof input.clbWriting === "number" &&
    typeof input.clbListening === "number" &&
    typeof input.clbSpeaking === "number"
  ) {
    collected.languageEntryMode = "clb";
  }
  if (input.officialLanguages) collected.officialLanguages = input.officialLanguages;
  if (input.region) collected.region = input.region;
  return collected;
}

export function formatCatalogForPrompt(
  qid: OwpsInterviewQuestionId,
  collected?: OwpsInterviewCollected
): string {
  const q = QUESTION_CATALOG[qid];
  const options = getQuestionOptions(qid, collected);
  const opts = options
    .map((o) => `  - value=${JSON.stringify(o.value)} | ${o.label}`)
    .join("\n");
  return `Question id: ${q.id}
Prompt: ${q.prompt}
${q.help ? `Help: ${q.help}\n` : ""}Allowed options:
${opts || "  (none — wait until language test type is selected)"}`;
}
