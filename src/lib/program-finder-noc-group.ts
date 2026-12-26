import type { ProgramEligibilityRow } from "@/lib/program-finder-types";

export type PathwayRequirements = {
  pathway: string;
  main_requirements: string | null;
  work_experience: string | null;
  language_requirement: string | null;
  job_offer_required: string | null;
  other: string | null;
};

export type NocProgramEligibility = {
  program_id: string;
  program_name: string;
  noc_code: string;
  occupation: string;
  teer_category: string;
  /** Distinct apply pathways (e.g. FSWP, FSTP, CEC). */
  pathways: string[];
  /** Requirements keyed by pathway (from Programs columns). */
  pathwayRequirements: PathwayRequirements[];
  /** Distinct invite/draw categories, with display labels. */
  categories: { raw: string; label: string }[];
  /**
   * Matrix keyed as `${categoryRaw}::${pathway}` → eligible.
   * Only combinations present in source rows are true.
   */
  eligible: Set<string>;
  /** Representative row for program-level details (requirements, etc.). */
  sampleRow: ProgramEligibilityRow;
};

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/**
 * Category names that mean "general pool / no category filter".
 * Also treat a category that equals a pathway name as a general draw
 * (e.g. category "Canadian Experience Class" vs CEC pathway).
 */
export function displayCategoryLabel(
  categoryName: string,
  pathwaysInProgram: string[]
): string {
  const raw = categoryName.trim();
  if (!raw) return "General draw";

  const lower = raw.toLowerCase();
  if (
    lower.includes("general") ||
    lower.includes("no category") ||
    lower === "all" ||
    lower === "n/a"
  ) {
    return "General draw";
  }

  // Category name matches a pathway name → it's the general pool, not a specialty draw
  const matchesPathway = pathwaysInProgram.some(
    (p) => p.trim().toLowerCase() === lower
  );
  if (matchesPathway) return "General draw";

  return raw;
}

export function matrixKey(categoryRaw: string, pathway: string): string {
  return `${categoryRaw}::${pathway}`;
}

/**
 * Collapse flat (program × pathway × category) rows into one card model per program_id.
 * Does not dedupe in SQL — grouping is application-layer only.
 */
export function groupNocEligibilityByProgram(
  rows: ProgramEligibilityRow[]
): NocProgramEligibility[] {
  const byProgram = new Map<string, ProgramEligibilityRow[]>();

  for (const row of rows) {
    const id = row.program_id || row.program_name || "unknown";
    const list = byProgram.get(id);
    if (list) list.push(row);
    else byProgram.set(id, [row]);
  }

  const results: NocProgramEligibility[] = [];

  for (const [program_id, programRows] of byProgram) {
    const sample = programRows[0];
    const pathways = uniqueSorted(
      programRows.map((r) => r.program_pathway?.trim() || "").filter(Boolean)
    );

    const pathwayRequirements: PathwayRequirements[] = pathways.map((pathway) => {
      const row =
        programRows.find((r) => (r.program_pathway?.trim() || "") === pathway) ??
        sample;
      return {
        pathway,
        main_requirements: row.main_requirements,
        work_experience: row.work_experience,
        language_requirement: row.language_requirement,
        job_offer_required: row.job_offer_required,
        other: row.other,
      };
    });

    const categoryRaws = uniqueSorted(
      programRows.map((r) => r.category_name?.trim() || "").filter(Boolean)
    );

    const categories = categoryRaws.map((raw) => ({
      raw,
      label: displayCategoryLabel(raw, pathways),
    }));

    // Prefer unique labels for display order; keep raw for matrix keys
    const seenLabels = new Map<string, string>();
    const displayCategories: { raw: string; label: string }[] = [];
    for (const c of categories) {
      if (!seenLabels.has(c.label)) {
        seenLabels.set(c.label, c.raw);
        displayCategories.push(c);
      }
    }

    const eligible = new Set<string>();
    for (const row of programRows) {
      const pathway = row.program_pathway?.trim() || "";
      const categoryRaw = row.category_name?.trim() || "";
      if (!pathway || !categoryRaw) continue;
      const label = displayCategoryLabel(categoryRaw, pathways);
      const displayRaw = seenLabels.get(label) ?? categoryRaw;
      eligible.add(matrixKey(displayRaw, pathway));
      eligible.add(matrixKey(categoryRaw, pathway));
    }

    results.push({
      program_id,
      program_name: sample.program_name || program_id,
      noc_code: sample.noc_code,
      occupation: sample.occupation,
      teer_category: sample.teer_category,
      pathways,
      pathwayRequirements,
      categories: displayCategories,
      eligible,
      sampleRow: sample,
    });
  }

  return results.sort((a, b) => a.program_name.localeCompare(b.program_name));
}

export function isEligible(
  card: NocProgramEligibility,
  categoryRaw: string,
  pathway: string
): boolean {
  return card.eligible.has(matrixKey(categoryRaw, pathway));
}
