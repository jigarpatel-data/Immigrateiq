import type { DashboardCardPreferences } from "@/lib/dashboard-preferences";
import type { CrsScoreDocument } from "@/lib/crs-storage";
import type { OntarioWorkforcePriorityScoreDocument } from "@/lib/ontario-workforce-priority-storage";
import type { BcSkillsImmigrationScoreDocument } from "@/lib/bc-skills-immigration-storage";
import type { BcEntrepreneurBaseScoreDocument } from "@/lib/bc-entrepreneur-base-storage";
import type { ManitobaEoiScoreDocument } from "@/lib/manitoba-eoi-storage";
import type { SaskatchewanSinpScoreDocument } from "@/lib/saskatchewan-sinp-storage";
import type { AlbertaEoiScoreDocument } from "@/lib/alberta-eoi-storage";

const STASH_KEY_PREFIX = "nextstop:dashboard:v9";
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
  crsAiScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  owpsScore: OntarioWorkforcePriorityScoreDocument | null;
  owpsAiScore: OntarioWorkforcePriorityScoreDocument | null;
  bcSiScore: BcSkillsImmigrationScoreDocument | null;
  bcEiBaseScore: BcEntrepreneurBaseScoreDocument | null;
  mbEoiScore: ManitobaEoiScoreDocument | null;
  skSinpScore: SaskatchewanSinpScoreDocument | null;
  abEoiScore: AlbertaEoiScoreDocument | null;
  dashboardPrefs: DashboardCardPreferences;
  /** True when cached scores/prefs are still valid (instant paint). */
  hasValidScores: boolean;
  /** True when cached latest draw is still valid. */
  hasValidLatestDraw: boolean;
};

type DashboardStashPayload = {
  v: 9;
  savedAt: number;
  userId: string;
  ontarioTableOpen: boolean;
  latestDraw: DashboardLatestDraw | null;
  latestDrawSavedAt: number;
  crsScore: CrsScoreDocument | null;
  crsAiScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  owpsScore: OntarioWorkforcePriorityScoreDocument | null;
  owpsAiScore: OntarioWorkforcePriorityScoreDocument | null;
  bcSiScore: BcSkillsImmigrationScoreDocument | null;
  bcEiBaseScore: BcEntrepreneurBaseScoreDocument | null;
  mbEoiScore: ManitobaEoiScoreDocument | null;
  skSinpScore: SaskatchewanSinpScoreDocument | null;
  abEoiScore: AlbertaEoiScoreDocument | null;
  dashboardPrefs: DashboardCardPreferences;
};

const sessionCache = new Map<string, DashboardStashPayload>();

const DEFAULT_PREFS: DashboardCardPreferences = {
  showCurrentCrs: true,
  showHypotheticalCrs: true,
  showOntarioWorkforcePriority: true,
  showOntarioWorkforcePriorityAi: true,
  showBcSkillsImmigration: true,
  showBcEntrepreneurBase: true,
  showManitobaEoi: true,
  showSaskatchewanSinp: true,
  showAlbertaEoi: true,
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
    typeof p.showOntarioWorkforcePriority === "boolean" &&
    typeof p.showOntarioWorkforcePriorityAi === "boolean" &&
    typeof p.showBcSkillsImmigration === "boolean" &&
    typeof p.showBcEntrepreneurBase === "boolean" &&
    typeof p.showManitobaEoi === "boolean" &&
    typeof p.showSaskatchewanSinp === "boolean" &&
    typeof p.showAlbertaEoi === "boolean"
  );
}

function parsePayload(raw: string, userId: string): DashboardStashPayload | null {
  try {
    const parsed = JSON.parse(raw) as DashboardStashPayload;
    if (parsed.v !== 9 || parsed.userId !== userId) return null;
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
    crsAiScore: hasValidScores ? (payload.crsAiScore ?? null) : null,
    hypotheticalScore: hasValidScores ? payload.hypotheticalScore : null,
    owpsScore: hasValidScores ? payload.owpsScore : null,
    owpsAiScore: hasValidScores ? payload.owpsAiScore : null,
    bcSiScore: hasValidScores ? (payload.bcSiScore ?? null) : null,
    bcEiBaseScore: hasValidScores ? (payload.bcEiBaseScore ?? null) : null,
    mbEoiScore: hasValidScores ? (payload.mbEoiScore ?? null) : null,
    skSinpScore: hasValidScores ? (payload.skSinpScore ?? null) : null,
    abEoiScore: hasValidScores ? (payload.abEoiScore ?? null) : null,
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
  crsAiScore: CrsScoreDocument | null;
  hypotheticalScore: CrsScoreDocument | null;
  owpsScore: OntarioWorkforcePriorityScoreDocument | null;
  owpsAiScore: OntarioWorkforcePriorityScoreDocument | null;
  bcSiScore: BcSkillsImmigrationScoreDocument | null;
  bcEiBaseScore: BcEntrepreneurBaseScoreDocument | null;
  mbEoiScore: ManitobaEoiScoreDocument | null;
  skSinpScore: SaskatchewanSinpScoreDocument | null;
  abEoiScore: AlbertaEoiScoreDocument | null;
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
    patch.crsAiScore === undefined &&
    patch.hypotheticalScore === undefined &&
    patch.owpsScore === undefined &&
    patch.owpsAiScore === undefined &&
    patch.bcSiScore === undefined &&
    patch.bcEiBaseScore === undefined &&
    patch.mbEoiScore === undefined &&
    patch.skSinpScore === undefined &&
    patch.abEoiScore === undefined &&
    patch.dashboardPrefs === undefined;

  const next: DashboardStashPayload = {
    v: 9,
    savedAt: onlyLatestDraw && existing ? existing.savedAt : now,
    userId,
    ontarioTableOpen: patch.ontarioTableOpen ?? existing?.ontarioTableOpen ?? true,
    latestDraw: patch.latestDraw !== undefined ? patch.latestDraw : (existing?.latestDraw ?? null),
    latestDrawSavedAt:
      patch.latestDraw !== undefined ? now : (existing?.latestDrawSavedAt ?? 0),
    crsScore: patch.crsScore !== undefined ? patch.crsScore : (existing?.crsScore ?? null),
    crsAiScore:
      patch.crsAiScore !== undefined ? patch.crsAiScore : (existing?.crsAiScore ?? null),
    hypotheticalScore:
      patch.hypotheticalScore !== undefined
        ? patch.hypotheticalScore
        : (existing?.hypotheticalScore ?? null),
    owpsScore: patch.owpsScore !== undefined ? patch.owpsScore : (existing?.owpsScore ?? null),
    owpsAiScore:
      patch.owpsAiScore !== undefined ? patch.owpsAiScore : (existing?.owpsAiScore ?? null),
    bcSiScore: patch.bcSiScore !== undefined ? patch.bcSiScore : (existing?.bcSiScore ?? null),
    bcEiBaseScore:
      patch.bcEiBaseScore !== undefined
        ? patch.bcEiBaseScore
        : (existing?.bcEiBaseScore ?? null),
    mbEoiScore:
      patch.mbEoiScore !== undefined ? patch.mbEoiScore : (existing?.mbEoiScore ?? null),
    skSinpScore:
      patch.skSinpScore !== undefined ? patch.skSinpScore : (existing?.skSinpScore ?? null),
    abEoiScore:
      patch.abEoiScore !== undefined ? patch.abEoiScore : (existing?.abEoiScore ?? null),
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

/** Clear all cached dashboard snapshots (e.g. on sign-out). */
export function clearAllDashboardSessionCaches(): void {
  sessionCache.clear();
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(STASH_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}
