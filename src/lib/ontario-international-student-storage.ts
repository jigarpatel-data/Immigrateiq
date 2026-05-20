/**
 * Firestore storage for Ontario International Student Stream scores.
 * Path: customers/{userId}/ontarioInternationalStudentStream/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  OntarioInternationalStudentInput,
  OntarioInternationalStudentOutput,
} from "@/lib/ontario-international-student";

export type OntarioInternationalStudentScoreDocument = {
  input: OntarioInternationalStudentInput;
  result: OntarioInternationalStudentOutput;
  updatedAt: Timestamp | null;
};

const DOC_ID = "current";

export async function saveOntarioInternationalStudentScore(
  userId: string,
  input: OntarioInternationalStudentInput,
  result: OntarioInternationalStudentOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "ontarioInternationalStudentStream", DOC_ID);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
    });
    return { error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save Ontario International Student score";
    return { error: message };
  }
}

export async function getOntarioInternationalStudentScoreOnce(
  userId: string
): Promise<OntarioInternationalStudentScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "ontarioInternationalStudentStream", DOC_ID);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as OntarioInternationalStudentScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeOntarioInternationalStudentScore(
  userId: string,
  callback: (data: OntarioInternationalStudentScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "ontarioInternationalStudentStream", DOC_ID);
  const unsubscribe = onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as OntarioInternationalStudentScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeOntarioInternationalStudentScore", err);
      callback(null);
    }
  );
  return unsubscribe;
}
