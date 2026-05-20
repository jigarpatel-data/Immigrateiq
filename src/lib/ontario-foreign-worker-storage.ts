/**
 * Firestore storage for Ontario Foreign Worker Stream scores.
 * Path: customers/{userId}/ontarioForeginworkerstream/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  OntarioForeignWorkerInput,
  OntarioForeignWorkerOutput,
} from "@/lib/ontario-foreign-worker";

export type OntarioForeignWorkerScoreDocument = {
  input: OntarioForeignWorkerInput;
  result: OntarioForeignWorkerOutput;
  updatedAt: Timestamp | null;
};

const DOC_ID = "current";

export async function saveOntarioForeignWorkerScore(
  userId: string,
  input: OntarioForeignWorkerInput,
  result: OntarioForeignWorkerOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "ontarioForeginworkerstream", DOC_ID);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
    });
    return { error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save Ontario Foreign Worker score";
    return { error: message };
  }
}

export async function getOntarioForeignWorkerScoreOnce(
  userId: string
): Promise<OntarioForeignWorkerScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "ontarioForeginworkerstream", DOC_ID);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as OntarioForeignWorkerScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeOntarioForeignWorkerScore(
  userId: string,
  callback: (data: OntarioForeignWorkerScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "ontarioForeginworkerstream", DOC_ID);
  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as OntarioForeignWorkerScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeOntarioForeignWorkerScore", err);
      callback(null);
    }
  );
  return unsubscribe;
}
