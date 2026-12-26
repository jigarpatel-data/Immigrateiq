import type { CrsInput, HighWageTier } from "@/lib/crs";

export const CRS_FORM_DRAFT_VERSION = 1 as const;

export type TestScores = {
  speaking: number;
  listening: number;
  reading: number;
  writing: number;
};

export type CrsFormDraft = {
  draftVersion: typeof CRS_FORM_DRAFT_VERSION;
  input: CrsInput;
  maritalStatus: string;
  spouseCanadian: boolean | null;
  spouseComing: boolean | null;
  educationInCanadaAnswer: "select" | "yes" | "no";
  educationInCanadaLevel: "select" | "secondary" | "one_two_year" | "three_plus_year";
  firstLangTestRecent: "select" | "yes" | "no";
  firstLangTestType: "select" | "celpip_g" | "ielts" | "pte_core" | "tef_canada" | "tcf_canada";
  ieltsScores: TestScores | null;
  celpipScores: TestScores | null;
  pteScores: TestScores | null;
  tefScores: TestScores | null;
  tcfScores: TestScores | null;
  secondLangTestType:
    | "select"
    | "celpip_g"
    | "ielts"
    | "pte_core"
    | "tef_canada"
    | "tcf_canada"
    | "not_applicable";
  secondIeltsScores: TestScores | null;
  secondCelpipScores: TestScores | null;
  secondPteScores: TestScores | null;
  secondTefScores: TestScores | null;
  secondTcfScores: TestScores | null;
  tradeCertificateAnswer: "select" | "yes" | "no";
  canadianWorkHighWageTier?: "select" | HighWageTier;
  jobOfferAnswer: "select" | "yes" | "no";
  jobOfferHighWageTier?: "select" | HighWageTier;
  nominationAnswer: "select" | "yes" | "no";
  siblingAnswer: "select" | "yes" | "no";
};

export type CrsFormDraftSource = Omit<CrsFormDraft, "draftVersion">;

export function buildCrsFormDraft(source: CrsFormDraftSource): CrsFormDraft {
  return {
    draftVersion: CRS_FORM_DRAFT_VERSION,
    input: cloneInput(source.input),
    maritalStatus: source.maritalStatus,
    spouseCanadian: source.spouseCanadian,
    spouseComing: source.spouseComing,
    educationInCanadaAnswer: source.educationInCanadaAnswer,
    educationInCanadaLevel: source.educationInCanadaLevel,
    firstLangTestRecent: source.firstLangTestRecent,
    firstLangTestType: source.firstLangTestType,
    ieltsScores: cloneScores(source.ieltsScores),
    celpipScores: cloneScores(source.celpipScores),
    pteScores: cloneScores(source.pteScores),
    tefScores: cloneScores(source.tefScores),
    tcfScores: cloneScores(source.tcfScores),
    secondLangTestType: source.secondLangTestType,
    secondIeltsScores: cloneScores(source.secondIeltsScores),
    secondCelpipScores: cloneScores(source.secondCelpipScores),
    secondPteScores: cloneScores(source.secondPteScores),
    secondTefScores: cloneScores(source.secondTefScores),
    secondTcfScores: cloneScores(source.secondTcfScores),
    tradeCertificateAnswer: source.tradeCertificateAnswer,
    canadianWorkHighWageTier: source.canadianWorkHighWageTier,
    jobOfferAnswer: source.jobOfferAnswer,
    jobOfferHighWageTier: source.jobOfferHighWageTier,
    nominationAnswer: source.nominationAnswer,
    siblingAnswer: source.siblingAnswer,
  };
}

export type CrsFormDraftSetters = {
  setInput: (value: CrsInput) => void;
  setMaritalStatus: (value: string) => void;
  setSpouseCanadian: (value: boolean | null) => void;
  setSpouseComing: (value: boolean | null) => void;
  setEducationInCanadaAnswer: (value: "select" | "yes" | "no") => void;
  setEducationInCanadaLevel: (value: "select" | "secondary" | "one_two_year" | "three_plus_year") => void;
  setFirstLangTestRecent: (value: "select" | "yes" | "no") => void;
  setFirstLangTestType: (
    value: "select" | "celpip_g" | "ielts" | "pte_core" | "tef_canada" | "tcf_canada"
  ) => void;
  setIeltsScores: (value: TestScores | null) => void;
  setCelpipScores: (value: TestScores | null) => void;
  setPteScores: (value: TestScores | null) => void;
  setTefScores: (value: TestScores | null) => void;
  setTcfScores: (value: TestScores | null) => void;
  setSecondLangTestType: (
    value: "select" | "celpip_g" | "ielts" | "pte_core" | "tef_canada" | "tcf_canada" | "not_applicable"
  ) => void;
  setSecondIeltsScores: (value: TestScores | null) => void;
  setSecondCelpipScores: (value: TestScores | null) => void;
  setSecondPteScores: (value: TestScores | null) => void;
  setSecondTefScores: (value: TestScores | null) => void;
  setSecondTcfScores: (value: TestScores | null) => void;
  setTradeCertificateAnswer: (value: "select" | "yes" | "no") => void;
  setCanadianWorkHighWageTier: (value: "select" | HighWageTier) => void;
  setJobOfferAnswer: (value: "select" | "yes" | "no") => void;
  setJobOfferHighWageTier: (value: "select" | HighWageTier) => void;
  setNominationAnswer: (value: "select" | "yes" | "no") => void;
  setSiblingAnswer: (value: "select" | "yes" | "no") => void;
};

export function applyCrsFormDraft(draft: CrsFormDraft, setters: CrsFormDraftSetters): void {
  if (draft.draftVersion !== CRS_FORM_DRAFT_VERSION) return;

  setters.setInput(cloneInput(draft.input));
  setters.setMaritalStatus(draft.maritalStatus);
  setters.setSpouseCanadian(draft.spouseCanadian);
  setters.setSpouseComing(draft.spouseComing);
  setters.setEducationInCanadaAnswer(draft.educationInCanadaAnswer);
  setters.setEducationInCanadaLevel(draft.educationInCanadaLevel);
  setters.setFirstLangTestRecent(draft.firstLangTestRecent);
  setters.setFirstLangTestType(draft.firstLangTestType);
  setters.setIeltsScores(cloneScores(draft.ieltsScores));
  setters.setCelpipScores(cloneScores(draft.celpipScores));
  setters.setPteScores(cloneScores(draft.pteScores));
  setters.setTefScores(cloneScores(draft.tefScores));
  setters.setTcfScores(cloneScores(draft.tcfScores));
  setters.setSecondLangTestType(draft.secondLangTestType);
  setters.setSecondIeltsScores(cloneScores(draft.secondIeltsScores));
  setters.setSecondCelpipScores(cloneScores(draft.secondCelpipScores));
  setters.setSecondPteScores(cloneScores(draft.secondPteScores));
  setters.setSecondTefScores(cloneScores(draft.secondTefScores));
  setters.setSecondTcfScores(cloneScores(draft.secondTcfScores));
  setters.setTradeCertificateAnswer(draft.tradeCertificateAnswer);
  setters.setCanadianWorkHighWageTier(
    draft.canadianWorkHighWageTier ??
      (draft.input.canadian_work_experience_years >= 1
        ? draft.input.canadian_work_high_wage_tier ?? "none"
        : "select")
  );
  setters.setJobOfferAnswer(draft.jobOfferAnswer);
  setters.setJobOfferHighWageTier(
    draft.jobOfferHighWageTier ??
      (draft.jobOfferAnswer === "yes"
        ? draft.input.job_offer_high_wage_tier ?? "none"
        : "select")
  );
  setters.setNominationAnswer(draft.nominationAnswer);
  setters.setSiblingAnswer(draft.siblingAnswer);
}

export function getHydratedStepIndices(visibleStepsLength: number): {
  stepIndex: number;
  answeredStepIndex: number;
} {
  const maxIdx = Math.max(0, visibleStepsLength - 1);
  // Wizard UI: start at the first question; mark all as answered for progress.
  return {
    stepIndex: 0,
    answeredStepIndex: maxIdx,
  };
}

export function isCrsFormDraft(value: unknown): value is CrsFormDraft {
  if (!value || typeof value !== "object") return false;
  const d = value as CrsFormDraft;
  return d.draftVersion === CRS_FORM_DRAFT_VERSION && d.input != null && typeof d.input === "object";
}

function cloneInput(input: CrsInput): CrsInput {
  return JSON.parse(JSON.stringify(input)) as CrsInput;
}

function cloneScores(scores: TestScores | null): TestScores | null {
  if (!scores) return null;
  return { ...scores };
}
