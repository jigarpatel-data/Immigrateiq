import type { Draw } from "@/lib/draw-types";
import { readDrawTrackerFilteredStash } from "@/lib/draw-tracker-filtered-stash";
import {
  hasActiveDrawTrackerFilters,
  readDrawTrackerUiStash,
} from "@/lib/draw-tracker-ui-stash";

export type DrawTrackerListState = {
  draws: Draw[];
  offset?: string;
  error: string | null;
  hasMore: boolean;
};

/** Client-only: avoid showing unfiltered bootstrap rows when saved filters are active. */
export function resolveDrawTrackerListState(
  initialDraws: Draw[],
  initialOffset?: string,
  initialError?: string
): DrawTrackerListState {
  if (typeof window === "undefined") {
    return {
      draws: initialDraws,
      offset: initialOffset,
      error: initialError ?? null,
      hasMore: !!initialOffset,
    };
  }

  const ui = readDrawTrackerUiStash();
  if (ui && hasActiveDrawTrackerFilters(ui)) {
    const snap = readDrawTrackerFilteredStash(ui);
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
