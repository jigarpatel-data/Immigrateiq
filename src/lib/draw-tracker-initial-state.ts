import type { Draw } from "@/lib/draw-types";
import { readDrawTrackerFilteredStash } from "@/lib/draw-tracker-filtered-stash";

export type DrawTrackerListState = {
  draws: Draw[];
  offset?: string;
  error: string | null;
  hasMore: boolean;
};

export type ResolveDrawTrackerListOptions = {
  defaultNoc?: string;
};

/** Client-only: avoid showing unfiltered bootstrap rows when a URL filter is active. */
export function resolveDrawTrackerListState(
  initialDraws: Draw[],
  initialOffset?: string,
  initialError?: string,
  options?: ResolveDrawTrackerListOptions
): DrawTrackerListState {
  if (typeof window === "undefined") {
    return {
      draws: initialDraws,
      offset: initialOffset,
      error: initialError ?? null,
      hasMore: !!initialOffset,
    };
  }

  const defaultNoc = options?.defaultNoc?.trim() ?? "";
  if (defaultNoc) {
    const snap = readDrawTrackerFilteredStash({
      appliedProgramName: "All",
      appliedCategory: "All",
      appliedNocOccupation: defaultNoc,
    });
    if (snap) {
      return {
        draws: snap.draws,
        offset: snap.offset,
        error: snap.error ?? null,
        hasMore: !!snap.offset,
      };
    }
    return {
      draws: [],
      offset: undefined,
      error: null,
      hasMore: false,
    };
  }

  return {
    draws: initialDraws,
    offset: initialOffset,
    error: initialError ?? null,
    hasMore: !!initialOffset,
  };
}
