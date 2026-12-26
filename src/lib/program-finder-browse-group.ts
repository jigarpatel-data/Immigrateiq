import type { ProgramBrowseRow } from "@/lib/program-finder-types";

/** One browse result block per stream row (no program-level grouping). */
export function sortBrowseStreams(rows: ProgramBrowseRow[]): ProgramBrowseRow[] {
  return [...rows].sort((a, b) => {
    const byProgram = a.program_name.localeCompare(b.program_name);
    if (byProgram !== 0) return byProgram;
    return a.stream_name.localeCompare(b.stream_name);
  });
}
