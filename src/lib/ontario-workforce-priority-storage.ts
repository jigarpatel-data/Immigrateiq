/**
 * Firestore storage for Ontario Workforce Priority Stream scores.
 * Paths: customers/{userId}/owpsScore/current, customers/{userId}/owpsScore/ai
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  OntarioWorkforcePriorityInput,
  OntarioWorkforcePriorityOutput,
} from "@/lib/ontario-workforce-priority";

export type OntarioWorkforcePriorityScoreDocument = {
  input: OntarioWorkforcePriorityInput;
  result: OntarioWorkforcePriorityOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";
const DOC_ID_AI = "ai";

async function saveOwpsScore(
  userId: string,
  docId: string,
  input: OntarioWorkforcePriorityInput,
  result: OntarioWorkforcePriorityOutput,
  source?: string
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "owpsScore", docId);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
      ...(source ? { source } : {}),
    });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save Ontario Workforce Priority score";
    return { error: message };
  }
}

export async function saveOntarioWorkforcePriorityScore(
  userId: string,
  input: OntarioWorkforcePriorityInput,
  result: OntarioWorkforcePriorityOutput
): Promise<{ error: string | null }> {
  return saveOwpsScore(userId, DOC_ID_CURRENT, input, result, "classic_form");
}

export async function saveOntarioWorkforcePriorityAiScore(
  userId: string,
  input: OntarioWorkforcePriorityInput,
  result: OntarioWorkforcePriorityOutput
): Promise<{ error: string | null }> {
  return saveOwpsScore(userId, DOC_ID_AI, input, result, "owps_ai_interview");
}

async function getOwpsScoreOnce(
  userId: string,
  docId: string
): Promise<OntarioWorkforcePriorityScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "owpsScore", docId);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as OntarioWorkforcePriorityScoreDocument;
  } catch {
    return null;
  }
}

export async function getOntarioWorkforcePriorityScoreOnce(
  userId: string
): Promise<OntarioWorkforcePriorityScoreDocument | null> {
  return getOwpsScoreOnce(userId, DOC_ID_CURRENT);
}

export async function getOntarioWorkforcePriorityAiScoreOnce(
  userId: string
): Promise<OntarioWorkforcePriorityScoreDocument | null> {
  return getOwpsScoreOnce(userId, DOC_ID_AI);
}

function subscribeOwpsScore(
  userId: string,
  docId: string,
  label: string,
  callback: (data: OntarioWorkforcePriorityScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "owpsScore", docId);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as OntarioWorkforcePriorityScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError(label, err);
      callback(null);
    }
  );
}

export function subscribeOntarioWorkforcePriorityScore(
  userId: string,
  callback: (data: OntarioWorkforcePriorityScoreDocument | null) => void
): () => void {
  return subscribeOwpsScore(
    userId,
    DOC_ID_CURRENT,
    "subscribeOntarioWorkforcePriorityScore",
    callback
  );
}

export function subscribeOntarioWorkforcePriorityAiScore(
  userId: string,
  callback: (data: OntarioWorkforcePriorityScoreDocument | null) => void
): () => void {
  return subscribeOwpsScore(
    userId,
    DOC_ID_AI,
    "subscribeOntarioWorkforcePriorityAiScore",
    callback
  );
}
