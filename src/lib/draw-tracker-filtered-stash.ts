import type { Draw } from "@/lib/draw-types";
import type { DrawTrackerUiFilters } from "@/lib/draw-tracker-ui-stash";
import { hasActiveDrawTrackerFilters } from "@/lib/draw-tracker-ui-stash";

export const DRAW_TRACKER_FILTERED_STASH_KEY = "nextstop:draw-tracker:filtered:v2";
/** Short TTL — stale preview is refreshed in the background. */
const FILTERED_STASH_MAX_AGE_MS = 1000 * 60 * 10;

export type DrawTrackerFilteredSnapshot = {
  draws: Draw[];
  offset?: string;
  error?: string;
};

type FilteredStashPayload = DrawTrackerFilteredSnapshot & {
  v: 2;
  savedAt: number;
  filterKey: string;
};

/** In-memory cache for instant restore after in-app page navigation. */
const sessionCache = new Map<string, DrawTrackerFilteredSnapshot>();

export function drawTrackerFilterKey(filters: DrawTrackerUiFilters): string {
  return [
    filters.appliedProgramName,
    filters.appliedCategory,
    filters.appliedNocOccupation.trim().toLowerCase(),
  ].join("\u0001");
}

function cloneSnapshot(snapshot: DrawTrackerFilteredSnapshot): DrawTrackerFilteredSnapshot {
  return {
    draws: snapshot.draws.map((d) =>
      d.matchedNocs ? { ...d, matchedNocs: [...d.matchedNocs] } : { ...d }
    ),
    offset: snapshot.offset,
    error: snapshot.error,
  };
}

function isValidDraw(raw: unknown): raw is Draw {
  if (!raw || typeof raw !== "object") return false;
  const d = raw as Draw;
  return typeof d.id === "string" && !!d.id;
}

function parsePayload(raw: string): FilteredStashPayload | null {
  try {
    const parsed = JSON.parse(raw) as FilteredStashPayload;
    if (parsed.v !== 2 || typeof parsed.filterKey !== "string") return null;
    if (Date.now() - parsed.savedAt > FILTERED_STASH_MAX_AGE_MS) return null;
    if (!Array.isArray(parsed.draws) || !parsed.draws.every(isValidDraw)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readDrawTrackerFilteredStash(
  filters: DrawTrackerUiFilters
): DrawTrackerFilteredSnapshot | null {
  if (!hasActiveDrawTrackerFilters(filters)) return null;

  const key = drawTrackerFilterKey(filters);

  const cached = sessionCache.get(key);
  if (cached) return cloneSnapshot(cached);

  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAW_TRACKER_FILTERED_STASH_KEY);
    if (!raw) return null;
    const parsed = parsePayload(raw);
    if (!parsed || parsed.filterKey !== key) return null;
    const snapshot: DrawTrackerFilteredSnapshot = {
      draws: parsed.draws,
      offset: parsed.offset,
      error: parsed.error,
    };
    sessionCache.set(key, cloneSnapshot(snapshot));
    return snapshot;
  } catch {
    return null;
  }
}

export function writeDrawTrackerFilteredStash(
  filters: DrawTrackerUiFilters,
  snapshot: DrawTrackerFilteredSnapshot
): void {
  if (!hasActiveDrawTrackerFilters(filters)) {
    clearDrawTrackerFilteredStash();
    return;
  }

  const key = drawTrackerFilterKey(filters);
  const trimmed: DrawTrackerFilteredSnapshot = {
    draws: snapshot.draws,
    offset: snapshot.offset,
    error: snapshot.error,
  };
  setSessionCache(key, trimmed);

  if (typeof window === "undefined") return;
  try {
    const full: FilteredStashPayload = {
      v: 2,
      savedAt: Date.now(),
      filterKey: key,
      ...trimmed,
    };
    sessionStorage.setItem(DRAW_TRACKER_FILTERED_STASH_KEY, JSON.stringify(full));
  } catch {
    // quota / private mode
  }
}

function setSessionCache(key: string, snapshot: DrawTrackerFilteredSnapshot): void {
  sessionCache.set(key, cloneSnapshot(snapshot));
}

export function clearDrawTrackerFilteredStash(): void {
  sessionCache.clear();
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(DRAW_TRACKER_FILTERED_STASH_KEY);
  } catch {
    // ignore
  }
}

export function clearAllDrawTrackerFilteredSessionCaches(): void {
  sessionCache.clear();
}
