/**
 * Firestore storage for BC PNP Skills Immigration registration scores.
 * Path: customers/{userId}/bcSkillsImmigrationScore/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  BcSkillsImmigrationInput,
  BcSkillsImmigrationOutput,
} from "@/lib/bc-skills-immigration";

export type BcSkillsImmigrationScoreDocument = {
  input: BcSkillsImmigrationInput;
  result: BcSkillsImmigrationOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";

export async function saveBcSkillsImmigrationScore(
  userId: string,
  input: BcSkillsImmigrationInput,
  result: BcSkillsImmigrationOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "bcSkillsImmigrationScore", DOC_ID_CURRENT);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
      source: "classic_form",
    });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save BC Skills Immigration score";
    return { error: message };
  }
}

export async function getBcSkillsImmigrationScoreOnce(
  userId: string
): Promise<BcSkillsImmigrationScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "bcSkillsImmigrationScore", DOC_ID_CURRENT);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as BcSkillsImmigrationScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeBcSkillsImmigrationScore(
  userId: string,
  callback: (data: BcSkillsImmigrationScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "bcSkillsImmigrationScore", DOC_ID_CURRENT);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as BcSkillsImmigrationScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeBcSkillsImmigrationScore", err);
      callback(null);
    }
  );
}
