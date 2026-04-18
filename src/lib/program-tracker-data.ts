/**
 * Structured PR program content for Program Tracker.
 * Add more entries here or replace with CMS / Firestore later.
 */

export type TrackedProgramOccupation = {
  title: string;
  noc2021: string;
  teer: string;
};

export type TrackedProgram = {
  id: string;
  name: string;
  /** Shown as badge / scope */
  scopeLabel: string;
  /** e.g. Federal, Provincial */
  jurisdiction: "federal" | "provincial";
  categoryLabel: string;
  lastReviewedDisplay: string;
  officialUrl: string;
  officialUrlLabel: string;
  /** Short takeaways at the top */
  summary: string[];
  occupations: TrackedProgramOccupation[];
  /** Accordion sections */
  sections: {
    id: string;
    title: string;
    bullets?: string[];
    paragraphs?: string[];
  }[];
};

export const TRACKED_PROGRAMS: TrackedProgram[] = [
  {
    id: "ee-education-occupations",
    name: "Express Entry - Education occupations",
    scopeLabel: "Federal",
    jurisdiction: "federal",
    categoryLabel: "Express Entry (Education category)",
    lastReviewedDisplay: "March 2026",
    officialUrl:
      "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations/category-based-selection.html",
    officialUrlLabel: "IRCC - Category-based selection",
    summary: [
      "Category-based rounds target specific occupations; this stream focuses on education-related NOCs.",
      "You must meet Express Entry minimum requirements and be eligible for one of the three EE programs (FSW, CEC, or FST).",
      "You need at least 12 months of qualifying work experience in the past 3 years in one of the listed occupations (see below).",
      "Invitations are competitive: IRCC ranks eligible candidates and invites top-ranking candidates to apply.",
    ],
    occupations: [
      { title: "Elementary and secondary school teacher assistants", noc2021: "43100", teer: "3" },
      { title: "Instructors of persons with disabilities", noc2021: "42203", teer: "2" },
      { title: "Early childhood educators and assistants", noc2021: "42202", teer: "2" },
      { title: "Elementary school and kindergarten teachers", noc2021: "41221", teer: "1" },
      { title: "Secondary school teachers", noc2021: "41220", teer: "1" },
    ],
    sections: [
      {
        id: "program-requirements",
        title: "Program requirements",
        bullets: [
          "To be eligible for an invitation through a category-based round, you must meet the minimum criteria for Express Entry, including being eligible for one of the three immigration programs it covers (FSW, CEC, or FST).",
          "You must meet all requirements in the instructions for that specific round of invitations.",
          "When IRCC holds a category-based round, it ranks candidates in the pool who meet the category requirements and invites top-ranking candidates to apply for permanent residence.",
        ],
      },
      {
        id: "experience-requirements",
        title: "Experience requirements",
        bullets: [
          "Within the past 3 years, you must have accumulated at least 12 months of full-time work experience (or an equal amount of part-time experience). This experience does not need to be continuous.",
          "The experience must be in a single occupation listed in the eligible occupations table (regardless of your primary occupation in the pool).",
          "The work experience may be in Canada or abroad.",
        ],
      },
    ],
  },
  {
    id: "ee-transport-occupations",
    name: "Express Entry - Transport occupations",
    scopeLabel: "Federal",
    jurisdiction: "federal",
    categoryLabel: "Express Entry (Transport category)",
    lastReviewedDisplay: "March 2026",
    officialUrl:
      "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations/category-based-selection.html",
    officialUrlLabel: "IRCC — Category-based selection",
    summary: [
      "Category-based rounds target specific occupations; this stream focuses on transport-related NOCs.",
      "You must meet Express Entry minimum requirements and be eligible for one of the three EE programs (FSW, CEC, or FST).",
      "You need at least 12 months of qualifying work experience in the past 3 years in one of the listed occupations (see below).",
      "Invitations are competitive: IRCC ranks eligible candidates and invites top-ranking candidates to apply.",
    ],
    occupations: [
      {
        title: "Air pilots, flight engineers and flying instructors",
        noc2021: "72600",
        teer: "2",
      },
      {
        title:
          "Automotive service technicians, truck and bus mechanics, and mechanical repairers",
        noc2021: "72410",
        teer: "2",
      },
      {
        title: "Aircraft mechanics and aircraft inspectors",
        noc2021: "72404",
        teer: "2",
      },
      {
        title:
          "Aircraft instrument, electrical and avionics mechanics, technicians and inspectors",
        noc2021: "22313",
        teer: "2",
      },
    ],
    sections: [
      {
        id: "program-requirements-transport",
        title: "Program requirements",
        bullets: [
          "To be eligible for an invitation through a category-based round, you must meet the minimum criteria for Express Entry, including being eligible for one of the three immigration programs it covers (FSW, CEC, or FST).",
          "You must meet all requirements in the instructions for that specific round of invitations.",
          "When IRCC holds a category-based round, it ranks candidates in the pool who meet the category requirements and invites top-ranking candidates to apply for permanent residence.",
        ],
      },
      {
        id: "experience-requirements-transport",
        title: "Experience requirements",
        bullets: [
          "Within the past 3 years, you must have accumulated at least 12 months of full-time work experience (or an equal amount of part-time experience). This experience does not need to be continuous.",
          "The experience must be in a single occupation listed in the eligible occupations table (regardless of your primary occupation in the pool).",
          "The work experience may be in Canada or abroad.",
        ],
      },
    ],
  },
];

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

/** Unique category labels for filter dropdowns (sorted). */
export function getProgramCategoryFilterOptions(): string[] {
  const unique = [...new Set(TRACKED_PROGRAMS.map((p) => p.categoryLabel))];
  return unique.sort((a, b) => a.localeCompare(b));
}

/**
 * Whether a program should appear given search text and category.
 * Search matches program name, category, scope, summary, section text, or any occupation title / NOC.
 */
export function programMatchesFilters(
  program: TrackedProgram,
  query: string,
  categoryFilter: string
): boolean {
  if (categoryFilter !== "all" && program.categoryLabel !== categoryFilter) {
    return false;
  }
  const q = query.trim();
  if (!q) return true;

  const n = normalize(q);
  const digitsOnly = q.replace(/\D/g, "");

  const sectionText = program.sections.flatMap((s) => [
    s.title,
    ...(s.bullets ?? []),
    ...(s.paragraphs ?? []),
  ]);

  const haystack = [
    program.name,
    program.categoryLabel,
    program.scopeLabel,
    ...program.summary,
    ...sectionText,
  ].join(" ");

  if (normalize(haystack).includes(n)) return true;

  return program.occupations.some((o) => {
    if (normalize(o.title).includes(n)) return true;
    if (digitsOnly.length > 0 && o.noc2021.includes(digitsOnly)) return true;
    return false;
  });
}

/**
 * Occupation rows to show for a program. If the search matches specific NOCs/titles, only those rows;
 * if the search only matched program-level text, show all rows.
 */
export function getOccupationsForDisplay(
  program: TrackedProgram,
  query: string
): TrackedProgramOccupation[] {
  const q = query.trim();
  if (!q) return program.occupations;

  const n = normalize(q);
  const digitsOnly = q.replace(/\D/g, "");

  const occMatches = program.occupations.filter((o) => {
    if (normalize(o.title).includes(n)) return true;
    if (digitsOnly.length > 0 && o.noc2021.includes(digitsOnly)) return true;
    return false;
  });

  if (occMatches.length > 0) return occMatches;
  return program.occupations;
}
