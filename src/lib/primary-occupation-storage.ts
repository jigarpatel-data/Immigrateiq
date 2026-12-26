/**
 * Firestore + session storage for the user's primary occupation.
 * Path: customers/{userId}/dashboardPreferences/primaryOccupation
 * (Covered by existing `match /dashboardPreferences/{docId}` owner read/write rule.)
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, setDoc, deleteDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type { HighWageTier } from "@/lib/crs";
import type { OwpsNocCategory, OwpsNocTeer } from "@/lib/ontario-workforce-priority";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import { getHighWageTierForNoc } from "@/lib/ircc-high-wage-nocs";

export type PrimaryOccupation = {
  nocCode: string;
  jobTitle: string;
  teer: number;
  broadDigit: number;
  nocTeer: OwpsNocTeer;
  nocCategory: OwpsNocCategory;
  nocTeerLabel: string;
  nocCategoryLabel: string;
  highWageTier: HighWageTier;
  updatedAt?: Timestamp | { seconds: number; nanoseconds: number } | null;
};

const DOC_ID = "primaryOccupation";
const CACHE_KEY_PREFIX = "nextstop:primary-occupation:v1";

const memoryCache = new Map<string, PrimaryOccupation | null>();

function cacheKey(userId: string): string {
  return `${CACHE_KEY_PREFIX}:${userId}`;
}

function hydrateWithFreshTier(occ: PrimaryOccupation): PrimaryOccupation {
  return {
    ...occ,
    highWageTier: getHighWageTierForNoc(occ.nocCode),
  };
}

function isValidPrimaryOccupation(value: unknown): value is PrimaryOccupation {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<PrimaryOccupation>;
  return (
    typeof v.nocCode === "string" &&
    v.nocCode.trim().length > 0 &&
    typeof v.jobTitle === "string" &&
    typeof v.teer === "number" &&
    typeof v.broadDigit === "number" &&
    typeof v.nocTeer === "string" &&
    typeof v.nocCategory === "string"
  );
}

export function primaryOccupationFromNocMatch(
  match: OwpsNocLookupMatch
): Omit<PrimaryOccupation, "updatedAt"> {
  const nocCode = match.nocCode.trim();
  return {
    nocCode,
    jobTitle: match.jobTitle.trim() || "Unknown occupation",
    teer: match.teer,
    broadDigit: match.broadDigit,
    nocTeer: match.nocTeer,
    nocCategory: match.nocCategory,
    nocTeerLabel: match.nocTeerLabel,
    nocCategoryLabel: match.nocCategoryLabel,
    highWageTier: getHighWageTierForNoc(nocCode),
  };
}

function writeCache(userId: string, occ: PrimaryOccupation | null): void {
  if (!userId) return;
  memoryCache.set(userId, occ);
  if (typeof window === "undefined") return;
  try {
    if (occ) {
      sessionStorage.setItem(cacheKey(userId), JSON.stringify(occ));
    } else {
      sessionStorage.removeItem(cacheKey(userId));
    }
  } catch {
    // quota / private mode
  }
}

export function readPrimaryOccupationCache(userId: string): PrimaryOccupation | null {
  if (!userId) return null;
  if (memoryCache.has(userId)) {
    const cached = memoryCache.get(userId);
    return cached ? hydrateWithFreshTier(cached) : null;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(cacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidPrimaryOccupation(parsed)) return null;
    const hydrated = hydrateWithFreshTier(parsed);
    memoryCache.set(userId, hydrated);
    return hydrated;
  } catch {
    return null;
  }
}

export async function savePrimaryOccupation(
  userId: string,
  occ: Omit<PrimaryOccupation, "updatedAt">
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "dashboardPreferences", DOC_ID);
    const sanitized: Omit<PrimaryOccupation, "updatedAt"> = {
      nocCode: String(occ.nocCode).trim(),
      jobTitle: String(occ.jobTitle).trim() || "Unknown occupation",
      teer: Number.isFinite(occ.teer) ? occ.teer : 5,
      broadDigit: Number.isFinite(occ.broadDigit) ? occ.broadDigit : 0,
      nocTeer: occ.nocTeer,
      nocCategory: occ.nocCategory,
      nocTeerLabel: String(occ.nocTeerLabel ?? ""),
      nocCategoryLabel: String(occ.nocCategoryLabel ?? ""),
      highWageTier: getHighWageTierForNoc(occ.nocCode),
    };
    await setDoc(docRef, {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    writeCache(userId, { ...sanitized, updatedAt: null });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save primary occupation";
    return { error: message };
  }
}

export async function clearPrimaryOccupation(
  userId: string
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "dashboardPreferences", DOC_ID);
    await deleteDoc(docRef);
    writeCache(userId, null);
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to clear primary occupation";
    return { error: message };
  }
}

export function subscribePrimaryOccupation(
  userId: string,
  callback: (occ: PrimaryOccupation | null) => void
): () => void {
  if (!db || !userId) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "dashboardPreferences", DOC_ID);
  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        writeCache(userId, null);
        callback(null);
        return;
      }
      const data = snapshot.data();
      if (!isValidPrimaryOccupation(data)) {
        writeCache(userId, null);
        callback(null);
        return;
      }
      const hydrated = hydrateWithFreshTier(data);
      writeCache(userId, hydrated);
      callback(hydrated);
    },
    (err) => {
      const code =
        err &&
        typeof err === "object" &&
        "code" in err &&
        typeof (err as { code: unknown }).code === "string"
          ? (err as { code: string }).code
          : undefined;
      if (code !== "permission-denied") {
        notifyFirestoreListenerError("subscribePrimaryOccupation", err);
      } else {
        console.warn(
          "[subscribePrimaryOccupation] permission-denied. Deploy firestore.rules to this Firebase project.",
          err
        );
      }
      callback(readPrimaryOccupationCache(userId));
    }
  );
  return unsubscribe;
}
