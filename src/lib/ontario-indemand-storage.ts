/**
 * Firestore storage for Ontario In-Demand Skills Stream scores.
 * Path: customers/{userId}/ontarioIndemandScore/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type { OntarioIndemandInput, OntarioIndemandOutput } from "@/lib/ontario-indemand";

export type OntarioIndemandScoreDocument = {
  input: OntarioIndemandInput;
  result: OntarioIndemandOutput;
  updatedAt: Timestamp | null;
};

const DOC_ID = "current";

export async function saveOntarioIndemandScore(
  userId: string,
  input: OntarioIndemandInput,
  result: OntarioIndemandOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "ontarioIndemandScore", DOC_ID);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
    });
    return { error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save Ontario In-Demand score";
    return { error: message };
  }
}

export async function getOntarioIndemandScoreOnce(
  userId: string
): Promise<OntarioIndemandScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "ontarioIndemandScore", DOC_ID);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as OntarioIndemandScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeOntarioIndemandScore(
  userId: string,
  callback: (data: OntarioIndemandScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "ontarioIndemandScore", DOC_ID);
  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as OntarioIndemandScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeOntarioIndemandScore", err);
      callback(null);
    }
  );
  return unsubscribe;
}
