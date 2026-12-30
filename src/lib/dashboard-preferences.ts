/**
 * Firestore storage for dashboard display preferences.
 * Path: customers/{userId}/dashboardPreferences/cards
 *
 * Deploy Firestore rules: firebase deploy --only firestore:rules
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, setDoc, onSnapshot } from "firebase/firestore";

export type DashboardCardPreferences = {
  showCurrentCrs: boolean;
  showHypotheticalCrs: boolean;
  showOntarioWorkforcePriority: boolean;
  showOntarioWorkforcePriorityAi: boolean;
  showBcSkillsImmigration: boolean;
  showBcEntrepreneurBase: boolean;
  showManitobaEoi: boolean;
  showSaskatchewanSinp: boolean;
  showAlbertaEoi: boolean;
};

const DEFAULT_PREFERENCES: DashboardCardPreferences = {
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

const DOC_ID = "cards";

export async function setDashboardCardVisible(
  userId: string,
  card: keyof DashboardCardPreferences,
  visible: boolean
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "dashboardPreferences", DOC_ID);
    await setDoc(docRef, { [card]: visible }, { merge: true });
    return { error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update preferences";
    return { error: message };
  }
}

export function subscribeDashboardPreferences(
  userId: string,
  callback: (prefs: DashboardCardPreferences) => void
): () => void {
  if (!db) {
    callback(DEFAULT_PREFERENCES);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "dashboardPreferences", DOC_ID);
  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(DEFAULT_PREFERENCES);
        return;
      }
      const data = snapshot.data();
      callback({
        showCurrentCrs: data?.showCurrentCrs ?? true,
        showHypotheticalCrs: data?.showHypotheticalCrs ?? true,
        showOntarioWorkforcePriority: data?.showOntarioWorkforcePriority ?? true,
        showOntarioWorkforcePriorityAi: data?.showOntarioWorkforcePriorityAi ?? true,
        showBcSkillsImmigration: data?.showBcSkillsImmigration ?? true,
        showBcEntrepreneurBase: data?.showBcEntrepreneurBase ?? true,
        showManitobaEoi: data?.showManitobaEoi ?? true,
        showSaskatchewanSinp: data?.showSaskatchewanSinp ?? true,
        showAlbertaEoi: data?.showAlbertaEoi ?? true,
      });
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
        notifyFirestoreListenerError("subscribeDashboardPreferences", err);
      } else {
        console.warn(
          "[subscribeDashboardPreferences] permission-denied (using defaults). Deploy firestore.rules to this Firebase project.",
          err
        );
      }
      callback(DEFAULT_PREFERENCES);
    }
  );
  return unsubscribe;
}
