export const DRAW_TRACKER_UI_STASH_KEY = "immigrateiq:draw-tracker:ui:v1";
const UI_STASH_MAX_AGE_MS = 1000 * 60 * 60 * 24;

export type DrawTrackerViewMode = "card" | "table";

export type DrawTrackerUiFilters = {
  appliedProgramName: string;
  appliedCategory: string;
  appliedNocOccupation: string;
  viewMode?: DrawTrackerViewMode;
};

type UiStashPayload = DrawTrackerUiFilters & {
  v: 1;
  savedAt: number;
};

function isViewMode(value: unknown): value is DrawTrackerViewMode {
  return value === "card" || value === "table";
}

export function readDrawTrackerUiStash(): DrawTrackerUiFilters | null {
  try {
    const raw = sessionStorage.getItem(DRAW_TRACKER_UI_STASH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UiStashPayload;
    if (parsed.v !== 1) return null;
    if (Date.now() - parsed.savedAt > UI_STASH_MAX_AGE_MS) return null;
    if (
      typeof parsed.appliedProgramName !== "string" ||
      typeof parsed.appliedCategory !== "string" ||
      typeof parsed.appliedNocOccupation !== "string"
    ) {
      return null;
    }
    return {
      appliedProgramName: parsed.appliedProgramName,
      appliedCategory: parsed.appliedCategory,
      appliedNocOccupation: parsed.appliedNocOccupation,
      ...(isViewMode(parsed.viewMode) ? { viewMode: parsed.viewMode } : {}),
    };
  } catch {
    return null;
  }
}

export function writeDrawTrackerUiStash(filters: DrawTrackerUiFilters): void {
  try {
    const full: UiStashPayload = {
      v: 1,
      savedAt: Date.now(),
      ...filters,
    };
    sessionStorage.setItem(DRAW_TRACKER_UI_STASH_KEY, JSON.stringify(full));
  } catch {
    // quota / private mode
  }
}

export function hasActiveDrawTrackerFilters(filters: DrawTrackerUiFilters): boolean {
  return (
    filters.appliedProgramName !== "All" ||
    filters.appliedCategory !== "All" ||
    filters.appliedNocOccupation.trim().length > 0
  );
}
