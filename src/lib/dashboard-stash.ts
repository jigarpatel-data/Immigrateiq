import type { DashboardCardPreferences } from "@/lib/dashboard-preferences";
import type { CrsScoreDocument } from "@/lib/crs-storage";
import type { OntarioIndemandScoreDocument } from "@/lib/ontario-indemand-storage";
import type { OntarioInternationalStudentScoreDocument } from "@/lib/ontario-international-student-storage";
import type { OntarioForeignWorkerScoreDocument } from "@/lib/ontario-foreign-worker-storage";

const STASH_KEY_PREFIX = "immigrateiq:dashboard:v1";
/** Latest Express Entry draw — refresh in background after TTL. */
const LATEST_DRAW_MAX_AGE_MS = 1000 * 60 * 10;
/** Scores / prefs / UI — valid for the browser session tab. */
const SCORES_UI_MAX_AGE_MS = 1000 * 60 * 60 * 24;

export type DashboardLatestDraw = {
  score: string;
  program: string;
  date: string;
};

export type DashboardStashSnapshot = {
  ontarioTableOpen: boolean;
  latestDraw: DashboardLatestDraw | null;
  crsScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  ontarioScore: OntarioIndemandScoreDocument | null;
  ontarioStudentScore: OntarioInternationalStudentScoreDocument | null;
  ontarioForeignWorkerScore: OntarioForeignWorkerScoreDocument | null;
  dashboardPrefs: DashboardCardPreferences;
  /** True when cached scores/prefs are still valid (instant paint). */
  hasValidScores: boolean;
  /** True when cached latest draw is still valid. */
  hasValidLatestDraw: boolean;
};

type DashboardStashPayload = {
  v: 1;
  savedAt: number;
  userId: string;
  ontarioTableOpen: boolean;
  latestDraw: DashboardLatestDraw | null;
  latestDrawSavedAt: number;
  crsScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  ontarioScore: OntarioIndemandScoreDocument | null;
  ontarioStudentScore: OntarioInternationalStudentScoreDocument | null;
  ontarioForeignWorkerScore: OntarioForeignWorkerScoreDocument | null;
  dashboardPrefs: DashboardCardPreferences;
};

const sessionCache = new Map<string, DashboardStashPayload>();

const DEFAULT_PREFS: DashboardCardPreferences = {
  showCurrentCrs: true,
  showHypotheticalCrs: true,
  showOntarioIndemand: true,
  showOntarioInternationalStudent: true,
  showOntarioForeignWorker: true,
};

function storageKey(userId: string): string {
  return `${STASH_KEY_PREFIX}:${userId}`;
}

function isPrefs(value: unknown): value is DashboardCardPreferences {
  if (!value || typeof value !== "object") return false;
  const p = value as DashboardCardPreferences;
  return (
    typeof p.showCurrentCrs === "boolean" &&
    typeof p.showHypotheticalCrs === "boolean" &&
    typeof p.showOntarioIndemand === "boolean" &&
    typeof p.showOntarioInternationalStudent === "boolean" &&
    typeof p.showOntarioForeignWorker === "boolean"
  );
}

function parsePayload(raw: string, userId: string): DashboardStashPayload | null {
  try {
    const parsed = JSON.parse(raw) as DashboardStashPayload;
    if (parsed.v !== 1 || parsed.userId !== userId) return null;
    if (!isPrefs(parsed.dashboardPrefs)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toSnapshot(payload: DashboardStashPayload, now = Date.now()): DashboardStashSnapshot {
  const hasValidScores = now - payload.savedAt <= SCORES_UI_MAX_AGE_MS;
  const hasValidLatestDraw =
    !!payload.latestDraw &&
    payload.latestDrawSavedAt > 0 &&
    now - payload.latestDrawSavedAt <= LATEST_DRAW_MAX_AGE_MS;

  return {
    ontarioTableOpen: payload.ontarioTableOpen,
    latestDraw: hasValidLatestDraw ? payload.latestDraw : null,
    crsScore: hasValidScores ? payload.crsScore : null,
    hypotheticalScore: hasValidScores ? payload.hypotheticalScore : null,
    ontarioScore: hasValidScores ? payload.ontarioScore : null,
    ontarioStudentScore: hasValidScores ? payload.ontarioStudentScore : null,
    ontarioForeignWorkerScore: hasValidScores ? payload.ontarioForeignWorkerScore : null,
    dashboardPrefs: hasValidScores ? payload.dashboardPrefs : DEFAULT_PREFS,
    hasValidScores,
    hasValidLatestDraw,
  };
}

function readPayload(userId: string): DashboardStashPayload | null {
  const cached = sessionCache.get(userId);
  if (cached) return { ...cached };

  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed = parsePayload(raw, userId);
    if (parsed) sessionCache.set(userId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function readDashboardStash(userId: string): DashboardStashSnapshot | null {
  if (!userId) return null;
  const payload = readPayload(userId);
  if (!payload) return null;
  return toSnapshot(payload);
}

export type DashboardStashWrite = Partial<{
  ontarioTableOpen: boolean;
  latestDraw: DashboardLatestDraw | null;
  crsScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  ontarioScore: OntarioIndemandScoreDocument | null;
  ontarioStudentScore: OntarioInternationalStudentScoreDocument | null;
  ontarioForeignWorkerScore: OntarioForeignWorkerScoreDocument | null;
  dashboardPrefs: DashboardCardPreferences;
}>;

export function writeDashboardStash(userId: string, patch: DashboardStashWrite): void {
  if (!userId) return;

  const existing = readPayload(userId);
  const now = Date.now();
  const onlyLatestDraw =
    patch.latestDraw !== undefined &&
    patch.ontarioTableOpen === undefined &&
    patch.crsScore === undefined &&
    patch.hypotheticalScore === undefined &&
    patch.ontarioScore === undefined &&
    patch.ontarioStudentScore === undefined &&
    patch.ontarioForeignWorkerScore === undefined &&
    patch.dashboardPrefs === undefined;

  const next: DashboardStashPayload = {
    v: 1,
    savedAt: onlyLatestDraw && existing ? existing.savedAt : now,
    userId,
    ontarioTableOpen: patch.ontarioTableOpen ?? existing?.ontarioTableOpen ?? true,
    latestDraw: patch.latestDraw !== undefined ? patch.latestDraw : (existing?.latestDraw ?? null),
    latestDrawSavedAt:
      patch.latestDraw !== undefined ? now : (existing?.latestDrawSavedAt ?? 0),
    crsScore: patch.crsScore !== undefined ? patch.crsScore : (existing?.crsScore ?? null),
    hypotheticalScore:
      patch.hypotheticalScore !== undefined
        ? patch.hypotheticalScore
        : (existing?.hypotheticalScore ?? null),
    ontarioScore: patch.ontarioScore !== undefined ? patch.ontarioScore : (existing?.ontarioScore ?? null),
    ontarioStudentScore:
      patch.ontarioStudentScore !== undefined
        ? patch.ontarioStudentScore
        : (existing?.ontarioStudentScore ?? null),
    ontarioForeignWorkerScore:
      patch.ontarioForeignWorkerScore !== undefined
        ? patch.ontarioForeignWorkerScore
        : (existing?.ontarioForeignWorkerScore ?? null),
    dashboardPrefs: patch.dashboardPrefs ?? existing?.dashboardPrefs ?? DEFAULT_PREFS,
  };

  sessionCache.set(userId, next);

  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // quota / private mode
  }
}

export function clearDashboardStash(userId: string): void {
  sessionCache.delete(userId);
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(storageKey(userId));
  } catch {
    // ignore
  }
}

export function clearAllDashboardSessionCaches(): void {
  sessionCache.clear();
}
