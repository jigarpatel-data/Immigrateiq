/**
 * Ontario: International Student Stream - Scoring Calculator
 * Based on OINP EOI scoring factors.
 */

export type NocTeer =
  | "0_1"
  | "2_3"
  | "4"
  | "5";

export type NocCategory =
  | "0_2_3"
  | "7"
  | "1_9"
  | "4_8"
  | "5_6";

export type WageRange =
  | "40_plus"
  | "35_to_39"
  | "30_to_34"
  | "25_to_29"
  | "20_to_24"
  | "under_20";

export type WorkStudyPermitStatus = "with" | "without";

export type JobTenure = "6_months_plus" | "less_than_6_months";

export type EarningsHistory = "40k_plus" | "under_40k";

export type EducationLevel =
  | "phd"
  | "masters"
  | "bachelors"
  | "graduate_diploma"
  | "undergraduate_diploma"
  | "apprenticeship_trades"
  | "less_than_college";

export type FieldOfStudy =
  | "stem_health_trades"
  | "business_admin"
  | "arts_humanities";

export type CanadianEducationExperience = "more_than_one" | "one" | "none";

export type ClbLevel = "9_plus" | "8" | "7" | "6_or_lower";

export type OfficialLanguages = "two" | "one";

export type JobLocation =
  | "northern_ontario"
  | "outside_gta"
  | "inside_gta"
  | "toronto";

export type StudyLocation =
  | "northern_ontario"
  | "outside_gta"
  | "inside_gta"
  | "toronto"
  | "no_in_person";

export type OntarioInternationalStudentInput = {
  nocTeer: NocTeer | "";
  nocCategory: NocCategory | "";
  wageRange: WageRange | "";
  workStudyPermitStatus: WorkStudyPermitStatus | "";
  jobTenure: JobTenure | "";
  earningsHistory: EarningsHistory | "";
  educationLevel: EducationLevel | "";
  fieldOfStudy: FieldOfStudy | "";
  canadianEducationExperience: CanadianEducationExperience | "";
  clbLevel: ClbLevel | "";
  officialLanguages: OfficialLanguages | "";
  jobLocation: JobLocation | "";
  studyLocation: StudyLocation | "";
};

export type OntarioInternationalStudentOutput = {
  totalScore: number;
  maxScore: number;
  breakdown: {
    nocTeer: number;
    nocCategory: number;
    wage: number;
    workStudyPermit: number;
    jobTenure: number;
    earningsHistory: number;
    educationLevel: number;
    fieldOfStudy: number;
    canadianEducation: number;
    officialLanguage: number;
    knowledgeOfLanguages: number;
    regionalizationJob: number;
    regionalizationStudy: number;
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

const WORK_STUDY_PERMIT_POINTS: Record<WorkStudyPermitStatus, number> = {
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

const EDUCATION_LEVEL_POINTS: Record<EducationLevel, number> = {
  phd: 10,
  masters: 8,
  bachelors: 6,
  graduate_diploma: 6,
  undergraduate_diploma: 5,
  apprenticeship_trades: 5,
  less_than_college: 0,
};

const FIELD_OF_STUDY_POINTS: Record<FieldOfStudy, number> = {
  stem_health_trades: 12,
  business_admin: 6,
  arts_humanities: 0,
};

const CANADIAN_EDUCATION_POINTS: Record<CanadianEducationExperience, number> = {
  more_than_one: 10,
  one: 5,
  none: 0,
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

const STUDY_LOCATION_POINTS: Record<StudyLocation, number> = {
  northern_ontario: 10,
  outside_gta: 8,
  inside_gta: 3,
  toronto: 0,
  no_in_person: 0,
};

export function calculateOntarioInternationalStudent(
  input: OntarioInternationalStudentInput
): OntarioInternationalStudentOutput {
  const nocTeer = (input.nocTeer && NOC_TEER_POINTS[input.nocTeer]) ?? 0;
  const nocCategory = (input.nocCategory && NOC_CATEGORY_POINTS[input.nocCategory]) ?? 0;
  const wage = (input.wageRange && WAGE_POINTS[input.wageRange]) ?? 0;
  const workStudyPermit = (input.workStudyPermitStatus && WORK_STUDY_PERMIT_POINTS[input.workStudyPermitStatus]) ?? 0;
  const jobTenure = (input.jobTenure && JOB_TENURE_POINTS[input.jobTenure]) ?? 0;
  const earningsHistory = (input.earningsHistory && EARNINGS_POINTS[input.earningsHistory]) ?? 0;
  const educationLevel = (input.educationLevel && EDUCATION_LEVEL_POINTS[input.educationLevel]) ?? 0;
  const fieldOfStudy = (input.fieldOfStudy && FIELD_OF_STUDY_POINTS[input.fieldOfStudy]) ?? 0;
  const canadianEducation = (input.canadianEducationExperience && CANADIAN_EDUCATION_POINTS[input.canadianEducationExperience]) ?? 0;
  const officialLanguage = (input.clbLevel && CLB_POINTS[input.clbLevel]) ?? 0;
  const knowledgeOfLanguages = (input.officialLanguages && OFFICIAL_LANGUAGES_POINTS[input.officialLanguages]) ?? 0;
  const regionalizationJob = (input.jobLocation && REGIONALIZATION_POINTS[input.jobLocation]) ?? 0;
  const regionalizationStudy = (input.studyLocation && STUDY_LOCATION_POINTS[input.studyLocation]) ?? 0;

  const totalScore =
    nocTeer + nocCategory + wage + workStudyPermit + jobTenure + earningsHistory +
    educationLevel + fieldOfStudy + canadianEducation + officialLanguage + knowledgeOfLanguages +
    regionalizationJob + regionalizationStudy;

  return {
    totalScore,
    maxScore: 118,
    breakdown: {
      nocTeer,
      nocCategory,
      wage,
      workStudyPermit,
      jobTenure,
      earningsHistory,
      educationLevel,
      fieldOfStudy,
      canadianEducation,
      officialLanguage,
      knowledgeOfLanguages,
      regionalizationJob,
      regionalizationStudy,
    },
  };
}
