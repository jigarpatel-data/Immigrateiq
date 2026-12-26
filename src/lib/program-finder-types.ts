export type ProgramEligibilityRow = {
  stream_id: string;
  program_id: string;
  stream_name: string;
  program_requirements: string | null;
  category_id: string;
  category_name: string;
  noc_code: string;
  occupation: string;
  teer_category: string;
  program_name: string;
  program_pathway: string | null;
  main_requirements: string | null;
  work_experience: string | null;
  language_requirement: string | null;
  job_offer_required: string | null;
  other: string | null;
};

export type ProgramBrowseRow = {
  stream_id: string;
  program_id: string;
  stream_name: string;
  program_name: string;
  program_requirement: string | null;
};

export type ProgramFinderMode = "occupation" | "program";

export type ProgramFinderFilters = {
  programId?: string;
  streamName?: string;
  categoryName?: string;
};

export type ProgramBrowseFilters = {
  programId?: string;
  streamName?: string;
};

export type ProgramFilterOption = {
  id: string;
  name: string;
};

export type ProgramFinderFilterOptions = {
  programs: ProgramFilterOption[];
  streamNames: string[];
  categoryNames: string[];
};

export type ProgramFinderSearchResult = {
  rows?: ProgramEligibilityRow[];
  error?: string;
};

export type ProgramBrowseSearchResult = {
  rows?: ProgramBrowseRow[];
  error?: string;
};
