/**
 * Ontario: Employer Job Offer Foreign Worker Stream - Scoring Calculator
 * Based on OINP EOI scoring factors.
 */

export type NocTeer = "0_1" | "2_3" | "4" | "5";

export type NocCategory = "0_2_3" | "7" | "1_9" | "4_8" | "5_6";

export type WageRange =
  | "40_plus"
  | "35_to_39"
  | "30_to_34"
  | "25_to_29"
  | "20_to_24"
  | "under_20";

export type WorkPermitStatus = "with" | "without";

export type JobTenure = "6_months_plus" | "less_than_6_months";

export type EarningsHistory = "40k_plus" | "under_40k";

export type ClbLevel = "9_plus" | "8" | "7" | "6_or_lower";

export type OfficialLanguages = "two" | "one";

export type JobLocation =
  | "northern_ontario"
  | "outside_gta"
  | "inside_gta"
  | "toronto";

export type OntarioForeignWorkerInput = {
  nocTeer: NocTeer | "";
  nocCategory: NocCategory | "";
  wageRange: WageRange | "";
  workPermitStatus: WorkPermitStatus | "";
  jobTenure: JobTenure | "";
  earningsHistory: EarningsHistory | "";
  clbLevel: ClbLevel | "";
  officialLanguages: OfficialLanguages | "";
  jobLocation: JobLocation | "";
};

export type OntarioForeignWorkerOutput = {
  totalScore: number;
  maxScore: number;
  breakdown: {
    nocTeer: number;
    nocCategory: number;
    wage: number;
    workPermit: number;
    jobTenure: number;
    earningsHistory: number;
    officialLanguage: number;
    knowledgeOfLanguages: number;
    regionalization: number;
  };
};

const NOC_TEER_POINTS: Record<NocTeer, number> = {
  "0_1": 10,
  "2_3": 8,
  "4": 0,
  "5": 0,
};

const NOC_CATEGORY_POINTS: Record<NocCategory, number> = {
  "0_2_3": 10,
  "7": 7,
  "1_9": 5,
  "4_8": 4,
  "5_6": 3,
};

const WAGE_POINTS: Record<WageRange, number> = {
  "40_plus": 10,
  "35_to_39": 8,
  "30_to_34": 7,
  "25_to_29": 6,
  "20_to_24": 5,
  "under_20": 0,
};

const WORK_PERMIT_POINTS: Record<WorkPermitStatus, number> = {
  with: 10,
  without: 0,
};

const JOB_TENURE_POINTS: Record<JobTenure, number> = {
  "6_months_plus": 3,
  "less_than_6_months": 0,
};

const EARNINGS_POINTS: Record<EarningsHistory, number> = {
  "40k_plus": 3,
  "under_40k": 0,
};

const CLB_POINTS: Record<ClbLevel, number> = {
  "9_plus": 10,
  "8": 6,
  "7": 4,
  "6_or_lower": 0,
};

const OFFICIAL_LANGUAGES_POINTS: Record<OfficialLanguages, number> = {
  two: 10,
  one: 5,
};

const REGIONALIZATION_POINTS: Record<JobLocation, number> = {
  northern_ontario: 10,
  outside_gta: 8,
  inside_gta: 3,
  toronto: 0,
};

export function calculateOntarioForeignWorker(
  input: OntarioForeignWorkerInput
): OntarioForeignWorkerOutput {
  const nocTeer = (input.nocTeer && NOC_TEER_POINTS[input.nocTeer]) ?? 0;
  const nocCategory = (input.nocCategory && NOC_CATEGORY_POINTS[input.nocCategory]) ?? 0;
  const wage = (input.wageRange && WAGE_POINTS[input.wageRange]) ?? 0;
  const workPermit = (input.workPermitStatus && WORK_PERMIT_POINTS[input.workPermitStatus]) ?? 0;
  const jobTenure = (input.jobTenure && JOB_TENURE_POINTS[input.jobTenure]) ?? 0;
  const earningsHistory = (input.earningsHistory && EARNINGS_POINTS[input.earningsHistory]) ?? 0;
  const officialLanguage = (input.clbLevel && CLB_POINTS[input.clbLevel]) ?? 0;
  const knowledgeOfLanguages = (input.officialLanguages && OFFICIAL_LANGUAGES_POINTS[input.officialLanguages]) ?? 0;
  const regionalization = (input.jobLocation && REGIONALIZATION_POINTS[input.jobLocation]) ?? 0;

  const totalScore =
    nocTeer + nocCategory + wage + workPermit + jobTenure + earningsHistory +
    officialLanguage + knowledgeOfLanguages + regionalization;

  return {
    totalScore,
    maxScore: 76,
    breakdown: {
      nocTeer,
      nocCategory,
      wage,
      workPermit,
      jobTenure,
      earningsHistory,
      officialLanguage,
      knowledgeOfLanguages,
      regionalization,
    },
  };
}
